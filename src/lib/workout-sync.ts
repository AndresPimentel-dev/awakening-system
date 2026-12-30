import z from "zod";
import type { ProgressResult, WorkoutSession, WorkoutSessionSet } from "./types";

const startOperation = z.object({
  type: z.literal("start"),
  operationId: z.string().uuid(),
  sessionId: z.string().uuid(),
  name: z.string().trim().min(1).max(80),
  routineId: z.string().uuid().nullable(),
  queuedAt: z.string().datetime(),
});

const setOperation = z.object({
  type: z.literal("set"),
  operationId: z.string().uuid(),
  sessionId: z.string().uuid(),
  setId: z.string().uuid(),
  expectedRevision: z.number().int().nonnegative(),
  exerciseId: z.string().uuid(),
  exerciseName: z.string().trim().min(1).max(80),
  setIndex: z.number().int().min(1).max(100),
  weight: z.number().min(0).max(2000),
  reps: z.number().int().min(1).max(1000),
  tempo: z.string().max(40).nullable(),
  restSeconds: z.number().int().min(0).max(3600).nullable(),
  isWarmup: z.boolean(),
  queuedAt: z.string().datetime(),
});

const restOperation = z.object({
  type: z.literal("rest"),
  operationId: z.string().uuid(),
  sessionId: z.string().uuid(),
  expectedRevision: z.number().int().nonnegative(),
  action: z.enum(["start", "pause", "resume", "skip"]),
  seconds: z.number().int().min(1).max(3600).optional(),
  queuedAt: z.string().datetime(),
});

const finishOperation = z.object({
  type: z.literal("finish"),
  operationId: z.string().uuid(),
  sessionId: z.string().uuid(),
  expectedRevision: z.number().int().nonnegative(),
  notes: z.string().max(2000).nullable(),
  queuedAt: z.string().datetime(),
});

const operationSchema = z.discriminatedUnion("type", [
  startOperation,
  setOperation,
  restOperation,
  finishOperation,
]);

export type WorkoutOperation = z.infer<typeof operationSchema>;
type WithoutQueuedAt<T> = T extends unknown ? Omit<T, "queuedAt"> : never;
export type WorkoutOperationInput = WithoutQueuedAt<WorkoutOperation>;

export interface WorkoutSyncResult {
  ok: boolean;
  code?: string | undefined;
  session?: WorkoutSession | undefined;
  progress?: ProgressResult | undefined;
  workout_id?: string | undefined;
  duplicate?: boolean | undefined;
  already_completed?: boolean | undefined;
}

export interface WorkoutSyncApi {
  getActiveSession(): Promise<WorkoutSession | null>;
  start(operation: Extract<WorkoutOperation, { type: "start" }>): Promise<WorkoutSyncResult>;
  recordSet(
    operation: Extract<WorkoutOperation, { type: "set" }>,
    expectedRevision: number,
  ): Promise<WorkoutSyncResult>;
  updateRest(operation: Extract<WorkoutOperation, { type: "rest" }>): Promise<WorkoutSyncResult>;
  finish(operation: Extract<WorkoutOperation, { type: "finish" }>): Promise<WorkoutSyncResult>;
}

