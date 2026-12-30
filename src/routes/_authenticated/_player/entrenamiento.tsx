import { useState } from "react";
import { useMutation, useQuery, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { ChevronDown, Dumbbell, Plus, Trash2 } from "lucide-react";
import type { Exercise, Workout } from "@/lib/types";
import {
  addExercise,
  deleteWorkout,
  exercisesQuery,
  getWorkoutSets,
  logWorkout,
  workoutsQuery,
} from "@/lib/queries";
import { pageHead } from "@/lib/page-head";
import { useProgressReport } from "@/components/player/ProgressFeedback";
import { PageHeader } from "@/components/player/shell";
import { EmptyState, ErrorText, Field, Modal, Panel, SelectField } from "@/components/player/ui";

export const Route = createFileRoute("/_authenticated/_player/entrenamiento")({
  head: () => pageHead("Entrenamiento", "Registra tus sesiones de gimnasio, series y peso."),
  loader: ({ context }) =>
    Promise.all([
      context.queryClient.ensureQueryData(workoutsQuery),
      context.queryClient.ensureQueryData(exercisesQuery),
    ]),
  component: TrainingPage,
});

function TrainingPage() {
  const { data: workouts } = useSuspenseQuery(workoutsQuery);
  const { data: exercises } = useSuspenseQuery(exercisesQuery);
  const queryClient = useQueryClient();
  const [modal, setModal] = useState<"workout" | "exercise" | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);

  return (
    <>
      <PageHeader
        title="Entrenamiento"
        subtitle="Registra cada sesión con sus series, peso y repeticiones."
        right={
          <>
            <button className="btn-system px-4 py-2.5" onClick={() => setModal("exercise")}>
              Nuevo ejercicio
            </button>
            <button
              className="btn-primary px-4 py-2.5"
              disabled={exercises.length === 0}
              onClick={() => setModal("workout")}
            >
              <Plus size={16} /> Nueva sesión
            </button>
          </>
        }
      />
      {workouts.length === 0 ? (
        <EmptyState
          icon={<Dumbbell size={32} />}
          title="Aún no hay sesiones"
          hint={
            exercises.length === 0
              ? "Añade tu primer ejercicio y después registra una sesión."
              : "Registra tu primera sesión de entrenamiento."
          }
        />
      ) : (
        <div className="space-y-3">
          {workouts.map((w) => (
            <Panel key={w.id}>
              <button
                className="w-full flex items-center justify-between gap-4 p-4 text-left"
                aria-expanded={openId === w.id}
                onClick={() => setOpenId(openId === w.id ? null : w.id)}
              >
                <span className="min-w-0">
                  <span className="block font-display text-lg font-semibold text-slate-100">
                    {w.name}
                  </span>
                  <span className="text-sm text-slate-400">
                    {new Date(w.workout_date + "T00:00:00").toLocaleDateString("es")}
                    {w.duration_minutes !== null && ` · ${w.duration_minutes} min`}
                  </span>
                </span>
                <span className="flex shrink-0 items-center gap-3 font-mono text-sm text-cyan-300">
                  {w.total_volume} kg
                  <ChevronDown
                    size={16}
                    className={openId === w.id ? "rotate-180 transition" : "transition"}
                  />
                </span>
              </button>
              {openId === w.id && <WorkoutDetail workout={w} exercises={exercises} />}
            </Panel>
          ))}
        </div>
      )}
      <Modal open={modal === "exercise"} onClose={() => setModal(null)} title="Nuevo ejercicio">
        <ExerciseForm
          onDone={async () => {
            await queryClient.invalidateQueries({ queryKey: exercisesQuery.queryKey });
            setModal(null);
          }}
        />
      </Modal>
      <Modal open={modal === "workout"} onClose={() => setModal(null)} title="Nueva sesión" wide>
        <WorkoutForm
          exercises={exercises}
          onDone={async () => {
            await queryClient.invalidateQueries({ queryKey: workoutsQuery.queryKey });
            setModal(null);
          }}
        />
      </Modal>
    </>
  );
}

function WorkoutDetail({ workout, exercises }: { workout: Workout; exercises: Exercise[] }) {
  const queryClient = useQueryClient();
  const sets = useQuery({
    queryKey: ["workout-sets", workout.id],
    queryFn: () => getWorkoutSets(workout.id),
  });
  const remove = useMutation({
    mutationFn: () => deleteWorkout(workout.id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: workoutsQuery.queryKey }),
  });
  return (
    <div className="border-t border-cyan-400/15 p-4 space-y-3">
      {workout.notes && <p className="text-sm text-slate-300">{workout.notes}</p>}
      {(sets.isError || remove.isError) && (
        <ErrorText>
          {remove.isError ? "No se pudo eliminar la sesión." : "No se pudieron cargar las series."}
        </ErrorText>
      )}
      <ul className="space-y-1.5">
        {sets.data?.map((s) => (
          <li key={s.id} className="flex justify-between gap-3 text-sm text-slate-300">
            <span>{exercises.find((e) => e.id === s.exercise_id)?.name ?? "Ejercicio"}</span>
            <span className="font-mono text-slate-400">
              {s.weight} kg × {s.reps}
            </span>
          </li>
        ))}
      </ul>
      <button
        className="inline-flex items-center gap-2 text-sm text-slate-400 hover:text-rose-300"
        disabled={remove.isPending}
        onClick={() => {
          if (window.confirm(`¿Eliminar la sesión "${workout.name}"?`)) remove.mutate();
        }}
      >
        <Trash2 size={15} /> Eliminar sesión
      </button>
    </div>
  );
}

