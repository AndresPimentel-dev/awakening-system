import { useEffect, useMemo, useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertTriangle,
  Check,
  Clock3,
  Dumbbell,
  Pause,
  Play,
  RotateCcw,
  SkipForward,
} from "lucide-react";
import type { Exercise, WorkoutRestState } from "@/lib/types";
import type { WorkoutOperation } from "@/lib/workout-sync";
import {
  discardPendingWorkoutTimer,
  mergeOfflineWorkoutSets,
  reapplyPendingWorkoutState,
  recoverWorkout,
  submitWorkoutOperation,
  syncPendingWorkout,
} from "@/lib/workout-queries";
import type { WorkoutRoutinePlan } from "@/lib/workout-queries";
import { useProgressReport } from "@/components/player/ProgressFeedback";
import { ErrorText, Field, Panel } from "@/components/player/ui";
import {
  advanceTempoClock,
  formatTempo,
  startTempoClock,
  type TempoClock,
  type TempoDurations,
  type TempoPhase,
} from "@/lib/workout-tempo";

const TEMPO_PHASE_LABEL: Record<TempoPhase, string> = {
  eccentric: "Excéntrica",
  pause: "Pausa",
  concentric: "Concéntrica",
};

function NumberField({
  label,
  value,
  min,
  max,
  disabled,
  onChange,
}: {
  label: string;
  value: string;
  min: number;
  max: number;
  disabled: boolean;
  onChange: (value: string) => void;
}) {
  return (
    <Field label={label}>
      {(id) => (
        <input
          id={id}
          className="input-system w-24"
          type="number"
          min={min}
          max={max}
          step={1}
          value={value}
          disabled={disabled}
          onChange={(event) => onChange(event.target.value)}
        />
      )}
    </Field>
  );
}

function operationId(): string {
  return crypto.randomUUID();
}

function restLabel(state: WorkoutRestState, endsAt: string | null, remaining: number | null) {
  if (state === "paused") return `Pausado · ${remaining ?? 0} s`;
  if (state === "idle" || !endsAt) return "Sin descanso activo";
  return `${Math.max(0, Math.ceil((Date.parse(endsAt) - Date.now()) / 1000))} s`;
}

function browserOnline(): boolean {
  return typeof navigator === "undefined" || navigator.onLine;
}

