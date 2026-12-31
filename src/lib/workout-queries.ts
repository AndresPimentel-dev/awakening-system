import { queryOptions } from "@tanstack/react-query";
import z from "zod";
import { lovable } from "@/integrations/lovable-client";
import { supabase } from "@/integrations/supabase/client";
import type {
  BodyMeasurement,
  Exercise,
  WorkoutRoutine,
  WorkoutRoutineExercise,
  WorkoutSession,
  WorkoutSessionSet,
} from "./types";
import {
  enqueueWorkoutOperation,
  discardPendingWorkoutRest,
  getPendingWorkoutOperations,
  mergePendingWorkoutSets,
  projectPendingWorkoutOperations,
  rebasePendingWorkoutOperation,
  syncWorkoutOutbox,
  type WorkoutOperationInput,
  type WorkoutOutboxStorage,
  type WorkoutSyncApi,
  type WorkoutSyncSummary,
} from "./workout-sync";

const sessionSchema = z.object({
  id: z.string().uuid(),
  user_id: z.string().uuid(),
  routine_id: z.string().uuid().nullable(),
  workout_id: z.string().uuid().nullable(),
  name: z.string(),
  status: z.enum(["active", "completed", "abandoned"]),
  started_at: z.string(),
  completed_at: z.string().nullable(),
  revision: z.number().int(),
  rest_state: z.enum(["idle", "running", "paused"]),
  rest_started_at: z.string().nullable(),
  rest_ends_at: z.string().nullable(),
  rest_remaining_seconds: z.number().int().nullable(),
  notes: z.string().nullable(),
  created_at: z.string(),
  updated_at: z.string(),
});

const progressSchema = z.object({
  xp_granted: z.number(),
  xp_before: z.number(),
  xp_total: z.number(),
  achievements: z.array(
    z.object({
      name: z.string(),
      title: z.string().nullable(),
      rarity: z.string(),
    }),
  ),
});

const sessionSetSchema = z.object({
  id: z.string().uuid(),
  sequence: z.number(),
  session_id: z.string().uuid(),
  exercise_id: z.string().uuid(),
  set_index: z.number().int(),
  weight: z.number(),
  reps: z.number().int(),
  tempo: z.string().nullable(),
  rest_seconds: z.number().int().nullable(),
  is_warmup: z.boolean(),
  created_at: z.string(),
});

const sessionSnapshotSchema = z.object({
  session: sessionSchema,
  sets: z.array(sessionSetSchema),
});

const exerciseSchema = z.object({
  id: z.string().uuid(),
  user_id: z.string().uuid().nullable(),
  name: z.string(),
  muscle_group: z.string(),
  equipment: z.string().nullable(),
  is_global: z.boolean(),
  description: z.string().nullable(),
  instructions: z.string().nullable(),
  secondary_muscles: z.array(z.string()),
  movement_pattern: z.string().nullable(),
  created_at: z.string(),
});

const rpcResultSchema = z.object({
  ok: z.boolean(),
  code: z.string().optional(),
  session: sessionSchema.optional(),
  progress: progressSchema.optional(),
  workout_id: z.string().uuid().optional(),
  duplicate: z.boolean().optional(),
  already_completed: z.boolean().optional(),
  replayed: z.boolean().optional(),
});

function parseSession(value: unknown): WorkoutSession {
  const parsed = sessionSchema.safeParse(value);
  if (!parsed.success) throw new Error("Supabase devolvió una sesión de entrenamiento inválida.");
  return parsed.data;
}

function parseRpcResult(value: unknown) {
  const parsed = rpcResultSchema.safeParse(value);
  if (!parsed.success) throw new Error("Supabase devolvió un resultado de entrenamiento inválido.");
  return parsed.data;
}

async function getUserId(): Promise<string> {
  const { data, error } = await lovable.auth.getSession();
  if (error) throw error;
  if (!data?.user.id) throw new Error("Debes iniciar sesión para entrenar.");
  return data.user.id;
}

function getOutboxStorage(): WorkoutOutboxStorage {
  if (typeof window === "undefined") {
    throw new Error("La cola de entrenamiento solo está disponible en el navegador.");
  }
  return window.localStorage;
}

function snapshotKey(userId: string): string {
  return `awakening:active-workout:${encodeURIComponent(userId)}`;
}

function readSnapshot(
  userId: string,
  storage: WorkoutOutboxStorage,
): { session: WorkoutSession; sets: WorkoutSessionSet[] } | null {
  const key = snapshotKey(userId);
  const raw = storage.getItem(key);
  if (raw === null) return null;
  let value: unknown;
  try {
    value = JSON.parse(raw);
  } catch {
    throw new Error("La copia local de la sesión de entrenamiento no se puede leer.");
  }
  const parsed = sessionSnapshotSchema.safeParse(value);
  if (!parsed.success) throw new Error("La copia local de la sesión de entrenamiento está dañada.");
  return parsed.data;
}

