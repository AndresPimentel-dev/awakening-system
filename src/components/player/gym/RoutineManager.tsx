import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Plus, Save, Trash2 } from "lucide-react";
import type { Exercise, WorkoutRoutineExercise } from "@/lib/types";
import {
  addWorkoutRoutineExercise,
  createWorkoutRoutine,
  deleteWorkoutRoutine,
  deleteWorkoutRoutineExercise,
  updateWorkoutRoutine,
  updateWorkoutRoutineExercise,
  type WorkoutRoutinePlan,
} from "@/lib/workout-queries";
import { ErrorText, Field, Panel } from "@/components/player/ui";

const WEEKDAYS = [
  { value: 0, label: "Domingo", short: "D" },
  { value: 1, label: "Lunes", short: "L" },
  { value: 2, label: "Martes", short: "M" },
  { value: 3, label: "Miércoles", short: "X" },
  { value: 4, label: "Jueves", short: "J" },
  { value: 5, label: "Viernes", short: "V" },
  { value: 6, label: "Sábado", short: "S" },
];

export function RoutineManager({
  routines,
  exercises,
}: {
  routines: WorkoutRoutinePlan[];
  exercises: Exercise[];
}) {
  const queryClient = useQueryClient();
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const create = useMutation({
    mutationFn: () => createWorkoutRoutine(name, description),
    onSuccess: async () => {
      setName("");
      setDescription("");
      await queryClient.invalidateQueries({ queryKey: ["workout-routines"] });
    },
  });

  return (
    <section className="mt-8 space-y-4">
      <div>
        <h2 className="font-display text-lg font-semibold text-slate-100">Rutinas</h2>
        <p className="text-sm text-slate-400">
          Programa días de entrenamiento, series, descanso y tempo por ejercicio.
        </p>
      </div>
      <Panel className="p-4">
        <form
          className="grid gap-3 md:grid-cols-[1fr_2fr_auto] items-end"
          onSubmit={(event) => {
            event.preventDefault();
            create.mutate();
          }}
        >
          <Field label="Nombre de la rutina">
            {(id) => (
              <input
                id={id}
                required
                maxLength={100}
                className="input-system"
                value={name}
                onChange={(event) => setName(event.target.value)}
              />
            )}
          </Field>
          <Field label="Descripción opcional">
            {(id) => (
              <input
                id={id}
                maxLength={1000}
                className="input-system"
                value={description}
                onChange={(event) => setDescription(event.target.value)}
              />
            )}
          </Field>
          <button className="btn-primary px-4 py-2.5" disabled={create.isPending}>
            <Plus size={16} /> Crear rutina
          </button>
        </form>
        {create.isError && <ErrorText>No se pudo guardar la rutina.</ErrorText>}
      </Panel>
      {routines.map((routine) => (
        <RoutineCard key={routine.id} routine={routine} exercises={exercises} />
      ))}
      <div
        className="grid grid-cols-2 gap-2 sm:grid-cols-4 xl:grid-cols-7"
        aria-label="Horario semanal de rutinas"
      >
        {WEEKDAYS.map((day) => {
          const scheduled = routines.filter((routine) =>
            routine.scheduled_weekdays.includes(day.value),
          );
          return (
            <div key={day.value} className="min-h-20 rounded-md border border-white/10 p-2">
              <p className="hud-label">{day.label}</p>
              <p className="mt-1 text-xs text-slate-300">
                {scheduled.map((routine) => routine.name).join(", ") || "Sin rutina"}
              </p>
            </div>
          );
        })}
      </div>
      {routines.length === 0 && (
        <p className="text-sm text-slate-400">
          Aún no has creado rutinas. Puedes iniciar una sesión libre.
        </p>
      )}
    </section>
  );
}

