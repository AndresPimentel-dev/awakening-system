import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { ChevronDown, Dumbbell, Plus, Trash2 } from "lucide-react";
import type { Exercise, Workout } from "@/lib/types";
import {
  addExercise,
  deleteWorkout,
  exercisesQuery,
  getWorkoutSets,
  workoutsQuery,
} from "@/lib/queries";
import { pageHead } from "@/lib/page-head";
import { ActiveWorkoutPanel } from "@/components/player/gym/ActiveWorkoutPanel";
import { BodyMeasurementsPanel, MuscleMapPanel } from "@/components/player/gym/ProgressTracking";
import { RoutineManager } from "@/components/player/gym/RoutineManager";
import { PageHeader } from "@/components/player/shell";
import { EmptyState, ErrorText, Field, Modal, Panel } from "@/components/player/ui";
import {
  deleteTrainingExercise,
  updateTrainingExercise,
  workoutRoutinesQuery,
} from "@/lib/workout-queries";

export const Route = createFileRoute("/_authenticated/_player/entrenamiento")({
  head: () => pageHead("Entrenamiento", "Planifica, registra y retoma tus sesiones de gimnasio."),
  component: TrainingPage,
});

function TrainingPage() {
  const {
    data: workouts = [],
    isPending: workoutsPending,
    isError: workoutsError,
  } = useQuery(workoutsQuery);
  const {
    data: exerciseCatalog = { exercises: [], offline: false },
    isPending: exercisesPending,
    isError: exercisesError,
  } = useQuery(exercisesQuery);
  const exercises = exerciseCatalog.exercises;
  const {
    data: routines = [],
    isPending: routinesPending,
    isError: routinesError,
  } = useQuery(workoutRoutinesQuery);
  const queryClient = useQueryClient();
  const [exerciseModal, setExerciseModal] = useState(false);
  const [editingExercise, setEditingExercise] = useState<Exercise | null>(null);

  return (
    <>
      <PageHeader
        title="Entrenamiento"
        subtitle="Registra sesiones, series, descanso y progreso con sincronización segura."
        right={
          <button
            className="btn-system px-4 py-2.5"
            onClick={() => {
              setEditingExercise(null);
              setExerciseModal(true);
            }}
          >
            <Plus size={16} /> Nuevo ejercicio
          </button>
        }
      />
      {exercisesError && <ErrorText>No se pudo sincronizar el catálogo de ejercicios.</ErrorText>}
      {exerciseCatalog.offline && (
        <p className="text-sm text-amber-200">
          Usando la última copia del catálogo guardada en este dispositivo.
        </p>
      )}
      {routinesError && <ErrorText>No se pudieron cargar las rutinas guardadas.</ErrorText>}
      {routinesPending && <p className="text-sm text-slate-500">Sincronizando rutinas…</p>}
      <ActiveWorkoutPanel exercises={exercises} routines={routines} />
      <ExerciseCatalog
        exercises={exercises}
        onAdd={() => {
          setEditingExercise(null);
          setExerciseModal(true);
        }}
        onEdit={(exercise) => {
          setEditingExercise(exercise);
          setExerciseModal(true);
        }}
        onChanged={() => queryClient.invalidateQueries({ queryKey: exercisesQuery.queryKey })}
      />
      <RoutineManager routines={routines} exercises={exercises} />
      <BodyMeasurementsPanel />
      <MuscleMapPanel />
      <section className="mt-8 space-y-3">
        <h2 className="font-display text-lg font-semibold text-slate-100">Historial de sesiones</h2>
        {workoutsError && <ErrorText>No se pudo cargar el historial desde Supabase.</ErrorText>}
        {workoutsPending && (
          <Panel className="p-4 text-sm text-slate-400">Cargando historial…</Panel>
        )}
        {!workoutsPending && workouts.length === 0 && (
          <EmptyState
            icon={<Dumbbell size={32} />}
            title="Aún no hay sesiones finalizadas"
            hint="Inicia una sesión y registra tus series para verla aquí."
          />
        )}
        {workouts.length > 0 && (
          <div className="space-y-3">
            {workouts.map((workout) => (
              <WorkoutDetail key={workout.id} workout={workout} exercises={exercises} />
            ))}
          </div>
        )}
      </section>
      <Modal
        open={exerciseModal}
        onClose={() => setExerciseModal(false)}
        title={editingExercise ? "Editar ejercicio" : "Nuevo ejercicio"}
      >
        <ExerciseForm
          exercise={editingExercise}
          onDone={async () => {
            await queryClient.invalidateQueries({ queryKey: exercisesQuery.queryKey });
            setExerciseModal(false);
            setEditingExercise(null);
          }}
        />
      </Modal>
      {exercisesPending && <p className="mt-3 text-xs text-slate-500">Sincronizando ejercicios…</p>}
    </>
  );
}

