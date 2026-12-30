import { useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Activity, Ruler } from "lucide-react";
import {
  addWorkoutMeasurement,
  workoutMeasurementsQuery,
  workoutMuscleMapQuery,
} from "@/lib/workout-queries";
import { ErrorText, Field, Panel } from "@/components/player/ui";

const MEASUREMENT_FIELDS = [
  ["weight_kg", "Peso corporal (kg)"],
  ["neck_cm", "Cuello (cm)"],
  ["chest_cm", "Pecho (cm)"],
  ["waist_cm", "Cintura (cm)"],
  ["hip_cm", "Cadera (cm)"],
  ["left_arm_cm", "Brazo izquierdo (cm)"],
  ["right_arm_cm", "Brazo derecho (cm)"],
  ["left_thigh_cm", "Muslo izquierdo (cm)"],
  ["right_thigh_cm", "Muslo derecho (cm)"],
] as const;

function localDate(): string {
  const date = new Date();
  date.setMinutes(date.getMinutes() - date.getTimezoneOffset());
  return date.toISOString().slice(0, 10);
}

export function BodyMeasurementsPanel() {
  const queryClient = useQueryClient();
  const { data: measurements = [], isError } = useQuery(workoutMeasurementsQuery);
  const [values, setValues] = useState<Record<string, string>>({});
  const [measuredAt, setMeasuredAt] = useState(localDate());
  const [notes, setNotes] = useState("");
  const save = useMutation({
    mutationFn: async () => {
      const read = (key: string) =>
        values[key] === "" || values[key] === undefined ? null : Number(values[key]);
      const entries = {
        weight_kg: read("weight_kg"),
        neck_cm: read("neck_cm"),
        chest_cm: read("chest_cm"),
        waist_cm: read("waist_cm"),
        hip_cm: read("hip_cm"),
        left_arm_cm: read("left_arm_cm"),
        right_arm_cm: read("right_arm_cm"),
        left_thigh_cm: read("left_thigh_cm"),
        right_thigh_cm: read("right_thigh_cm"),
      };
      if (Object.values(entries).every((value) => value === null)) {
        throw new Error("Introduce al menos una medida.");
      }
      return addWorkoutMeasurement({
        measured_at: measuredAt,
        ...entries,
        notes: notes.trim() || null,
      });
    },
    onSuccess: async () => {
      setValues({});
      setNotes("");
      await queryClient.invalidateQueries({ queryKey: workoutMeasurementsQuery.queryKey });
    },
  });

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    save.mutate();
  }

  return (
    <section className="mt-8 space-y-4">
      <div>
        <h2 className="font-display text-lg font-semibold text-slate-100">Medidas corporales</h2>
        <p className="text-sm text-slate-400">
          Solo se guardan los datos que introduces; no se calculan diagnósticos ni cambios
          estimados.
        </p>
      </div>
      <Panel className="p-4">
        <form className="space-y-4" onSubmit={submit}>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <Field label="Fecha">
              {(id) => (
                <input
                  id={id}
                  type="date"
                  className="input-system"
                  required
                  value={measuredAt}
                  onChange={(event) => setMeasuredAt(event.target.value)}
                />
              )}
            </Field>
            {MEASUREMENT_FIELDS.map(([key, label]) => (
              <Field key={key} label={label}>
                {(id) => (
                  <input
                    id={id}
                    className="input-system"
                    type="number"
                    min="0.1"
                    step="0.1"
                    value={values[key] ?? ""}
                    onChange={(event) =>
                      setValues((current) => ({ ...current, [key]: event.target.value }))
                    }
                  />
                )}
              </Field>
            ))}
          </div>
          <Field label="Notas (opcional)">
            {(id) => (
              <textarea
                id={id}
                className="input-system min-h-20"
                maxLength={1000}
                value={notes}
                onChange={(event) => setNotes(event.target.value)}
              />
            )}
          </Field>
          {save.isError && <ErrorText>{save.error.message}</ErrorText>}
          {isError && <ErrorText>No se pudo cargar el historial de medidas.</ErrorText>}
          <button className="btn-primary px-4 py-2.5" disabled={save.isPending}>
            <Ruler size={16} /> Guardar medidas
          </button>
        </form>
      </Panel>
      <div className="grid gap-3 md:grid-cols-2">
        {measurements.map((measurement) => {
          const recorded = MEASUREMENT_FIELDS.flatMap(([key, label]) => {
            const value = measurement[key];
            return value === null ? [] : [`${label}: ${value}`];
          });
          return (
            <Panel key={measurement.id} className="p-4">
              <p className="font-display text-sm font-semibold text-emerald-100">
                {new Date(`${measurement.measured_at}T00:00:00`).toLocaleDateString("es")}
              </p>
              <p className="mt-2 text-sm text-slate-300">{recorded.join(" · ")}</p>
              {measurement.notes && (
                <p className="mt-2 text-xs text-slate-400">{measurement.notes}</p>
              )}
            </Panel>
          );
        })}
      </div>
    </section>
  );
}