function RoutineCard({
  routine,
  exercises,
}: {
  routine: WorkoutRoutinePlan;
  exercises: Exercise[];
}) {
  const queryClient = useQueryClient();
  const [name, setName] = useState(routine.name);
  const [description, setDescription] = useState(routine.description ?? "");
  const [scheduledWeekdays, setScheduledWeekdays] = useState<number[]>(routine.scheduled_weekdays);
  const [exerciseId, setExerciseId] = useState(exercises[0]?.id ?? "");
  const [targetSets, setTargetSets] = useState("3");
  const [repsMin, setRepsMin] = useState("8");
  const [repsMax, setRepsMax] = useState("12");
  const [restSeconds, setRestSeconds] = useState("90");
  const [tempoEccentric, setTempoEccentric] = useState("3");
  const [tempoPause, setTempoPause] = useState("1");
  const [tempoConcentric, setTempoConcentric] = useState("2");
  const [targetWeight, setTargetWeight] = useState("");
  const [exerciseNotes, setExerciseNotes] = useState("");

  const refresh = () => queryClient.invalidateQueries({ queryKey: ["workout-routines"] });
  const update = useMutation({
    mutationFn: () =>
      updateWorkoutRoutine(routine.id, {
        name: name.trim(),
        description: description.trim() || null,
        scheduled_weekdays: scheduledWeekdays,
      }),
    onSuccess: refresh,
  });
  const remove = useMutation({
    mutationFn: () => deleteWorkoutRoutine(routine.id),
    onSuccess: refresh,
  });
  const addExercise = useMutation({
    mutationFn: () => {
      if (!exerciseId) throw new Error("Selecciona un ejercicio.");
      return addWorkoutRoutineExercise({
        routine_id: routine.id,
        exercise_id: exerciseId,
        position: Math.max(-1, ...routine.exercises.map((item) => item.position)) + 1,
        target_sets: Number(targetSets),
        reps_min: Number(repsMin),
        reps_max: Number(repsMax),
        rest_seconds: Number(restSeconds),
        tempo_eccentric_seconds: Number(tempoEccentric),
        tempo_pause_seconds: Number(tempoPause),
        tempo_concentric_seconds: Number(tempoConcentric),
        target_weight: targetWeight === "" ? null : Number(targetWeight),
        notes: exerciseNotes.trim() || null,
        is_warmup: false,
      });
    },
    onSuccess: async () => {
      setExerciseNotes("");
      await refresh();
    },
  });

  return (
    <Panel className="space-y-4 p-4">
      <div className="grid gap-3 md:grid-cols-[1fr_2fr_auto_auto] items-end">
        <Field label="Rutina">
          {(id) => (
            <input
              id={id}
              required
              maxLength={100}
              className="input-system"
              value={name}
              onChange={(event) => setName(event.target.value)}
            />
          )}
        </Field>
        <Field label="Descripción">
          {(id) => (
            <input
              id={id}
              maxLength={1000}
              className="input-system"
              value={description}
              onChange={(event) => setDescription(event.target.value)}
            />
          )}
        </Field>
        <button
          className="btn-system px-3 py-2"
          disabled={update.isPending}
          onClick={() => update.mutate()}
        >
          <Save size={15} /> Guardar
        </button>
        <button
          className="btn-system px-3 py-2 text-rose-300"
          disabled={remove.isPending}
          onClick={() => {
            if (window.confirm(`¿Eliminar la rutina "${routine.name}"?`)) remove.mutate();
          }}
        >
          <Trash2 size={15} /> Eliminar
        </button>
      </div>
      <fieldset className="space-y-2">
        <legend className="text-xs font-medium text-slate-400">Días programados</legend>
        <div className="flex flex-wrap gap-2">
          {WEEKDAYS.map((day) => (
            <label
              key={day.value}
              className="flex cursor-pointer items-center gap-2 rounded-md border border-white/10 px-2.5 py-1.5 text-xs text-slate-300"
            >
              <input
                type="checkbox"
                aria-label={day.label}
                checked={scheduledWeekdays.includes(day.value)}
                onChange={() =>
                  setScheduledWeekdays((days) =>
                    days.includes(day.value)
                      ? days.filter((value) => value !== day.value)
                      : [...days, day.value].sort((a, b) => a - b),
                  )
                }
              />
              {day.label}
            </label>
          ))}
          <span className="self-center text-xs text-slate-500">
            {scheduledWeekdays.length === 0
              ? "Sin horario semanal"
              : "Se muestra en el calendario semanal"}
          </span>
        </div>
      </fieldset>
      {(update.isError || remove.isError || addExercise.isError) && (
        <ErrorText>
          No se pudo guardar el cambio de la rutina. Revisa si sus ejercicios siguen disponibles.
        </ErrorText>
      )}
      <ol className="space-y-3">
        {routine.exercises.map((item) => (
          <RoutineExerciseRow key={item.id} item={item} exercises={exercises} onSaved={refresh} />
        ))}
      </ol>
      <form
        className="grid gap-3 rounded-lg border border-cyan-400/15 p-3 md:grid-cols-4"
        onSubmit={(event) => {
          event.preventDefault();
          addExercise.mutate();
        }}
      >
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
        <Field label="Series objetivo">
          {(id) => (
            <input
              id={id}
              className="input-system"
              type="number"
              min={1}
              max={30}
              required
              value={targetSets}
              onChange={(event) => setTargetSets(event.target.value)}
            />
          )}
        </Field>
        <Field label="Repeticiones min–max">
          {(id) => (
            <div className="flex gap-2">
              <input
                aria-label="Repeticiones mínimas"
                className="input-system"
                type="number"
                min={1}
                max={1000}
                required
                value={repsMin}
                onChange={(event) => setRepsMin(event.target.value)}
              />
              <input
                id={id}
                aria-label="Repeticiones máximas"
                className="input-system"
                type="number"
                min={1}
                max={1000}
                required
                value={repsMax}
                onChange={(event) => setRepsMax(event.target.value)}
              />
            </div>
          )}
        </Field>
        <Field label="Descanso (s)">
          {(id) => (
            <input
              id={id}
              className="input-system"
              type="number"
              min={0}
              max={3600}
              required
              value={restSeconds}
              onChange={(event) => setRestSeconds(event.target.value)}
            />
          )}
        </Field>
        <NumberField
          label="Excéntrica (s)"
          value={tempoEccentric}
          min={0}
          max={60}
          onChange={setTempoEccentric}
        />
        <NumberField
          label="Pausa (s)"
          value={tempoPause}
          min={0}
          max={60}
          onChange={setTempoPause}
        />
        <NumberField
          label="Concéntrica (s)"
          value={tempoConcentric}
          min={0}
          max={60}
          onChange={setTempoConcentric}
        />
        <Field label="Carga objetivo (kg, opcional)">
          {(id) => (
            <input
              id={id}
              className="input-system"
              type="number"
              min={0}
              max={2000}
              step="0.25"
              value={targetWeight}
              onChange={(event) => setTargetWeight(event.target.value)}
            />
          )}
        </Field>
        <Field label="Notas (opcional)">
          {(id) => (
            <input
              id={id}
              className="input-system"
              maxLength={1000}
              value={exerciseNotes}
              onChange={(event) => setExerciseNotes(event.target.value)}
            />
          )}
        </Field>
        <button
          className="btn-primary self-end px-3 py-2.5"
          disabled={addExercise.isPending || exercises.length === 0}
        >
          <Plus size={15} /> Añadir ejercicio
        </button>
      </form>
    </Panel>
  );
}