function ExerciseCatalog({
  exercises,
  onAdd,
  onEdit,
  onChanged,
}: {
  exercises: Exercise[];
  onAdd: () => void;
  onEdit: (exercise: Exercise) => void;
  onChanged: () => Promise<void>;
}) {
  return (
    <section className="mt-8 space-y-3">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-lg font-semibold text-slate-100">
            Catálogo de ejercicios
          </h2>
          <p className="text-sm text-slate-400">
            Los ejercicios globales son de solo lectura; los tuyos se pueden editar.
          </p>
        </div>
        <button className="btn-system px-3 py-2" onClick={onAdd}>
          <Plus size={15} /> Añadir
        </button>
      </div>
      <div className="grid gap-2 sm:grid-cols-2">
        {exercises.map((exercise) => (
          <ExerciseCatalogRow
            key={exercise.id}
            exercise={exercise}
            onEdit={onEdit}
            onChanged={onChanged}
          />
        ))}
      </div>
    </section>
  );
}

function ExerciseCatalogRow({
  exercise,
  onEdit,
  onChanged,
}: {
  exercise: Exercise;
  onEdit: (exercise: Exercise) => void;
  onChanged: () => Promise<void>;
}) {
  const remove = useMutation({
    mutationFn: () => deleteTrainingExercise(exercise.id),
    onSuccess: onChanged,
  });
  return (
    <Panel className="flex items-center justify-between gap-3 p-3">
      <div className="min-w-0">
        <p className="truncate font-medium text-slate-100">{exercise.name}</p>
        <p className="truncate text-xs text-slate-400">
          {exercise.muscle_group}
          {exercise.equipment && ` · ${exercise.equipment}`}
        </p>
      </div>
      {exercise.user_id !== null && (
        <div className="flex shrink-0 gap-2">
          <button className="btn-system px-2.5 py-1.5 text-xs" onClick={() => onEdit(exercise)}>
            Editar
          </button>
          <button
            className="btn-system px-2.5 py-1.5 text-xs text-rose-300"
            disabled={remove.isPending}
            onClick={() => {
              if (
                window.confirm(`¿Eliminar "${exercise.name}"? Solo es posible si no está en uso.`)
              ) {
                remove.mutate();
              }
            }}
          >
            Eliminar
          </button>
        </div>
      )}
      {remove.isError && (
        <span className="text-xs text-rose-300">No se puede eliminar: está en uso.</span>
      )}
    </Panel>
  );
}