function writeSnapshot(
  userId: string,
  storage: WorkoutOutboxStorage,
  session: WorkoutSession | null,
  sets: WorkoutSessionSet[],
): void {
  const key = snapshotKey(userId);
  if (!session) {
    storage.removeItem(key);
    return;
  }
  storage.setItem(key, JSON.stringify({ session, sets }));
}

function isNetworkFailure(error: unknown): boolean {
  if (error instanceof TypeError) return true;
  if (
    error instanceof Error &&
    (error.name === "FetchError" || /fetch failed|network error/i.test(error.message))
  ) {
    return true;
  }
  if (typeof error === "object" && error !== null && "status" in error) {
    return error.status === 0;
  }
  return false;
}

const workoutSyncApi: WorkoutSyncApi = {
  async getActiveSession() {
    const { data, error } = await supabase
      .from("workout_sessions")
      .select("*")
      .eq("status", "active")
      .maybeSingle();
    if (error) throw error;
    return data ? parseSession(data) : null;
  },
  async start(operation) {
    const { data, error } = await supabase.rpc("start_workout_session", {
      p_session_id: operation.sessionId,
      p_operation_id: operation.operationId,
      p_name: operation.name,
      ...(operation.routineId ? { p_routine_id: operation.routineId } : {}),
    });
    if (error) throw error;
    return parseRpcResult(data);
  },
  async recordSet(operation, expectedRevision) {
    const { data, error } = await supabase.rpc("record_workout_session_set", {
      p_session_id: operation.sessionId,
      p_operation_id: operation.operationId,
      p_set_id: operation.setId,
      p_expected_revision: expectedRevision,
      p_exercise_id: operation.exerciseId,
      p_set_index: operation.setIndex,
      p_weight: operation.weight,
      p_reps: operation.reps,
      p_tempo: operation.tempo,
      p_rest_seconds: operation.restSeconds,
      p_is_warmup: operation.isWarmup,
    });
    if (error) throw error;
    return parseRpcResult(data);
  },
  async updateRest(operation) {
    const { data, error } = await supabase.rpc("update_workout_rest", {
      p_session_id: operation.sessionId,
      p_operation_id: operation.operationId,
      p_expected_revision: operation.expectedRevision,
      p_action: operation.action,
      ...(operation.seconds === undefined ? {} : { p_seconds: operation.seconds }),
    });
    if (error) throw error;
    return parseRpcResult(data);
  },
  async finish(operation) {
    const { data, error } = await supabase.rpc("finish_workout_session", {
      p_session_id: operation.sessionId,
      p_operation_id: operation.operationId,
      p_expected_revision: operation.expectedRevision,
      ...(operation.notes === null ? {} : { p_notes: operation.notes }),
    });
    if (error) throw error;
    return parseRpcResult(data);
  },
};

export async function getActiveWorkoutSession(): Promise<WorkoutSession | null> {
  return workoutSyncApi.getActiveSession();
}

export async function getActiveWorkoutSessionSets(sessionId: string): Promise<WorkoutSessionSet[]> {
  const { data, error } = await supabase
    .from("workout_session_sets")
    .select("*")
    .eq("session_id", sessionId)
    .order("sequence");
  if (error) throw error;
  return data;
}

export async function recoverWorkout(): Promise<{
  session: WorkoutSession | null;
  sets: WorkoutSessionSet[];
  pending: ReturnType<typeof getPendingWorkoutOperations>;
  offline: boolean;
  conflict: ReturnType<typeof projectPendingWorkoutOperations>["conflict"];
  sync: WorkoutSyncSummary;
}> {
  const userId = await getUserId();
  const storage = getOutboxStorage();
  try {
    let session = await workoutSyncApi.getActiveSession();
    let sets = session ? await getActiveWorkoutSessionSets(session.id) : [];
    writeSnapshot(userId, storage, session, sets);
    const sync = await syncWorkoutOutbox(userId, workoutSyncApi, storage);
    if (sync.status === "conflict" || sync.status === "blocked") {
      session = sync.result.session ?? session;
      sets = session ? await getActiveWorkoutSessionSets(session.id) : [];
    } else if (sync.status === "synced") {
      session = await workoutSyncApi.getActiveSession();
      sets = session ? await getActiveWorkoutSessionSets(session.id) : [];
    }
    writeSnapshot(userId, storage, session, sets);
    const pending = getPendingWorkoutOperations(userId, storage);
    const projection = projectPendingWorkoutOperations(userId, session, sets, pending);
    return {
      session: projection.session,
      sets: projection.sets,
      pending,
      offline: false,
      conflict: projection.conflict,
      sync,
    };
  } catch (error) {
    if (!isNetworkFailure(error)) throw error;
    const snapshot = readSnapshot(userId, storage);
    const pending = getPendingWorkoutOperations(userId, storage);
    const projection = projectPendingWorkoutOperations(
      userId,
      snapshot?.session ?? null,
      snapshot?.sets ?? [],
      pending,
    );
    return {
      session: projection.session,
      sets: projection.sets,
      pending,
      offline: true,
      conflict: projection.conflict,
      sync: { status: "empty", applied: 0 },
    };
  }
}