function RoutineExerciseRow({
  item,
  exercises,
  onSaved,
}: {
  item: WorkoutRoutineExercise;
  exercises: Exercise[];
  onSaved: () => Promise<void>;
}) {
  const [exerciseId, setExerciseId] = useState(item.exercise_id);
  const [targetSets, setTargetSets] = useState(String(item.target_sets));
  const [repsMin, setRepsMin] = useState(String(item.reps_min));
  const [repsMax, setRepsMax] = useState(String(item.reps_max));
  const [restSeconds, setRestSeconds] = useState(String(item.rest_seconds));
  const [tempoEccentric, setTempoEccentric] = useState(String(item.tempo_eccentric_seconds));
  const [tempoPause, setTempoPause] = useState(String(item.tempo_pause_seconds));
  const [tempoConcentric, setTempoConcentric] = useState(String(item.tempo_concentric_seconds));
  const [targetWeight, setTargetWeight] = useState(item.target_weight?.toString() ?? "");
  const [notes, setNotes] = useState(item.notes ?? "");
  const update = useMutation({
    mutationFn: () =>
      updateWorkoutRoutineExercise(item.id, {
        exercise_id: exerciseId,
        target_sets: Number(targetSets),
        reps_min: Number(repsMin),
        reps_max: Number(repsMax),
        rest_seconds: Number(restSeconds),
        tempo_eccentric_seconds: Number(tempoEccentric),
        tempo_pause_seconds: Number(tempoPause),
        tempo_concentric_seconds: Number(tempoConcentric),
        target_weight: targetWeight === "" ? null : Number(targetWeight),
        notes: notes.trim() || null,
      }),
    onSuccess: onSaved,
  });
  const remove = useMutation({
    mutationFn: () => deleteWorkoutRoutineExercise(item.id),
    onSuccess: onSaved,
  });
  const warmup = useMutation({
    mutationFn: () => updateWorkoutRoutineExercise(item.id, { is_warmup: !item.is_warmup }),
    onSuccess: onSaved,
  });

  return (
    <li className="grid gap-2 rounded-lg border border-white/10 p-3 md:grid-cols-[2fr_repeat(4,1fr)_auto] items-end">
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
      <NumberField label="Series" value={targetSets} min={1} max={30} onChange={setTargetSets} />
      <NumberField label="Reps min" value={repsMin} min={1} max={1000} onChange={setRepsMin} />
      <NumberField label="Reps max" value={repsMax} min={1} max={1000} onChange={setRepsMax} />
      <NumberField
        label="Descanso s"
        value={restSeconds}
        min={0}
        max={3600}
        onChange={setRestSeconds}
      />
      <NumberField
        label="Excéntrica s"
        value={tempoEccentric}
        min={0}
        max={60}
        onChange={setTempoEccentric}
      />
      <NumberField label="Pausa s" value={tempoPause} min={0} max={60} onChange={setTempoPause} />
      <NumberField
        label="Concéntrica s"
        value={tempoConcentric}
        min={0}
        max={60}
        onChange={setTempoConcentric}
      />
      <div className="flex gap-2">
        <button
          className="btn-system p-2"
          aria-label="Guardar programación"
          onClick={() => update.mutate()}
        >
          <Save size={15} />
        </button>
        <button
          className="btn-system p-2 text-rose-300"
          aria-label="Quitar ejercicio de rutina"
          onClick={() => remove.mutate()}
        >
          <Trash2 size={15} />
        </button>
      </div>
      <Field label="Carga objetivo (kg)">
        {(id) => (
          <input
            id={id}
            className="input-system"
            type="number"
            min={0}
            max={2000}
            step="0.25"
            value={targetWeight}
            onChange={(event) => setTargetWeight(event.target.value)}
          />
        )}
      </Field>
      <Field label="Notas">
        {(id) => (
          <input
            id={id}
            className="input-system"
            maxLength={1000}
            value={notes}
            onChange={(event) => setNotes(event.target.value)}
          />
        )}
      </Field>
      <label className="flex items-center gap-2 text-sm text-slate-300">
        <input
          type="checkbox"
          checked={item.is_warmup}
          disabled={warmup.isPending}
          onChange={() => warmup.mutate()}
        />
        Calentamiento
      </label>
      {(update.isError || remove.isError || warmup.isError) && (
        <ErrorText>No se pudo guardar este ejercicio.</ErrorText>
      )}
    </li>
  );
}

function NumberField({
  label,
  value,
  min,
  max,
  onChange,
}: {
  label: string;
  value: string;
  min: number;
  max: number;
  onChange: (value: string) => void;
}) {
  return (
    <Field label={label}>
      {(id) => (
        <input
          id={id}
          className="input-system"
          type="number"
          min={min}
          max={max}
          required
          value={value}
          onChange={(event) => onChange(event.target.value)}
        />
      )}
    </Field>
  );
}