function WorkoutDetail({ workout, exercises }: { workout: Workout; exercises: Exercise[] }) {
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const sets = useQuery({
    queryKey: ["workout-sets", workout.id],
    queryFn: () => getWorkoutSets(workout.id),
    enabled: open,
  });
  const remove = useMutation({
    mutationFn: () => deleteWorkout(workout.id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: workoutsQuery.queryKey }),
  });

  return (
    <Panel>
      <button
        className="flex w-full items-center justify-between gap-4 p-4 text-left"
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
      >
        <span className="min-w-0">
          <span className="block font-display text-lg font-semibold text-slate-100">
            {workout.name}
          </span>
          <span className="text-sm text-slate-400">
            {new Date(`${workout.workout_date}T00:00:00`).toLocaleDateString("es")}
            {workout.duration_minutes !== null && ` · ${workout.duration_minutes} min`}
          </span>
        </span>
        <span className="flex shrink-0 items-center gap-3 font-mono text-sm text-cyan-300">
          {workout.total_volume} kg
          <ChevronDown size={16} className={open ? "rotate-180 transition" : "transition"} />
        </span>
      </button>
      {open && (
        <div className="space-y-3 border-t border-cyan-400/15 p-4">
          {workout.notes && <p className="text-sm text-slate-300">{workout.notes}</p>}
          {(sets.isError || remove.isError) && (
            <ErrorText>
              {remove.isError
                ? "No se pudo eliminar la sesión."
                : "No se pudieron cargar las series."}
            </ErrorText>
          )}
          <ul className="space-y-1.5">
            {sets.data?.map((set) => (
              <li key={set.id} className="flex justify-between gap-3 text-sm text-slate-300">
                <span>
                  {exercises.find((exercise) => exercise.id === set.exercise_id)?.name ??
                    "Ejercicio"}
                </span>
                <span className="font-mono text-slate-400">
                  {set.weight} kg × {set.reps}
                  {set.tempo && ` · tempo ${set.tempo}`}
                  {set.rest_seconds !== null && ` · ${set.rest_seconds} s`}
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
      )}
    </Panel>
  );
}

function ExerciseForm({
  exercise,
  onDone,
}: {
  exercise: Exercise | null;
  onDone: () => Promise<void>;
}) {
  const [name, setName] = useState(exercise?.name ?? "");
  const [muscle, setMuscle] = useState(exercise?.muscle_group ?? "");
  const [equipment, setEquipment] = useState(exercise?.equipment ?? "");
  const [description, setDescription] = useState(exercise?.description ?? "");
  const [instructions, setInstructions] = useState(exercise?.instructions ?? "");
  const [secondaryMuscles, setSecondaryMuscles] = useState(
    exercise?.secondary_muscles.join(", ") ?? "",
  );
  const [movementPattern, setMovementPattern] = useState(exercise?.movement_pattern ?? "");
  const save = useMutation({
    mutationFn: async () => {
      const details = {
        description: description.trim() || null,
        instructions: instructions.trim() || null,
        secondary_muscles: secondaryMuscles
          .split(",")
          .map((item) => item.trim())
          .filter(Boolean),
        movement_pattern: movementPattern.trim() || null,
      };
      if (exercise) {
        await updateTrainingExercise(exercise.id, {
          name: name.trim(),
          muscle_group: muscle.trim(),
          equipment: equipment.trim() || null,
          ...details,
        });
        return;
      }
      await addExercise(name.trim(), muscle.trim(), equipment.trim() || null, details);
    },
    onSuccess: onDone,
  });

  return (
    <form
      className="space-y-4"
      onSubmit={(event) => {
        event.preventDefault();
        save.mutate();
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
            onChange={(event) => setName(event.target.value)}
          />
        )}
      </Field>
      <Field label="Grupo muscular principal">
        {(id) => (
          <input
            id={id}
            required
            maxLength={60}
            className="input-system"
            value={muscle}
            onChange={(event) => setMuscle(event.target.value)}
          />
        )}
      </Field>
      <Field label="Grupos secundarios (separados por coma)">
        {(id) => (
          <input
            id={id}
            maxLength={200}
            className="input-system"
            value={secondaryMuscles}
            onChange={(event) => setSecondaryMuscles(event.target.value)}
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
            onChange={(event) => setEquipment(event.target.value)}
          />
        )}
      </Field>
      <Field label="Patrón de movimiento (opcional)">
        {(id) => (
          <input
            id={id}
            maxLength={60}
            className="input-system"
            value={movementPattern}
            onChange={(event) => setMovementPattern(event.target.value)}
          />
        )}
      </Field>
      <Field label="Descripción (opcional)">
        {(id) => (
          <textarea
            id={id}
            maxLength={1000}
            className="input-system min-h-20"
            value={description}
            onChange={(event) => setDescription(event.target.value)}
          />
        )}
      </Field>
      <Field label="Instrucciones propias (opcional)">
        {(id) => (
          <textarea
            id={id}
            maxLength={2000}
            className="input-system min-h-24"
            value={instructions}
            onChange={(event) => setInstructions(event.target.value)}
          />
        )}
      </Field>
      {save.isError && <ErrorText>No se pudo guardar el ejercicio. Inténtalo de nuevo.</ErrorText>}
      <button className="btn-primary w-full py-3" disabled={save.isPending}>
        {save.isPending ? "Guardando…" : exercise ? "Guardar cambios" : "Guardar ejercicio"}
      </button>
    </form>
  );
}