export async function syncPendingWorkout(): Promise<Awaited<ReturnType<typeof syncWorkoutOutbox>>> {
  const userId = await getUserId();
  const storage = getOutboxStorage();
  return syncWorkoutOutbox(userId, workoutSyncApi, storage);
}

export async function mergeOfflineWorkoutSets(
  activeSessionId: string,
  activeRevision: number,
): Promise<Awaited<ReturnType<typeof syncWorkoutOutbox>>> {
  const userId = await getUserId();
  const storage = getOutboxStorage();
  const merged = mergePendingWorkoutSets(userId, activeSessionId, activeRevision, storage);
  if (merged === 0) throw new Error("No hay series pendientes para fusionar.");
  return syncWorkoutOutbox(userId, workoutSyncApi, storage);
}

export async function reapplyPendingWorkoutState(
  operationId: string,
  revision: number,
): Promise<Awaited<ReturnType<typeof syncWorkoutOutbox>>> {
  const userId = await getUserId();
  const storage = getOutboxStorage();
  rebasePendingWorkoutOperation(userId, operationId, revision, storage);
  return syncWorkoutOutbox(userId, workoutSyncApi, storage);
}

export async function discardPendingWorkoutTimer(operationId: string): Promise<void> {
  const userId = await getUserId();
  discardPendingWorkoutRest(userId, operationId, getOutboxStorage());
}

export async function submitWorkoutOperation(input: WorkoutOperationInput): Promise<{
  status: "synced" | "queued" | "conflict" | "blocked";
  sync: Awaited<ReturnType<typeof syncWorkoutOutbox>> | null;
}> {
  const userId = await getUserId();
  const storage = getOutboxStorage();
  enqueueWorkoutOperation(userId, input, storage);
  if (typeof navigator !== "undefined" && !navigator.onLine) {
    return { status: "queued", sync: null };
  }
  try {
    const sync = await syncWorkoutOutbox(userId, workoutSyncApi, storage);
    return {
      status: sync.status === "conflict" || sync.status === "blocked" ? sync.status : "synced",
      sync,
    };
  } catch (error) {
    if (isNetworkFailure(error)) return { status: "queued", sync: null };
    throw error;
  }
}

export async function getWorkoutMeasurements(): Promise<BodyMeasurement[]> {
  const { data, error } = await supabase
    .from("body_measurements")
    .select("*")
    .order("measured_at", { ascending: false })
    .order("created_at", { ascending: false });
  if (error) throw error;
  return data;
}

export async function addWorkoutMeasurement(
  measurement: Omit<BodyMeasurement, "id" | "user_id" | "created_at">,
): Promise<void> {
  const { error } = await supabase.from("body_measurements").insert(measurement);
  if (error) throw error;
}

export interface WorkoutRoutinePlan extends WorkoutRoutine {
  exercises: WorkoutRoutineExercise[];
}

export async function getWorkoutRoutines(): Promise<WorkoutRoutinePlan[]> {
  const [routines, exercises] = await Promise.all([
    supabase.from("workout_routines").select("*").order("created_at"),
    supabase.from("workout_routine_exercises").select("*").order("routine_id").order("position"),
  ]);
  if (routines.error) throw routines.error;
  if (exercises.error) throw exercises.error;
  return routines.data.map((routine) => ({
    ...routine,
    exercises: exercises.data.filter((exercise) => exercise.routine_id === routine.id),
  }));
}

export async function createWorkoutRoutine(name: string, description: string): Promise<void> {
  const { error } = await supabase
    .from("workout_routines")
    .insert({ name: name.trim(), description: description.trim() || null });
  if (error) throw error;
}

export async function updateWorkoutRoutine(
  id: string,
  patch: { name?: string; description?: string | null; scheduled_weekdays?: number[] },
): Promise<void> {
  const { error } = await supabase.from("workout_routines").update(patch).eq("id", id);
  if (error) throw error;
}

export async function deleteWorkoutRoutine(id: string): Promise<void> {
  const { error } = await supabase.from("workout_routines").delete().eq("id", id);
  if (error) throw error;
}