function ExerciseForm({ onDone }: { onDone: () => Promise<void> }) {
  const [name, setName] = useState("");
  const [muscle, setMuscle] = useState("");
  const [equipment, setEquipment] = useState("");
  const create = useMutation({
    mutationFn: () => addExercise(name.trim(), muscle.trim(), equipment.trim()),
    onSuccess: onDone,
  });
  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        create.mutate();
      }}
    >
      <Field label="Nombre del ejercicio">
        {(id) => (
          <input
            id={id}
            required
            maxLength={80}
            className="input-system"
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
        )}
      </Field>
      <Field label="Grupo muscular">
        {(id) => (
          <input
            id={id}
            required
            maxLength={60}
            className="input-system"
            value={muscle}
            onChange={(e) => setMuscle(e.target.value)}
          />
        )}
      </Field>
      <Field label="Equipo (opcional)">
        {(id) => (
          <input
            id={id}
            maxLength={60}
            className="input-system"
            value={equipment}
            onChange={(e) => setEquipment(e.target.value)}
          />
        )}
      </Field>
      {create.isError && (
        <ErrorText>
          {create.error.message.includes("duplicate")
            ? "Ya tienes un ejercicio con ese nombre."
            : "No se pudo guardar el ejercicio. Inténtalo de nuevo."}
        </ErrorText>
      )}
      <button className="btn-primary w-full py-3" disabled={create.isPending}>
        {create.isPending ? "Guardando..." : "Guardar ejercicio"}
      </button>
    </form>
  );
}

interface SetDraft {
  key: number;
  exerciseId: string;
  weight: string;
  reps: string;
}

function WorkoutForm({
  exercises,
  onDone,
}: {
  exercises: Exercise[];
  onDone: () => Promise<void>;
}) {
  const [name, setName] = useState("");
  const [duration, setDuration] = useState("");
  const [notes, setNotes] = useState("");
  const [sets, setSets] = useState<SetDraft[]>([
    { key: 0, exerciseId: exercises[0]?.id ?? "", weight: "", reps: "" },
  ]);
  const patch = (key: number, change: Partial<SetDraft>) =>
    setSets((prev) => prev.map((s) => (s.key === key ? { ...s, ...change } : s)));

  const report = useProgressReport();
  const save = useMutation({
    mutationFn: async () => {
      const now = new Date();
      const today = new Date(now.getTime() - now.getTimezoneOffset() * 60_000);
      return logWorkout({
        name: name.trim(),
        date: today.toISOString().slice(0, 10),
        duration: duration ? Number(duration) : null,
        notes: notes.trim(),
        sets: sets.map((s) => ({
          exercise_id: s.exerciseId,
          weight: Number(s.weight),
          reps: Number(s.reps),
        })),
      });
    },
    onSuccess: async (result) => {
      await report(result);
      await onDone();
    },
  });

  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        save.mutate();
      }}
    >
      <div className="grid sm:grid-cols-2 gap-4">
        <Field label="Nombre de la sesión">
          {(id) => (
            <input
              id={id}
              required
              maxLength={80}
              className="input-system"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          )}
        </Field>
        <Field label="Duración (min)">
          {(id) => (
            <input
              id={id}
              type="number"
              min={1}
              max={1440}
              className="input-system"
              value={duration}
              onChange={(e) => setDuration(e.target.value)}
            />
          )}
        </Field>
      </div>
      <div className="space-y-3">
        {sets.map((s, i) => (
          <fieldset
            key={s.key}
            className="grid grid-cols-[1fr_1fr_auto] sm:grid-cols-[2fr_1fr_1fr_auto] items-end gap-3 rounded-lg border border-cyan-400/15 p-3"
          >
            <legend className="hud-label px-1">Serie {i + 1}</legend>
            <div className="col-span-3 sm:col-span-1">
              <SelectField
                label="Ejercicio"
                value={s.exerciseId}
                onChange={(exerciseId) => patch(s.key, { exerciseId })}
                options={exercises.map((x) => ({ value: x.id, label: x.name }))}
              />
            </div>
            <Field label="Peso (kg)">
              {(id) => (
                <input
                  id={id}
                  type="number"
                  required
                  min={0}
                  max={2000}
                  step="0.25"
                  className="input-system"
                  value={s.weight}
                  onChange={(e) => patch(s.key, { weight: e.target.value })}
                />
              )}
            </Field>
            <Field label="Reps">
              {(id) => (
                <input
                  id={id}
                  type="number"
                  required
                  min={1}
                  max={1000}
                  className="input-system"
                  value={s.reps}
                  onChange={(e) => patch(s.key, { reps: e.target.value })}
                />
              )}
            </Field>
            <button
              type="button"
              aria-label={`Quitar serie ${i + 1}`}
              disabled={sets.length === 1}
              className="p-2.5 text-slate-400 hover:text-rose-300 disabled:opacity-30"
              onClick={() => setSets((prev) => prev.filter((x) => x.key !== s.key))}
            >
              <Trash2 size={16} />
            </button>
          </fieldset>
        ))}
        <button
          type="button"
          className="btn-system px-3 py-2 text-sm"
          onClick={() =>
            setSets((prev) => {
              const last = prev[prev.length - 1];
              return last ? [...prev, { ...last, key: last.key + 1 }] : prev;
            })
          }
        >
          <Plus size={14} /> Añadir serie
        </button>
      </div>
      <Field label="Notas (opcional)">
        {(id) => (
          <textarea
            id={id}
            className="input-system min-h-20"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
          />
        )}
      </Field>
      {save.isError && <ErrorText>No se pudo guardar la sesión. Inténtalo de nuevo.</ErrorText>}
      <button className="btn-primary w-full py-3" disabled={save.isPending}>
        {save.isPending ? "Guardando..." : "Guardar sesión"}
      </button>
    </form>
  );
}
