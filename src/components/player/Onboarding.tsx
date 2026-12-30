import { useEffect, useState } from "react";
import type { Profile, Goal, Skill } from "@/lib/types";
import {
  getGoals,
  getSkills,
  updateProfile,
  addGoal,
  deleteGoal,
  updateSkill,
} from "@/lib/queries";
import { ErrorText } from "./ui";
import { SystemLogo } from "./SystemLogo";
import { Plus, Trash2, ChevronRight, Check } from "lucide-react";

export function Onboarding({ profile, onDone }: { profile: Profile; onDone: () => Promise<void> }) {
  const [step, setStep] = useState(0);
  const [name, setName] = useState(profile.display_name === "Jugador" ? "" : profile.display_name);
  const [hours, setHours] = useState(profile.availability_hours_week || 10);
  const [priorities, setPriorities] = useState<string[]>(
    profile.priorities?.length ? profile.priorities : [],
  );
  const [goals, setGoals] = useState<Goal[]>([]);
  const [skills, setSkills] = useState<Skill[]>([]);
  const [newGoal, setNewGoal] = useState("");
  const [assessments, setAssessments] = useState<Record<string, number>>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    getGoals()
      .then(setGoals)
      .catch(() => setError("No se pudieron cargar tus objetivos. Recarga la página."));
    getSkills()
      .then(setSkills)
      .catch(() => setError("No se pudieron cargar tus habilidades. Recarga la página."));
  }, []);

  const togglePriority = (label: string) => {
    setPriorities((prev) =>
      prev.includes(label) ? prev.filter((p) => p !== label) : [...prev, label],
    );
  };

  const createGoal = async () => {
    const label = newGoal.trim();
    if (!label) return;
    setNewGoal("");
    try {
      const goal = await addGoal(label, "general", 2);
      setGoals((prev) => [...prev, goal]);
    } catch {
      setNewGoal(label);
      setError("No se pudo añadir el objetivo. Inténtalo de nuevo.");
    }
  };

  const removeGoal = async (goal: Goal) => {
    try {
      await deleteGoal(goal.id);
      setGoals((prev) => prev.filter((x) => x.id !== goal.id));
      setPriorities((prev) => prev.filter((p) => p !== goal.label));
    } catch {
      setError("No se pudo eliminar el objetivo. Inténtalo de nuevo.");
    }
  };

  const finish = async () => {
    setBusy(true);
    setError(null);
    try {
      await Promise.all(
        Object.entries(assessments).map(([skillId, mastery]) =>
          updateSkill(skillId, {
            mastery,
            confidence: mastery >= 60 ? "alta" : mastery >= 25 ? "media" : "baja",
          }),
        ),
      );
      await updateProfile(profile.id, {
        display_name: name.trim() || "Jugador",
        availability_hours_week: hours,
        priorities,
        onboarded: true,
      });
      await onDone();
    } catch {
      setError("No se pudo guardar la configuración. Inténtalo de nuevo.");
      setBusy(false);
    }
  };

  const canNext = step !== 0 || name.trim().length > 0;

  return (
    <div className="min-h-screen grid-bg flex flex-col items-center justify-center p-4">
      <div className="w-full max-w-lg animate-fade-in">
        <div className="flex flex-col items-center mb-6 text-center">
          <SystemLogo size={56} />
          <p className="hud-label mt-3">Secuencia de configuración inicial</p>
          <div className="flex gap-1.5 mt-4">
            {[0, 1, 2].map((i) => (
              <div
                key={i}
                className={`h-1 w-10 rounded-full transition-all duration-300 ${i <= step ? "bg-cyan-300 shadow-glow-sm" : "bg-slate-700/60"}`}
              />
            ))}
          </div>
        </div>

        <div className="glass-panel-strong p-6">
          {step === 0 && (
            <div className="space-y-5">
              <div>
                <h2 className="font-display text-xl font-bold text-slate-100">Identificación</h2>
                <p className="text-sm text-slate-400 mt-1">
                  El Sistema necesita saber quién ha despertado.
                </p>
              </div>
              <div>
                <label htmlFor="player-name" className="hud-label block mb-1.5">
                  Tu nombre de jugador
                </label>
                <input
                  id="player-name"
                  className="input-system"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Cómo quieres que te llame el Sistema"
                  autoFocus
                />
              </div>
              <div>
                <label htmlFor="player-hours" className="hud-label block mb-1.5">
                  Disponibilidad semanal: {hours} h
                </label>
                <input
                  id="player-hours"
                  type="range"
                  min={2}
                  max={60}
                  step={1}
                  value={hours}
                  onChange={(e) => setHours(parseInt(e.target.value, 10))}
                  className="w-full accent-cyan-400"
                />
                <p className="text-xs text-slate-500 mt-1">
                  Horas reales por semana que puedes dedicar a tu evolución.
                </p>
              </div>
            </div>
          )}

          {step === 1 && (
            <div className="space-y-4">
              <div>
                <h2 className="font-display text-xl font-bold text-slate-100">Objetivos</h2>
                <p className="text-sm text-slate-400 mt-1">
                  El Sistema ya cargó tus objetivos conocidos. Marca los que son prioridad ahora,
                  edítalos o añade los tuyos.
                </p>
              </div>
              <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
                {goals.map((g) => (
                  <div key={g.id} className="flex items-center gap-2">
                    <button
                      onClick={() => togglePriority(g.label)}
                      className={`flex-1 text-left px-3 py-2.5 rounded-lg border text-sm transition-all ${
                        priorities.includes(g.label)
                          ? "border-cyan-400/50 bg-cyan-400/10 text-cyan-100"
                          : "border-slate-600/40 bg-void-soft/50 text-slate-300 hover:border-cyan-400/30"
                      }`}
                    >
                      <span className="flex items-center gap-2">
                        <span
                          className={`w-4 h-4 rounded border flex items-center justify-center ${priorities.includes(g.label) ? "border-cyan-300 bg-cyan-400/20" : "border-slate-500"}`}
                        >
                          {priorities.includes(g.label) && (
                            <Check size={11} className="text-cyan-300" />
                          )}
                        </span>
                        {g.label}
                      </span>
                    </button>
                    <button
                      onClick={() => void removeGoal(g)}
                      className="p-2 rounded-lg text-slate-600 hover:text-rose-300 hover:bg-rose-400/10 transition-colors"
                      aria-label="Eliminar objetivo"
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                ))}
              </div>
              <div className="flex gap-2">
                <input
                  className="input-system"
                  value={newGoal}
                  onChange={(e) => setNewGoal(e.target.value)}
                  aria-label="Nuevo objetivo"
                  placeholder="Nuevo objetivo..."
                  onKeyDown={(e) => {
                    if (e.key === "Enter") void createGoal();
                  }}
                />
                <button
                  className="btn-system px-3"
                  aria-label="Añadir objetivo"
                  onClick={() => void createGoal()}
                >
                  <Plus size={16} />
                </button>
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-4">
              <div>
                <h2 className="font-display text-xl font-bold text-slate-100">
                  Autoevaluación inicial
                </h2>
                <p className="text-sm text-slate-400 mt-1">
                  Mueve los controles segun tu nivel real actual. Es tu punto de partida, no un
                  juicio. El Sistema medirá el resto.
                </p>
              </div>
              <div className="space-y-3 max-h-80 overflow-y-auto pr-1">
                {skills.map((s) => (
                  <div key={s.id} className="flex items-center gap-3">
                    <div className="w-32 sm:w-40 shrink-0">
                      <p className="font-display text-sm text-slate-200 truncate">{s.name}</p>
                      <p className="text-[10px] text-slate-500 truncate">{s.domain}</p>
                    </div>
                    <input
                      type="range"
                      aria-label={`Nivel de ${s.name}`}
                      min={0}
                      max={100}
                      step={5}
                      defaultValue={s.mastery}
                      onChange={(e) =>
                        setAssessments((prev) => ({
                          ...prev,
                          [s.id]: parseInt(e.target.value, 10),
                        }))
                      }
                      className="flex-1 accent-cyan-400"
                    />
                    <span className="font-mono text-xs text-cyan-300 w-10 text-right">
                      {assessments[s.id] !== undefined ? assessments[s.id] : s.mastery}%
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {error && <ErrorText>{error}</ErrorText>}

          <div className="flex justify-between mt-6">
            <button
              onClick={() => setStep((s) => Math.max(0, s - 1))}
              disabled={step === 0 || busy}
              className="btn-system px-5 py-2"
            >
              Atrás
            </button>
            {step < 2 ? (
              <button
                onClick={() => canNext && setStep((s) => s + 1)}
                disabled={!canNext}
                className="btn-primary px-5 py-2"
              >
                Siguiente <ChevronRight size={16} />
              </button>
            ) : (
              <button onClick={finish} disabled={busy} className="btn-primary px-5 py-2">
                {busy ? "Sincronizando..." : "Despertar"} <ChevronRight size={16} />
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