export async function addWorkoutRoutineExercise(
  input: Omit<WorkoutRoutineExercise, "id" | "user_id" | "created_at">,
): Promise<void> {
  const userId = await getUserId();
  const { error } = await supabase
    .from("workout_routine_exercises")
    .insert({ ...input, user_id: userId });
  if (error) throw error;
}

export async function updateWorkoutRoutineExercise(
  id: string,
  patch: Partial<
    Pick<
      WorkoutRoutineExercise,
      | "exercise_id"
      | "position"
      | "target_sets"
      | "reps_min"
      | "reps_max"
      | "rest_seconds"
      | "tempo_eccentric_seconds"
      | "tempo_pause_seconds"
      | "tempo_concentric_seconds"
      | "target_weight"
      | "notes"
      | "is_warmup"
    >
  >,
): Promise<void> {
  const { error } = await supabase.from("workout_routine_exercises").update(patch).eq("id", id);
  if (error) throw error;
}

export async function deleteWorkoutRoutineExercise(id: string): Promise<void> {
  const { error } = await supabase.from("workout_routine_exercises").delete().eq("id", id);
  if (error) throw error;
}

export async function getTrainingExercises(): Promise<Exercise[]> {
  const catalog = await getTrainingExerciseCatalog();
  return catalog.exercises;
}

export async function updateTrainingExercise(
  id: string,
  patch: Partial<
    Pick<
      Exercise,
      | "name"
      | "muscle_group"
      | "equipment"
      | "description"
      | "instructions"
      | "secondary_muscles"
      | "movement_pattern"
    >
  >,
): Promise<void> {
  const { error } = await supabase.from("exercises").update(patch).eq("id", id);
  if (error) throw error;
}

export async function deleteTrainingExercise(id: string): Promise<void> {
  const { error } = await supabase.from("exercises").delete().eq("id", id);
  if (error) throw error;
}

export async function getMuscleMapData(): Promise<{ muscle: string; sets: number }[]> {
  const { data: workouts, error: workoutError } = await supabase
    .from("workouts")
    .select("id, workout_date")
    .order("workout_date", { ascending: false })
    .limit(100);
  if (workoutError) throw workoutError;
  const since = new Date();
  since.setDate(since.getDate() - 28);
  const recent = workouts.filter(
    (workout) => new Date(`${workout.workout_date}T00:00:00`) >= since,
  );
  if (recent.length === 0) return [];
  const { data: sets, error: setError } = await supabase
    .from("workout_sets")
    .select("exercise_id")
    .in(
      "workout_id",
      recent.map((workout) => workout.id),
    );
  if (setError) throw setError;
  const exercises = await getTrainingExercises();
  const byId = new Map(exercises.map((exercise) => [exercise.id, exercise]));
  const counts = new Map<string, number>();
  for (const set of sets) {
    const exercise = byId.get(set.exercise_id);
    if (!exercise) continue;
    for (const muscle of new Set([exercise.muscle_group, ...exercise.secondary_muscles])) {
      const label = muscle.trim();
      if (label) counts.set(label, (counts.get(label) ?? 0) + 1);
    }
  }
  return [...counts].map(([muscle, sets]) => ({ muscle, sets })).sort((a, b) => b.sets - a.sets);
}

export const workoutRecoveryQuery = queryOptions({
  queryKey: ["workout-recovery"],
  queryFn: recoverWorkout,
  retry: false,
});
export const workoutRoutinesQuery = queryOptions({
  queryKey: ["workout-routines"],
  queryFn: getWorkoutRoutines,
});
export const workoutMeasurementsQuery = queryOptions({
  queryKey: ["workout-measurements"],
  queryFn: getWorkoutMeasurements,
});
export const workoutMuscleMapQuery = queryOptions({
  queryKey: ["workout-muscle-map"],
  queryFn: getMuscleMapData,
});

export async function getTrainingExerciseCatalog(): Promise<{
  exercises: Exercise[];
  offline: boolean;
}> {
  const userId = await getUserId();
  const storage = getOutboxStorage();
  const key = `awakening:exercise-catalog:${encodeURIComponent(userId)}`;
  try {
    const { data, error } = await supabase.from("exercises").select("*").order("name");
    if (error) throw error;
    storage.setItem(key, JSON.stringify(data));
    return { exercises: data, offline: false };
  } catch (error) {
    if (!isNetworkFailure(error)) throw error;
    const cached = storage.getItem(key);
    if (cached === null) return { exercises: [], offline: true };
    let value: unknown;
    try {
      value = JSON.parse(cached);
    } catch {
      throw new Error("La copia local del catálogo de ejercicios no se puede leer.");
    }
    const parsed = z.array(exerciseSchema).safeParse(value);
    if (!parsed.success) throw new Error("La copia local del catálogo de ejercicios está dañada.");
    return { exercises: parsed.data, offline: true };
  }
}
