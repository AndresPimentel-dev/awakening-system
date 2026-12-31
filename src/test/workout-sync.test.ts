import { describe, expect, it, vi } from "vitest";
import {
  enqueueWorkoutOperation,
  discardPendingWorkoutRest,
  getPendingWorkoutOperations,
  mergePendingWorkoutSets,
  rebasePendingWorkoutOperation,
  recoverWorkoutSession,
  syncWorkoutOutbox,
  type WorkoutOutboxStorage,
  type WorkoutSyncApi,
} from "@/lib/workout-sync";
import type { WorkoutSession } from "@/lib/types";
import { advanceTempoClock, formatTempo, startTempoClock } from "@/lib/workout-tempo";

class MemoryStorage implements WorkoutOutboxStorage {
  constructor(private readonly entries = new Map<string, string>()) {}

  get length() {
    return this.entries.size;
  }

  key(index: number) {
    return [...this.entries.keys()][index] ?? null;
  }

  getItem(key: string) {
    return this.entries.get(key) ?? null;
  }

  setItem(key: string, value: string) {
    this.entries.set(key, value);
  }

  removeItem(key: string) {
    this.entries.delete(key);
  }

  reload() {
    return new MemoryStorage(this.entries);
  }
}

function activeSession(id: string, revision = 0): WorkoutSession {
  return {
    id,
    user_id: "user-1",
    routine_id: null,
    workout_id: null,
    name: "Offline session",
    status: "active",
    started_at: "2025-01-01T10:00:00.000Z",
    completed_at: null,
    revision,
    rest_state: "idle",
    rest_started_at: null,
    rest_ends_at: null,
    rest_remaining_seconds: null,
    notes: null,
    created_at: "2025-01-01T10:00:00.000Z",
    updated_at: "2025-01-01T10:00:00.000Z",
  };
}

const noOpApi = (): WorkoutSyncApi => ({
  getActiveSession: async () => null,
  start: async () => ({ ok: true }),
  recordSet: async () => ({ ok: true }),
  updateRest: async () => ({ ok: true }),
  finish: async () => ({ ok: true }),
});