export function ActiveWorkoutPanel({
  exercises,
  routines,
}: {
  exercises: Exercise[];
  routines: WorkoutRoutinePlan[];
}) {
  const queryClient = useQueryClient();
  const report = useProgressReport();
  const [name, setName] = useState("Entrenamiento libre");
  const [exerciseId, setExerciseId] = useState(exercises[0]?.id ?? "");
  const [routineId, setRoutineId] = useState("");
  const [weight, setWeight] = useState("");
  const [reps, setReps] = useState("");
  const [restSeconds, setRestSeconds] = useState("90");
  const [tempoEccentric, setTempoEccentric] = useState("3");
  const [tempoPause, setTempoPause] = useState("1");
  const [tempoConcentric, setTempoConcentric] = useState("2");
  const [tempoClock, setTempoClock] = useState<TempoClock | null>(null);
  const [, setTimerTick] = useState(0);
  const [notice, setNotice] = useState<string | null>(null);

  const recovery = useQuery({
    queryKey: ["workout-recovery"],
    queryFn: recoverWorkout,
    retry: false,
    refetchOnWindowFocus: true,
  });
  const session = recovery.data?.session ?? null;
  const sets = recovery.data?.sets ?? [];
  const pending = recovery.data?.pending ?? [];
  const pendingSetNames = new Map(
    pending
      .filter(
        (operation): operation is Extract<WorkoutOperation, { type: "set" }> =>
          operation.type === "set",
      )
      .map((operation) => [operation.setId, operation.exerciseName]),
  );
  const pendingFinish = pending.some(
    (operation) => operation.type === "finish" && operation.sessionId === session?.id,
  );
  const syncConflict =
    recovery.data?.sync.status === "conflict" || recovery.data?.sync.status === "blocked"
      ? recovery.data.sync
      : null;
  const conflict = recovery.data?.conflict ?? syncConflict?.operation ?? null;
  const isOffline = recovery.data?.offline ?? false;
  const selectedExercise = useMemo(
    () => exercises.find((exercise) => exercise.id === exerciseId) ?? exercises[0],
    [exerciseId, exercises],
  );
  const activeRoutine = routines.find((routine) => routine.id === session?.routine_id);
  const selectedRoutine = routines.find((routine) => routine.id === routineId);
  const programmedExercise = activeRoutine?.exercises.find(
    (item) => item.exercise_id === selectedExercise?.id,
  );
  const tempoDurations: TempoDurations = {
    eccentric: programmedExercise?.tempo_eccentric_seconds ?? Number(tempoEccentric),
    pause: programmedExercise?.tempo_pause_seconds ?? Number(tempoPause),
    concentric: programmedExercise?.tempo_concentric_seconds ?? Number(tempoConcentric),
  };
  const eccentricSeconds = tempoDurations.eccentric;
  const pauseSeconds = tempoDurations.pause;
  const concentricSeconds = tempoDurations.concentric;

  useEffect(() => {
    if (!exerciseId && exercises[0]) setExerciseId(exercises[0].id);
  }, [exerciseId, exercises]);

  useEffect(() => {
    const planned = routines.find((routine) => routine.id === session?.routine_id)?.exercises;
    if (planned?.length && !planned.some((item) => item.exercise_id === exerciseId)) {
      setExerciseId(planned[0]?.exercise_id ?? exerciseId);
    }
  }, [exerciseId, routines, session?.routine_id]);

  useEffect(() => {
    if (session?.rest_state !== "running" && !tempoClock?.running) return;
    const timer = window.setInterval(() => {
      setTimerTick((tick) => tick + 1);
      setTempoClock((clock) =>
        clock?.running
          ? advanceTempoClock(clock, {
              eccentric: eccentricSeconds,
              pause: pauseSeconds,
              concentric: concentricSeconds,
            })
          : clock,
      );
    }, 1000);
    return () => window.clearInterval(timer);
  }, [session?.rest_state, tempoClock?.running, eccentricSeconds, pauseSeconds, concentricSeconds]);

  useEffect(() => {
    const onOnline = () => {
      void syncPendingWorkout()
        .then((result) => {
          if (result.status === "conflict" || result.status === "blocked") {
            setNotice("Hay cambios pendientes que requieren revisar el conflicto.");
          } else {
            setNotice("Entrenamiento sincronizado con Supabase.");
          }
          return queryClient.invalidateQueries({ queryKey: ["workout-recovery"] });
        })
        .catch(() => {
          setNotice("No se pudo sincronizar; las operaciones siguen guardadas localmente.");
        });
    };
    window.addEventListener("online", onOnline);
    return () => window.removeEventListener("online", onOnline);
  }, [queryClient]);

  const submit = useMutation({
    mutationFn: submitWorkoutOperation,
    onSuccess: async (result) => {
      if (result.status === "queued") {
        setNotice(
          "Sin conexión: el cambio quedó guardado localmente y pendiente de sincronización.",
        );
      } else if (result.status === "conflict") {
        setNotice("Otro dispositivo modificó la sesión. Los cambios locales se conservaron.");
      } else if (result.status === "blocked") {
        setNotice(
          "La operación sigue guardada, pero Supabase requiere corregirla antes de sincronizar.",
        );
      } else {
        setNotice("Cambio guardado en Supabase.");
        const progress =
          result.sync?.status === "synced" ? result.sync.lastResult?.progress : undefined;
        if (progress) await report(progress);
      }
      await queryClient.invalidateQueries({ queryKey: ["workout-recovery"] });
      if (result.status === "synced") {
        await queryClient.invalidateQueries({ queryKey: ["workouts"] });
        await queryClient.invalidateQueries({ queryKey: ["player"] });
      }
    },
  });

  const merge = useMutation({
    mutationFn: () => {
      if (!session) throw new Error("No hay sesión remota activa.");
      return mergeOfflineWorkoutSets(session.id, session.revision);
    },
    onSuccess: async (result) => {
      setNotice(
        result.status === "conflict" || result.status === "blocked"
          ? "Las series se conservaron; el conflicto necesita una revisión adicional."
          : "Las series pendientes se fusionaron sin reemplazar las del otro dispositivo.",
      );
      await queryClient.invalidateQueries({ queryKey: ["workout-recovery"] });
    },
  });

  const resolveState = useMutation({
    mutationFn: async (operation: Extract<WorkoutOperation, { type: "rest" | "finish" }>) => {
      if (!session) throw new Error("No hay sesión para resolver.");
      const revision = syncConflict?.result.session?.revision ?? session.revision;
      return reapplyPendingWorkoutState(operation.operationId, revision);
    },
    onSuccess: async (result) => {
      setNotice(
        result.status === "conflict" || result.status === "blocked"
          ? "El cambio todavía entra en conflicto; los datos pendientes se conservaron."
          : "El cambio de estado fue aplicado tras tu confirmación.",
      );
      await queryClient.invalidateQueries({ queryKey: ["workout-recovery"] });
    },
  });

  const canMerge =
    !!session &&
    conflict?.type === "start" &&
    pending.some((operation) => operation.type === "set") &&
    pending.every((operation) => operation.type === "start" || operation.type === "set");

  function startWorkout() {
    const sessionId = operationId();
    const firstPlanned = selectedRoutine?.exercises[0];
    if (firstPlanned) setExerciseId(firstPlanned.exercise_id);
    submit.mutate({
      type: "start",
      operationId: operationId(),
      sessionId,
      name: (selectedRoutine?.name ?? name.trim()) || "Entrenamiento libre",
      routineId: selectedRoutine?.id ?? null,
    });
  }

  function recordSet(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!session || !selectedExercise) return;
    const numericWeight = Number(weight);
    const numericReps = Number(reps);
    if (!Number.isFinite(numericWeight) || !Number.isInteger(numericReps)) return;
    submit.mutate({
      type: "set",
      operationId: operationId(),
      sessionId: session.id,
      setId: operationId(),
      expectedRevision: session.revision,
      exerciseId: selectedExercise.id,
      exerciseName: selectedExercise.name,
      setIndex: sets.length + 1,
      weight: numericWeight,
      reps: numericReps,
      tempo: formatTempo(tempoDurations),
      restSeconds:
        programmedExercise?.rest_seconds ??
        (Number.isInteger(Number(restSeconds)) ? Number(restSeconds) : null),
      isWarmup: programmedExercise?.is_warmup ?? false,
    });
    setWeight("");
    setReps("");
  }

  function updateRest(action: "start" | "pause" | "resume" | "skip") {
    if (!session) return;
    submit.mutate({
      type: "rest",
      operationId: operationId(),
      sessionId: session.id,
      expectedRevision: session.revision,
      action,
      ...(action === "start" ? { seconds: Number(restSeconds) || 90 } : {}),
    });
  }

  function finishWorkout() {
    if (!session) return;
    submit.mutate({
      type: "finish",
      operationId: operationId(),
      sessionId: session.id,
      expectedRevision: session.revision,
      notes: null,
    });
  }

  if (recovery.isPending && !recovery.data) {
    return (
      <Panel className="p-5 text-sm text-slate-400">Recuperando el entrenamiento activo…</Panel>
    );
  }

  if (recovery.isError && !recovery.data) {
    return (
      <Panel className="p-5">
        <ErrorText>No se pudo recuperar el entrenamiento. {recovery.error.message}</ErrorText>
      </Panel>
    );
  }

  if (!session) {
    return (
      <Panel className="p-5 space-y-4">
        <div className="flex items-center gap-3">
          <Dumbbell className="text-emerald-300" size={20} />
          <div>
            <h2 className="font-display text-lg font-semibold text-slate-100">Sesión activa</h2>
            <p className="text-sm text-slate-400">
              Los cambios se guardan en la nube o quedan en cola local.
            </p>
          </div>
        </div>
        {isOffline && (
          <p className="text-sm text-amber-200">Modo sin conexión · la cola local está activa.</p>
        )}
        <Field label="Nombre de la sesión">
          {(id) => (
            <input
              id={id}
              className="input-system"
              maxLength={80}
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          )}
        </Field>
        {routines.length > 0 && (
          <Field label="Rutina (opcional)">
            {(id) => (
              <select
                id={id}
                className="input-system"
                value={routineId}
                onChange={(event) => {
                  const value = event.target.value;
                  setRoutineId(value);
                  const routine = routines.find((item) => item.id === value);
                  if (routine) setName(routine.name);
                }}
              >
                <option value="">Sesión libre</option>
                {routines.map((routine) => (
                  <option key={routine.id} value={routine.id}>
                    {routine.name}
                  </option>
                ))}
              </select>
            )}
          </Field>
        )}
        {exercises.length === 0 && (
          <p className="text-sm text-slate-400">
            Necesitas un ejercicio previamente sincronizado para registrar series.
          </p>
        )}
        <button
          className="btn-primary px-4 py-2.5"
          disabled={submit.isPending}
          onClick={startWorkout}
        >
          <Play size={16} /> Iniciar sesión
        </button>
        {pending.length > 0 && (
          <button
            className="btn-system ml-2 px-4 py-2.5"
            disabled={submit.isPending || !browserOnline()}
            onClick={() => {
              void syncPendingWorkout()
                .then(() => queryClient.invalidateQueries({ queryKey: ["workout-recovery"] }))
                .catch(() => setNotice("La sincronización falló; la cola local se mantiene."));
            }}
          >
            Reintentar sincronización ({pending.length})
          </button>
        )}
      </Panel>
    );
  }

  const timer = restLabel(session.rest_state, session.rest_ends_at, session.rest_remaining_seconds);

  return (
    <Panel className="p-5 space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-display text-lg font-semibold text-slate-100">{session.name}</h2>
          <p className="text-sm text-slate-400">
            Iniciada {new Date(session.started_at).toLocaleString("es")}
            {isOffline && " · recuperación local"}
          </p>
        </div>
        <div className="rounded-lg border border-emerald-300/20 px-3 py-2 text-right">
          <p className="hud-label">Descanso</p>
          <p className="font-mono text-lg text-emerald-200">{timer}</p>
        </div>
      </div>

      {conflict && (
        <div className="rounded-lg border border-amber-300/30 bg-amber-300/5 p-3 text-sm text-amber-100">
          <p className="flex items-center gap-2">
            <AlertTriangle size={16} />
            {conflict.type === "start"
              ? "Hay una sesión activa diferente en Supabase. Los datos locales siguen en esta cola."
              : conflict.type === "rest"
                ? "El temporizador cambió en otro dispositivo. Elige qué estado conservar."
                : conflict.type === "finish"
                  ? "La sesión cambió desde que solicitaste finalizarla."
                  : "La serie requiere revisión; los datos locales siguen en esta cola."}
          </p>
          {canMerge && (
            <button
              className="btn-system mt-3 px-3 py-2"
              disabled={merge.isPending}
              onClick={() => {
                if (
                  window.confirm(
                    "¿Fusionar las series locales en la sesión de Supabase? Se conservarán todas las series; el temporizador no se fusiona.",
                  )
                ) {
                  merge.mutate();
                }
              }}
            >
              Fusionar series pendientes
            </button>
          )}
          {conflict.type === "rest" && (
            <div className="mt-3 flex flex-wrap gap-2">
              <button
                className="btn-system px-3 py-2"
                disabled={resolveState.isPending}
                onClick={() => {
                  if (
                    window.confirm(
                      "¿Aplicar tu cambio de temporizador sobre el estado actual de Supabase?",
                    )
                  ) {
                    resolveState.mutate(conflict);
                  }
                }}
              >
                Aplicar mi temporizador
              </button>
              <button
                className="btn-system px-3 py-2"
                onClick={() => {
                  if (
                    window.confirm(
                      "¿Descartar solo este cambio local de temporizador? Las series no se modificarán.",
                    )
                  ) {
                    void discardPendingWorkoutTimer(conflict.operationId)
                      .then(() => queryClient.invalidateQueries({ queryKey: ["workout-recovery"] }))
                      .catch(() =>
                        setNotice("No se pudo descartar el cambio; sigue guardado localmente."),
                      );
                  }
                }}
              >
                Usar temporizador de Supabase
              </button>
            </div>
          )}
          {conflict.type === "finish" && (
            <button
              className="btn-system mt-3 px-3 py-2"
              disabled={resolveState.isPending}
              onClick={() => {
                if (
                  window.confirm(
                    "¿Finalizar con todos los cambios que ya están guardados en Supabase?",
                  )
                ) {
                  resolveState.mutate(conflict);
                }
              }}
            >
              Finalizar con el estado actual
            </button>
          )}
        </div>
      )}

      <div className="flex flex-wrap items-end gap-2">
        {session.rest_state === "idle" && (
          <button className="btn-system px-3 py-2" onClick={() => updateRest("start")}>
            <Clock3 size={15} /> Iniciar descanso
          </button>
        )}
        {session.rest_state === "running" && (
          <>
            <button className="btn-system px-3 py-2" onClick={() => updateRest("pause")}>
              <Pause size={15} /> Pausar
            </button>
            <button className="btn-system px-3 py-2" onClick={() => updateRest("skip")}>
              <SkipForward size={15} /> Omitir
            </button>
          </>
        )}
        {session.rest_state === "paused" && (
          <button className="btn-system px-3 py-2" onClick={() => updateRest("resume")}>
            <Play size={15} /> Reanudar
          </button>
        )}
        <Field label="Segundos">
          {(id) => (
            <input
              id={id}
              className="input-system w-24"
              type="number"
              min={1}
              max={3600}
              value={restSeconds}
              onChange={(event) => setRestSeconds(event.target.value)}
            />
          )}
        </Field>
      </div>

      <div className="flex flex-wrap items-center gap-3 rounded-lg border border-amber-200/20 bg-amber-200/5 p-3">
        <div className="min-w-32">
          <p className="hud-label">Temporizador de tempo</p>
          <p className="font-display text-sm font-semibold text-amber-100">
            {tempoClock
              ? `${TEMPO_PHASE_LABEL[tempoClock.phase]} · ${tempoClock.remainingSeconds} s`
              : "Listo"}
          </p>
        </div>
        <div className="flex items-end gap-2">
          <NumberField
            label="Excéntrica s"
            value={String(tempoDurations.eccentric)}
            min={0}
            max={60}
            disabled={!!programmedExercise}
            onChange={setTempoEccentric}
          />
          <NumberField
            label="Pausa s"
            value={String(tempoDurations.pause)}
            min={0}
            max={60}
            disabled={!!programmedExercise}
            onChange={setTempoPause}
          />
          <NumberField
            label="Concéntrica s"
            value={String(tempoDurations.concentric)}
            min={0}
            max={60}
            disabled={!!programmedExercise}
            onChange={setTempoConcentric}
          />
        </div>
        <div className="flex gap-2">
          {!tempoClock && (
            <button
              className="btn-system px-3 py-2"
              onClick={() => setTempoClock(startTempoClock(tempoDurations))}
            >
              <Play size={15} /> Iniciar tempo
            </button>
          )}
          {tempoClock?.running && (
            <button
              className="btn-system px-3 py-2"
              onClick={() => setTempoClock((clock) => clock && { ...clock, running: false })}
            >
              <Pause size={15} /> Pausar tempo
            </button>
          )}
          {tempoClock && !tempoClock.running && (
            <button
              className="btn-system px-3 py-2"
              onClick={() => setTempoClock((clock) => clock && { ...clock, running: true })}
            >
              <Play size={15} /> Reanudar tempo
            </button>
          )}
          {tempoClock && (
            <button
              className="btn-system p-2"
              aria-label="Reiniciar temporizador de tempo"
              onClick={() => setTempoClock(null)}
            >
              <RotateCcw size={15} />
            </button>
          )}
        </div>
      </div>

      <form className="grid gap-3 sm:grid-cols-[2fr_1fr_1fr_auto] items-end" onSubmit={recordSet}>
        <Field label="Ejercicio">
          {(id) => (
            <select
              id={id}
              className="input-system"
              value={exerciseId}
              onChange={(event) => setExerciseId(event.target.value)}
            >
              {exercises.map((exercise) => (
                <option key={exercise.id} value={exercise.id}>
                  {exercise.name}
                </option>
              ))}
            </select>
          )}
        </Field>
        <Field label="Peso (kg)">
          {(id) => (
            <input
              id={id}
              className="input-system"
              type="number"
              min={0}
              max={2000}
              step="0.25"
              required
              value={weight}
              onChange={(event) => setWeight(event.target.value)}
            />
          )}
        </Field>
        <Field label="Repeticiones">
          {(id) => (
            <input
              id={id}
              className="input-system"
              type="number"
              min={1}
              max={1000}
              required
              value={reps}
              onChange={(event) => setReps(event.target.value)}
            />
          )}
        </Field>
        <button
          className="btn-primary px-4 py-2.5"
          disabled={submit.isPending || !selectedExercise || pendingFinish}
        >
          <Check size={16} /> Añadir serie
        </button>
      </form>

      <ol className="space-y-2">
        {sets.map((set) => (
          <li
            key={set.id}
            className="flex items-center justify-between rounded-lg bg-slate-900/50 px-3 py-2 text-sm"
          >
            <span className="text-slate-200">
              {exercises.find((exercise) => exercise.id === set.exercise_id)?.name ??
                pendingSetNames.get(set.id) ??
                "Ejercicio"}
              {set.is_warmup && " · calentamiento"}
            </span>
            <span className="font-mono text-slate-400">
              {set.weight} kg × {set.reps}
            </span>
          </li>
        ))}
        {sets.length === 0 && (
          <li className="text-sm text-slate-400">Aún no hay series en esta sesión.</li>
        )}
      </ol>

      {activeRoutine && activeRoutine.exercises.length > 0 && (
        <div className="space-y-2 rounded-lg border border-emerald-300/15 p-3">
          <h3 className="font-display text-sm font-semibold text-emerald-100">
            Programación de {activeRoutine.name}
          </h3>
          <ul className="space-y-1 text-sm text-slate-400">
            {activeRoutine.exercises.map((item) => (
              <li key={item.id}>
                {exercises.find((exercise) => exercise.id === item.exercise_id)?.name ??
                  "Ejercicio"}{" "}
                · {item.target_sets} × {item.reps_min}–{item.reps_max} reps · {item.rest_seconds} s
                {item.target_weight !== null && ` · ${item.target_weight} kg`}
                {item.is_warmup && " · calentamiento"}
              </li>
            ))}
          </ul>
        </div>
      )}

      {pending.length > 0 && (
        <p className="text-sm text-amber-200">
          {pending.length} cambio(s) pendientes de confirmar en Supabase.
        </p>
      )}
      {notice && <p className="text-sm text-slate-300">{notice}</p>}
      {submit.isError && (
        <ErrorText>
          No se pudo guardar el cambio. La cola local conserva la operación si alcanzó a guardarse.
        </ErrorText>
      )}
      {merge.isError && <ErrorText>{merge.error.message}</ErrorText>}
      {resolveState.isError && <ErrorText>{resolveState.error.message}</ErrorText>}

      <div className="flex flex-wrap items-center gap-3 border-t border-cyan-400/15 pt-4">
        <button
          className="btn-primary px-4 py-2.5"
          disabled={submit.isPending || sets.length === 0 || pendingFinish || !!conflict}
          onClick={finishWorkout}
        >
          Finalizar sesión
        </button>
        {pendingFinish && (
          <span className="text-sm text-amber-200">
            Cierre guardado localmente; esperando sincronización.
          </span>
        )}
        {pending.length > 0 && (
          <button
            className="btn-system px-3 py-2"
            disabled={!browserOnline()}
            onClick={() => {
              void syncPendingWorkout()
                .then(() => queryClient.invalidateQueries({ queryKey: ["workout-recovery"] }))
                .catch(() =>
                  setNotice("No se pudo sincronizar; se conservaron los cambios locales."),
                );
            }}
          >
            Reintentar sincronización
          </button>
        )}
      </div>
    </Panel>
  );
}