export interface WorkoutOutboxStorage {
  readonly length: number;
  key(index: number): string | null;
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export type WorkoutSyncSummary =
  | { status: "empty" | "synced"; applied: number; lastResult?: WorkoutSyncResult }
  | {
      status: "conflict" | "blocked";
      applied: number;
      operation: WorkoutOperation;
      result: WorkoutSyncResult;
    };

export interface WorkoutProjection {
  session: WorkoutSession | null;
  sets: WorkoutSessionSet[];
  conflict: WorkoutOperation | null;
}

function outboxPrefix(userId: string): string {
  return `awakening:workout-outbox:${encodeURIComponent(userId)}:`;
}

function parseStoredOperation(raw: string, key: string): WorkoutOperation {
  let value: unknown;
  try {
    value = JSON.parse(raw);
  } catch {
    throw new Error(`La cola local de entrenamiento contiene JSON inválido (${key}).`);
  }
  const parsed = operationSchema.safeParse(value);
  if (!parsed.success) {
    throw new Error(`La cola local de entrenamiento contiene una operación inválida (${key}).`);
  }
  return parsed.data;
}

function operationPayload(operation: WorkoutOperation): object {
  return Object.fromEntries(Object.entries(operation).filter(([key]) => key !== "queuedAt"));
}

export function getPendingWorkoutOperations(
  userId: string,
  storage: WorkoutOutboxStorage,
): WorkoutOperation[] {
  const prefix = outboxPrefix(userId);
  const operations: WorkoutOperation[] = [];
  for (let index = 0; index < storage.length; index += 1) {
    const key = storage.key(index);
    if (!key?.startsWith(prefix)) continue;
    const value = storage.getItem(key);
    if (value === null) throw new Error(`Desapareció una operación de la cola local (${key}).`);
    operations.push(parseStoredOperation(value, key));
  }
  return operations.sort(
    (a, b) => a.queuedAt.localeCompare(b.queuedAt) || a.operationId.localeCompare(b.operationId),
  );
}

export function enqueueWorkoutOperation(
  userId: string,
  input: WorkoutOperationInput,
  storage: WorkoutOutboxStorage,
  now = Date.now(),
): WorkoutOperation {
  const prefix = outboxPrefix(userId);
  const key = `${prefix}${input.operationId}`;
  const candidate = operationSchema.parse({ ...input, queuedAt: new Date(0).toISOString() });
  const previous = storage.getItem(key);
  if (previous !== null) {
    const existingOperation = parseStoredOperation(previous, key);
    if (
      JSON.stringify(operationPayload(existingOperation)) !==
      JSON.stringify(operationPayload(candidate))
    ) {
      throw new Error("El identificador de operación ya está asociado a otros datos.");
    }
    return existingOperation;
  }

  const existing = getPendingWorkoutOperations(userId, storage);
  const lastQueuedAt = existing.at(-1)?.queuedAt;
  const lastTimestamp = lastQueuedAt ? Date.parse(lastQueuedAt) : 0;
  const queuedAt = new Date(Math.max(now, lastTimestamp + 1)).toISOString();
  const operation = operationSchema.parse({ ...input, queuedAt });
  storage.setItem(key, JSON.stringify(operation));
  return operation;
}

export function mergePendingWorkoutSets(
  userId: string,
  activeSessionId: string,
  activeRevision: number,
  storage: WorkoutOutboxStorage,
): number {
  const pending = getPendingWorkoutOperations(userId, storage);
  const localStart = pending.find((operation) => operation.type === "start");
  if (!localStart || localStart.sessionId === activeSessionId) return 0;
  const localSessionId = localStart.sessionId;
  const localOperations = pending.filter((operation) => operation.sessionId === localSessionId);
  if (localOperations.some((operation) => operation.type !== "start" && operation.type !== "set")) {
    throw new Error("Resuelve primero el temporizador o el cierre pendiente antes de fusionar.");
  }
  const sets = localOperations.filter((operation) => operation.type === "set");
  if (sets.length === 0) return 0;

  for (const operation of sets) {
    const merged = { ...operation, sessionId: activeSessionId, expectedRevision: activeRevision };
    storage.setItem(`${outboxPrefix(userId)}${operation.operationId}`, JSON.stringify(merged));
  }
  storage.removeItem(`${outboxPrefix(userId)}${localStart.operationId}`);
  return sets.length;
}

export function rebasePendingWorkoutOperation(
  userId: string,
  operationId: string,
  revision: number,
  storage: WorkoutOutboxStorage,
): WorkoutOperation {
  const operation = getPendingWorkoutOperations(userId, storage).find(
    (pendingOperation) => pendingOperation.operationId === operationId,
  );
  if (!operation || (operation.type !== "rest" && operation.type !== "finish")) {
    throw new Error("La operación pendiente no se puede resolver como un cambio de estado.");
  }
  const rebased = { ...operation, expectedRevision: revision };
  storage.setItem(`${outboxPrefix(userId)}${operationId}`, JSON.stringify(rebased));
  return rebased;
}

export function discardPendingWorkoutRest(
  userId: string,
  operationId: string,
  storage: WorkoutOutboxStorage,
): void {
  const operation = getPendingWorkoutOperations(userId, storage).find(
    (pendingOperation) => pendingOperation.operationId === operationId,
  );
  if (!operation || operation.type !== "rest") {
    throw new Error("Solo se pueden descartar cambios de temporizador pendientes.");
  }
  removeOperation(userId, operationId, storage);
}

export function projectPendingWorkoutOperations(
  userId: string,
  serverSession: WorkoutSession | null,
  serverSets: WorkoutSessionSet[],
  pending: WorkoutOperation[],
): WorkoutProjection {
  const pendingStart = pending.find((operation) => operation.type === "start");
  if (
    serverSession &&
    pendingStart?.sessionId !== undefined &&
    pendingStart.sessionId !== serverSession.id
  ) {
    return { session: serverSession, sets: serverSets, conflict: pendingStart };
  }
  const sessionId = serverSession?.id ?? pendingStart?.sessionId;
  if (!sessionId) return { session: null, sets: [], conflict: null };
  if (!serverSession && (!pendingStart || pendingStart.sessionId !== sessionId)) {
    return { session: null, sets: [], conflict: null };
  }

  const start = pendingStart?.sessionId === sessionId ? pendingStart : null;
  let session: WorkoutSession = serverSession ?? {
    id: sessionId,
    user_id: userId,
    routine_id: start?.routineId ?? null,
    workout_id: null,
    name: start?.name ?? "Entrenamiento",
    status: "active",
    started_at: start?.queuedAt ?? new Date(0).toISOString(),
    completed_at: null,
    revision: 0,
    rest_state: "idle",
    rest_started_at: null,
    rest_ends_at: null,
    rest_remaining_seconds: null,
    notes: null,
    created_at: start?.queuedAt ?? new Date(0).toISOString(),
    updated_at: start?.queuedAt ?? new Date(0).toISOString(),
  };
  const sets = [...serverSets];
  const knownSetIds = new Set(sets.map((set) => set.id));
  let nextSequence = Math.max(0, ...sets.map((set) => set.sequence)) + 1;

  for (const operation of pending) {
    if (operation.sessionId !== sessionId) continue;
    if (operation.type === "set" && !knownSetIds.has(operation.setId)) {
      sets.push({
        id: operation.setId,
        sequence: nextSequence,
        session_id: sessionId,
        exercise_id: operation.exerciseId,
        set_index: operation.setIndex,
        weight: operation.weight,
        reps: operation.reps,
        tempo: operation.tempo,
        rest_seconds: operation.restSeconds,
        is_warmup: operation.isWarmup,
        created_at: operation.queuedAt,
      });
      nextSequence += 1;
      knownSetIds.add(operation.setId);
      session = { ...session, revision: session.revision + 1 };
    } else if (operation.type === "rest") {
      const changedAt = operation.queuedAt;
      if (operation.action === "start" && operation.seconds !== undefined) {
        const endsAt = new Date(Date.parse(changedAt) + operation.seconds * 1000).toISOString();
        session = {
          ...session,
          rest_state: "running",
          rest_started_at: changedAt,
          rest_ends_at: endsAt,
          rest_remaining_seconds: null,
          revision: session.revision + 1,
        };
      } else if (operation.action === "pause" && session.rest_state === "running") {
        const remaining = Math.max(
          0,
          Math.ceil((Date.parse(session.rest_ends_at ?? changedAt) - Date.parse(changedAt)) / 1000),
        );
        session = {
          ...session,
          rest_state: "paused",
          rest_started_at: null,
          rest_ends_at: null,
          rest_remaining_seconds: remaining,
          revision: session.revision + 1,
        };
      } else if (operation.action === "resume" && session.rest_state === "paused") {
        const seconds = session.rest_remaining_seconds ?? 0;
        session = {
          ...session,
          rest_state: "running",
          rest_started_at: changedAt,
          rest_ends_at: new Date(Date.parse(changedAt) + seconds * 1000).toISOString(),
          rest_remaining_seconds: null,
          revision: session.revision + 1,
        };
      } else if (operation.action === "skip" && session.rest_state !== "idle") {
        session = {
          ...session,
          rest_state: "idle",
          rest_started_at: null,
          rest_ends_at: null,
          rest_remaining_seconds: null,
          revision: session.revision + 1,
        };
      }
    }
  }

  return { session, sets, conflict: null };
}

function removeOperation(userId: string, operationId: string, storage: WorkoutOutboxStorage): void {
  storage.removeItem(`${outboxPrefix(userId)}${operationId}`);
}

export async function syncWorkoutOutbox(
  userId: string,
  api: WorkoutSyncApi,
  storage: WorkoutOutboxStorage,
): Promise<WorkoutSyncSummary> {
  const operations = getPendingWorkoutOperations(userId, storage);
  if (operations.length === 0) return { status: "empty", applied: 0 };

  let applied = 0;
  let lastResult: WorkoutSyncResult | undefined;
  for (const operation of operations) {
    let result: WorkoutSyncResult;
    if (operation.type === "start") {
      result = await api.start(operation);
    } else if (operation.type === "set") {
      result = await api.recordSet(operation, operation.expectedRevision);
      if (!result.ok && result.code === "revision_conflict" && result.session) {
        result = await api.recordSet(operation, result.session.revision);
      }
    } else if (operation.type === "rest") {
      result = await api.updateRest(operation);
    } else {
      result = await api.finish(operation);
    }

    if (!result.ok) {
      return {
        status:
          result.code === "revision_conflict" || result.code === "active_session_exists"
            ? "conflict"
            : "blocked",
        applied,
        operation,
        result,
      };
    }
    removeOperation(userId, operation.operationId, storage);
    applied += 1;
    lastResult = result;
  }
  return lastResult ? { status: "synced", applied, lastResult } : { status: "synced", applied };
}

export async function recoverWorkoutSession(
  userId: string,
  api: WorkoutSyncApi,
  storage: WorkoutOutboxStorage,
): Promise<{
  session: WorkoutSession | null;
  pending: WorkoutOperation[];
  sync: WorkoutSyncSummary;
}> {
  const serverSession = await api.getActiveSession();
  const sync = await syncWorkoutOutbox(userId, api, storage);
  const session =
    sync.status === "conflict" || sync.status === "blocked"
      ? (sync.result.session ?? serverSession)
      : sync.status === "empty"
        ? serverSession
        : await api.getActiveSession();
  return { session, pending: getPendingWorkoutOperations(userId, storage), sync };
}