describe("workout offline synchronization", () => {
  it("persists an ordered, user-scoped queue that survives a reload", () => {
    const storage = new MemoryStorage();
    const start = {
      type: "start" as const,
      operationId: "40000000-0000-4000-8000-000000000001",
      sessionId: "30000000-0000-4000-8000-000000000001",
      name: "Offline session",
      routineId: null,
    };
    const set = {
      type: "set" as const,
      operationId: "40000000-0000-4000-8000-000000000002",
      sessionId: start.sessionId,
      setId: "50000000-0000-4000-8000-000000000001",
      expectedRevision: 0,
      exerciseId: "20000000-0000-4000-8000-000000000001",
      exerciseName: "Exercise",
      setIndex: 1,
      weight: 40,
      reps: 10,
      tempo: null,
      restSeconds: 90,
      isWarmup: false,
    };

    const queuedStart = enqueueWorkoutOperation("user-1", start, storage, 1000);
    enqueueWorkoutOperation("user-1", set, storage, 1000);
    const duplicate = enqueueWorkoutOperation("user-1", start, storage, 2000);
    const afterReload = getPendingWorkoutOperations("user-1", storage.reload());

    expect(duplicate.queuedAt).toBe(queuedStart.queuedAt);
    expect(afterReload.map((operation) => operation.type)).toEqual(["start", "set"]);
    expect(getPendingWorkoutOperations("user-2", storage.reload())).toEqual([]);
  });

  it("keeps a request after connection loss and replays its stable id on reconnect", async () => {
    const storage = new MemoryStorage();
    const operation = enqueueWorkoutOperation(
      "user-1",
      {
        type: "start",
        operationId: "40000000-0000-4000-8000-000000000003",
        sessionId: "30000000-0000-4000-8000-000000000003",
        name: "Offline session",
        routineId: null,
      },
      storage,
    );
    const persistedApi = noOpApi();
    const start = vi
      .fn<WorkoutSyncApi["start"]>()
      .mockRejectedValueOnce(new TypeError("fetch failed"))
      .mockResolvedValueOnce({ ok: true, session: activeSession(operation.sessionId) });
    const api = { ...persistedApi, start };

    await expect(syncWorkoutOutbox("user-1", api, storage)).rejects.toThrow("fetch failed");
    expect(getPendingWorkoutOperations("user-1", storage)).toHaveLength(1);

    const recovered = await recoverWorkoutSession(
      "user-1",
      {
        ...api,
        getActiveSession: vi
          .fn()
          .mockResolvedValueOnce(null)
          .mockResolvedValueOnce(activeSession(operation.sessionId)),
      },
      storage,
    );

    expect(start).toHaveBeenCalledTimes(2);
    expect(start.mock.calls[0]?.[0].operationId).toBe(operation.operationId);
    expect(start.mock.calls[1]?.[0].operationId).toBe(operation.operationId);
    expect(recovered.session?.id).toBe(operation.sessionId);
    expect(recovered.pending).toEqual([]);
  });

  it("rebases additive sets onto the latest revision without changing their id", async () => {
    const storage = new MemoryStorage();
    const setId = "50000000-0000-4000-8000-000000000004";
    const operation = enqueueWorkoutOperation(
      "user-1",
      {
        type: "set",
        operationId: "40000000-0000-4000-8000-000000000004",
        sessionId: "30000000-0000-4000-8000-000000000004",
        setId,
        expectedRevision: 1,
        exerciseId: "20000000-0000-4000-8000-000000000004",
        exerciseName: "Exercise",
        setIndex: 1,
        weight: 25,
        reps: 12,
        tempo: null,
        restSeconds: null,
        isWarmup: false,
      },
      storage,
    );
    const recordSet = vi
      .fn<WorkoutSyncApi["recordSet"]>()
      .mockResolvedValueOnce({
        ok: false,
        code: "revision_conflict",
        session: activeSession(operation.sessionId, 4),
      })
      .mockResolvedValueOnce({
        ok: true,
        session: activeSession(operation.sessionId, 5),
      });

    const result = await syncWorkoutOutbox("user-1", { ...noOpApi(), recordSet }, storage);

    expect(result).toMatchObject({ status: "synced", applied: 1 });
    expect(recordSet.mock.calls.map((call) => call[1])).toEqual([1, 4]);
    expect(recordSet.mock.calls[0]?.[0].setId).toBe(setId);
    expect(recordSet.mock.calls[1]?.[0].setId).toBe(setId);
    expect(getPendingWorkoutOperations("user-1", storage)).toEqual([]);
  });

  it("preserves conflicting timer operations for an explicit resolution", async () => {
    const storage = new MemoryStorage();
    const operation = enqueueWorkoutOperation(
      "user-1",
      {
        type: "rest",
        operationId: "40000000-0000-4000-8000-000000000005",
        sessionId: "30000000-0000-4000-8000-000000000005",
        expectedRevision: 2,
        action: "start",
        seconds: 90,
      },
      storage,
    );
    const result = await syncWorkoutOutbox(
      "user-1",
      {
        ...noOpApi(),
        updateRest: async () => ({
          ok: false,
          code: "revision_conflict",
          session: activeSession(operation.sessionId, 3),
        }),
      },
      storage,
    );

    expect(result).toMatchObject({
      status: "conflict",
      operation: { operationId: operation.operationId },
    });
    expect(getPendingWorkoutOperations("user-1", storage)).toEqual([operation]);
  });

  it("only replaces a conflicting timer revision after an explicit resolution", () => {
    const storage = new MemoryStorage();
    const operation = enqueueWorkoutOperation(
      "user-1",
      {
        type: "rest",
        operationId: "40000000-0000-4000-8000-000000000010",
        sessionId: "30000000-0000-4000-8000-000000000010",
        expectedRevision: 2,
        action: "start",
        seconds: 60,
      },
      storage,
    );

    const rebased = rebasePendingWorkoutOperation("user-1", operation.operationId, 3, storage);
    expect(rebased).toMatchObject({ type: "rest", expectedRevision: 3 });
    discardPendingWorkoutRest("user-1", operation.operationId, storage);
    expect(getPendingWorkoutOperations("user-1", storage)).toEqual([]);
  });

  it("merges offline sets into the other device's active session without overwriting", () => {
    const storage = new MemoryStorage();
    const localSessionId = "30000000-0000-4000-8000-000000000008";
    const activeSessionId = "30000000-0000-4000-8000-000000000009";
    enqueueWorkoutOperation(
      "user-1",
      {
        type: "start",
        operationId: "40000000-0000-4000-8000-000000000008",
        sessionId: localSessionId,
        name: "Offline session",
        routineId: null,
      },
      storage,
    );
    const set = enqueueWorkoutOperation(
      "user-1",
      {
        type: "set",
        operationId: "40000000-0000-4000-8000-000000000009",
        sessionId: localSessionId,
        setId: "50000000-0000-4000-8000-000000000009",
        expectedRevision: 0,
        exerciseId: "20000000-0000-4000-8000-000000000009",
        exerciseName: "Exercise",
        setIndex: 1,
        weight: 20,
        reps: 12,
        tempo: null,
        restSeconds: null,
        isWarmup: false,
      },
      storage,
    );

    expect(mergePendingWorkoutSets("user-1", activeSessionId, 6, storage)).toBe(1);
    expect(getPendingWorkoutOperations("user-1", storage)).toEqual([
      { ...set, sessionId: activeSessionId, expectedRevision: 6 },
    ]);
  });

  it("recovers the canonical active session from another device", async () => {
    const storage = new MemoryStorage();
    const remoteSession = activeSession("30000000-0000-4000-8000-000000000006", 7);
    const getActiveSession = vi.fn().mockResolvedValue(remoteSession);

    const recovered = await recoverWorkoutSession(
      "user-1",
      { ...noOpApi(), getActiveSession },
      storage,
    );

    expect(recovered.session).toEqual(remoteSession);
    expect(recovered.sync.status).toBe("empty");
    expect(getActiveSession).toHaveBeenCalledTimes(1);
  });

  it("does not grant twice when a finish committed but its response was lost", async () => {
    const storage = new MemoryStorage();
    const operation = enqueueWorkoutOperation(
      "user-1",
      {
        type: "finish",
        operationId: "40000000-0000-4000-8000-000000000007",
        sessionId: "30000000-0000-4000-8000-000000000007",
        expectedRevision: 1,
        notes: null,
      },
      storage,
    );
    let completed = false;
    let rewards = 0;
    const finish = vi.fn<WorkoutSyncApi["finish"]>().mockImplementation(async () => {
      if (!completed) {
        completed = true;
        rewards += 1;
        throw new TypeError("response lost");
      }
      return { ok: true, already_completed: true };
    });
    const api = { ...noOpApi(), finish };

    await expect(syncWorkoutOutbox("user-1", api, storage)).rejects.toThrow("response lost");
    const retried = await syncWorkoutOutbox("user-1", api, storage);

    expect(retried).toMatchObject({ status: "synced", applied: 1 });
    expect(finish).toHaveBeenCalledTimes(2);
    expect(finish.mock.calls[0]?.[0].operationId).toBe(operation.operationId);
    expect(finish.mock.calls[1]?.[0].operationId).toBe(operation.operationId);
    expect(rewards).toBe(1);
    expect(getPendingWorkoutOperations("user-1", storage)).toEqual([]);
  });
});

describe("workout tempo clock", () => {
  const durations = { eccentric: 3, pause: 0, concentric: 2 };

  it("advances independently configured phases and skips a zero-length pause", () => {
    const started = startTempoClock(durations);
    expect(started).toEqual({ phase: "eccentric", remainingSeconds: 3, running: true });
    expect(started && advanceTempoClock(started, durations)).toEqual({
      phase: "eccentric",
      remainingSeconds: 2,
      running: true,
    });
    const eccentricLastSecond = { ...started!, remainingSeconds: 1 };
    expect(advanceTempoClock(eccentricLastSecond, durations)).toEqual({
      phase: "concentric",
      remainingSeconds: 2,
      running: true,
    });
  });

  it("serializes the exact timing recorded with a set", () => {
    expect(formatTempo(durations)).toBe("3-0-2");
  });
});