const MUSCLE_ZONES = [
  { name: "Pecho", matches: ["pecho", "chest"], side: "front", x: 90, y: 58 },
  { name: "Hombros", matches: ["hombro", "shoulder", "deltoid"], side: "both", x: 60, y: 50 },
  { name: "Bíceps", matches: ["biceps", "bíceps"], side: "front", x: 35, y: 85 },
  { name: "Tríceps", matches: ["triceps", "tríceps"], side: "back", x: 35, y: 85 },
  { name: "Espalda", matches: ["espalda", "back", "dorsal", "lat"], side: "back", x: 90, y: 67 },
  { name: "Core", matches: ["core", "abdomen", "abdominal"], side: "front", x: 90, y: 93 },
  { name: "Glúteos", matches: ["glute", "glúte"], side: "back", x: 90, y: 125 },
  { name: "Cuádriceps", matches: ["cuádr", "quad"], side: "front", x: 74, y: 161 },
  {
    name: "Isquiotibiales",
    matches: ["isquio", "hamstring", "femoral"],
    side: "back",
    x: 74,
    y: 161,
  },
  { name: "Pantorrillas", matches: ["pantorr", "gemelo", "calf"], side: "both", x: 74, y: 204 },
] as const;

function getZoneCount(counts: Map<string, number>, matches: readonly string[]): number {
  return [...counts].reduce(
    (total, [muscle, sets]) =>
      matches.some((match) => muscle.toLocaleLowerCase().includes(match)) ? total + sets : total,
    0,
  );
}

export function MuscleMapPanel() {
  const { data = [], isPending, isError } = useQuery(workoutMuscleMapQuery);
  const counts = new Map(data.map(({ muscle, sets }) => [muscle, sets]));
  const max = Math.max(1, ...data.map((item) => item.sets));
  const mappedNames = new Set(
    MUSCLE_ZONES.flatMap((zone) =>
      [...counts.keys()].filter((name) =>
        zone.matches.some((match) => name.toLocaleLowerCase().includes(match)),
      ),
    ),
  );
  const unclassified = [...counts].filter(([name]) => !mappedNames.has(name));

  return (
    <section className="mt-8 space-y-4">
      <div>
        <h2 className="flex items-center gap-2 font-display text-lg font-semibold text-slate-100">
          <Activity size={18} className="text-emerald-300" /> Mapa muscular
        </h2>
        <p className="text-sm text-slate-400">
          Series de las últimas cuatro semanas agrupadas según las etiquetas de tus ejercicios.
        </p>
      </div>
      {isError && (
        <ErrorText>No se pudo calcular el mapa con los entrenamientos guardados.</ErrorText>
      )}
      {isPending ? (
        <Panel className="p-4 text-sm text-slate-400">Cargando distribución…</Panel>
      ) : (
        <Panel className="space-y-4 p-4">
          <p className="text-xs text-slate-500">
            Orientativo y basado únicamente en tus registros; no evalúa anatomía, condición física
            ni salud.
          </p>
          {data.length === 0 ? (
            <p className="text-sm text-slate-400">Aún no hay series recientes para mostrar.</p>
          ) : (
            <>
              <div className="grid gap-3 sm:grid-cols-2">
                {(["front", "back"] as const).map((side) => (
                  <div key={side} className="rounded-lg border border-white/10 p-3">
                    <p className="mb-3 text-center text-xs uppercase tracking-wider text-slate-400">
                      {side === "front" ? "Frontal" : "Posterior"}
                    </p>
                    <svg
                      viewBox="0 0 180 230"
                      role="img"
                      aria-label={`Mapa muscular ${side === "front" ? "frontal" : "posterior"}`}
                      className="mx-auto h-64 w-full max-w-[220px]"
                    >
                      <path
                        d="M76 22 Q90 12 104 22 L110 42 129 49 146 84 130 91 119 69 116 116 127 171 112 176 98 126 95 104 85 104 82 126 68 176 53 171 64 116 61 69 50 91 34 84 51 49 70 42Z"
                        fill="#10212a"
                        stroke="#68828a"
                        strokeWidth="2"
                      />
                      <circle
                        cx="90"
                        cy="27"
                        r="13"
                        fill="#10212a"
                        stroke="#68828a"
                        strokeWidth="2"
                      />
                      {MUSCLE_ZONES.filter(
                        (zone) => zone.side === side || zone.side === "both",
                      ).map((zone) => {
                        const count = getZoneCount(counts, zone.matches);
                        const alpha = count === 0 ? 0.08 : 0.2 + (count / max) * 0.75;
                        return (
                          <g key={zone.name}>
                            <ellipse
                              cx={zone.x}
                              cy={zone.y}
                              rx="13"
                              ry="8"
                              fill={`rgba(52, 211, 153, ${alpha})`}
                              stroke="#6ee7b7"
                              strokeOpacity="0.6"
                            />
                            <title>
                              {zone.name}: {count} series
                            </title>
                          </g>
                        );
                      })}
                    </svg>
                  </div>
                ))}
              </div>
              <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {data.map(({ muscle, sets }) => (
                  <li
                    key={muscle}
                    className="flex justify-between gap-3 rounded bg-slate-900/50 px-3 py-2 text-sm"
                  >
                    <span className="text-slate-300">{muscle}</span>
                    <span className="font-mono text-emerald-200">{sets} series</span>
                  </li>
                ))}
              </ul>
              {unclassified.length > 0 && (
                <p className="text-xs text-slate-500">
                  Las etiquetas no reconocidas se conservan en la lista y no se asignan a una zona
                  anatómica.
                </p>
              )}
            </>
          )}
        </Panel>
      )}
    </section>
  );
}
