import type {
  Goal,
  LearningSession,
  PlayerState,
  Profile,
  Quest,
  QuestCompletion,
  Skill,
  SkillPrereq,
  Workout,
} from "./types";
import { DOMAIN_LABEL, DOMAINS } from "./constants";
import { levelProgress, readiness } from "./progression";

/** The records both the screens and the Game Master reason about. */
export interface Snapshot {
  profile: Profile | null;
  goals: Goal[];
  skills: Skill[];
  prereqs: SkillPrereq[];
  quests: Quest[];
  completions: QuestCompletion[];
  workouts: Workout[];
  learning: LearningSession[];
  totalXp: number;
  state: PlayerState;
}

export interface Fact {
  id: string;
  text: string;
  /** Derived by a formula instead of recorded. */
  estimate?: boolean;
}

export interface Signal {
  id: string;
  tone: "aviso" | "oportunidad";
  title: string;
  detail: string;
  to: "/misiones" | "/habilidades" | "/entrenamiento" | "/conocimiento" | "/sistema";
  skillId?: string;
}

export function addDays(date: string, days: number): string {
  const d = new Date(date + "T00:00:00Z");
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export function daysBetween(from: string, to: string): number {
  return Math.round((Date.parse(to + "T00:00:00Z") - Date.parse(from + "T00:00:00Z")) / 86_400_000);
}

export const UNLOCK_MASTERY = 20;

export type SkillStatus = "bloqueada" | "disponible" | "activa" | "oxidada" | "dominada";

export function skillStatus(
  skill: Skill,
  skills: Skill[],
  prereqs: SkillPrereq[],
  today: string,
): SkillStatus {
  const blocked = prereqs.some(
    (p) =>
      p.skill_id === skill.id &&
      (skills.find((s) => s.id === p.prerequisite_id)?.mastery ?? 100) < UNLOCK_MASTERY,
  );
  if (blocked && skill.mastery < 10) return "bloqueada";
  const idle = skill.last_practice_date ? daysBetween(skill.last_practice_date, today) : null;
  if (idle !== null && skill.mastery >= UNLOCK_MASTERY && readiness(skill) < skill.mastery * 0.5)
    return "oxidada";
  if (skill.mastery >= 80) return "dominada";
  return idle !== null && idle <= 14 ? "activa" : "disponible";
}

/** Minutes a week the active recurring missions ask for, after the current intensity. */
export function weeklyLoad(quests: Quest[], timeFactor: number): number {
  return Math.round(
    quests
      .filter((q) => q.active && q.accepted_at !== null)
      .reduce((sum, q) => {
        if (q.quest_type === "daily") return sum + q.duration_minutes * 7 * timeFactor;
        return q.quest_type === "weekly" ? sum + q.duration_minutes : sum;
      }, 0),
  );
}

/** How often each active daily was done on the last seven full days, today excluded. */
export function dailyAdherence(s: Snapshot): { quest: Quest; done: number; expected: number }[] {
  const from = addDays(s.state.today, -7);
  return s.quests
    .filter((q) => q.quest_type === "daily" && q.active && q.accepted_at !== null)
    .map((quest) => ({
      quest,
      done: s.completions.filter(
        (c) => c.quest_id === quest.id && c.period_key >= from && c.period_key < s.state.today,
      ).length,
      expected: Math.min(
        7,
        Math.max(0, daysBetween((quest.accepted_at ?? s.state.today).slice(0, 10), s.state.today)),
      ),
    }));
}

function hours(minutes: number): string {
  return (minutes / 60).toLocaleString("es", { maximumFractionDigits: 1 }) + " h";
}

export function weekTotals(s: Snapshot, weeksAgo: number) {
  const end = addDays(s.state.today, -7 * weeksAgo);
  const start = addDays(end, -6);
  const inWeek = (date: string) => date >= start && date <= end;
  const workouts = s.workouts.filter((w) => inWeek(w.workout_date));
  return {
    start,
    end,
    workouts: workouts.length,
    volume: Math.round(workouts.reduce((sum, w) => sum + Number(w.total_volume), 0)),
    learningMinutes: s.learning
      .filter((l) => inWeek(l.session_date))
      .reduce((sum, l) => sum + l.minutes, 0),
  };
}

/** Numbered statements taken from the records. The Game Master may only cite these as facts. */
export function buildFacts(s: Snapshot): Fact[] {
  const facts: Omit<Fact, "id">[] = [];
  const add = (text: string, estimate = false) =>
    facts.push(estimate ? { text, estimate } : { text });
  const { intensity } = s.state;
  const level = levelProgress(s.totalXp);
  const now = weekTotals(s, 0);
  const before = weekTotals(s, 1);

  add(
    `Nivel ${level.level} con ${s.totalXp} XP en total; faltan ${level.needed - level.current} XP para el siguiente.`,
  );
  add(
    s.totalXp === 0
      ? "Todavía no hay ninguna actividad con XP registrada."
      : `Última actividad hace ${intensity.idle_days} días; ${intensity.active_days_7} días activos en los últimos 7.`,
  );
  if (s.profile)
    add(
      `Las misiones diarias y semanales activas piden ${hours(weeklyLoad(s.quests, intensity.time_factor))} por semana y el jugador declaró ${s.profile.availability_hours_week} h disponibles.`,
    );
  for (const a of dailyAdherence(s))
    if (a.expected > 0)
      add(`"${a.quest.name}": completada ${a.done} de los últimos ${a.expected} días.`);
  const once = new Map(s.completions.map((c) => [c.quest_id, c.completed_at.slice(0, 10)]));
  for (const q of s.quests)
    if (q.quest_type !== "daily" && once.has(q.id))
      add(`Misión "${q.name}" completada por última vez el ${once.get(q.id)}.`);
  add(
    `Entrenamientos: ${now.workouts} en los últimos 7 días y ${before.workouts} en los 7 anteriores.`,
  );
  add(
    `Volumen levantado: ${now.volume} kg en los últimos 7 días y ${before.volume} kg en los 7 anteriores.`,
  );
  add(
    `Aprendizaje registrado: ${now.learningMinutes} min en los últimos 7 días y ${before.learningMinutes} min en los 7 anteriores.`,
  );
  for (const k of s.skills) {
    add(
      `${k.name}: maestría ${k.mastery}% según la última autoevaluación, ${
        k.last_practice_date
          ? `última práctica hace ${daysBetween(k.last_practice_date, s.state.today)} días`
          : "sin práctica registrada"
      }.`,
    );
    if (k.last_practice_date) add(`${k.name}: preparación actual del ${readiness(k)}%.`, true);
  }
  for (const g of s.goals)
    add(
      g.achieved_at
        ? `Objetivo cumplido el ${g.achieved_at.slice(0, 10)}: ${g.label}.`
        : `Objetivo ${g.active ? "activo" : "en pausa"}: ${g.label}.`,
    );
  return facts.map((f, i) => ({ id: `F${i + 1}`, ...f }));
}

/** Warnings and openings found without AI, so they are there even when Gemini is not. */
export function findSignals(s: Snapshot): Signal[] {
  const signals: Signal[] = [];
  const { intensity, today } = s.state;
  const account = s.profile ? daysBetween(s.profile.created_at.slice(0, 10), today) : 0;
  const load = weeklyLoad(s.quests, intensity.time_factor);
  const capacity = (s.profile?.availability_hours_week ?? 0) * 60;

  if (intensity.idle_days >= 3)
    signals.push({
      id: "inactividad",
      tone: "aviso",
      title: `${intensity.idle_days} días sin actividad`,
      detail: "Una sola misión corta basta para volver a poner en marcha el Sistema.",
      to: "/misiones",
    });
  if (capacity > 0 && load > capacity * 1.1)
    signals.push({
      id: "sobrecarga",
      tone: "aviso",
      title: "Carga por encima de tu tiempo",
      detail: `Tus misiones recurrentes piden ${hours(load)} por semana y declaraste ${hours(capacity)}. Pausa alguna.`,
      to: "/misiones",
    });
  const missed = dailyAdherence(s)
    .filter((a) => a.expected >= 3 && a.done / a.expected < 0.4)
    .sort((a, b) => a.done / a.expected - b.done / b.expected)[0];
  if (missed)
    signals.push({
      id: "diaria-perdida",
      tone: "aviso",
      title: `"${missed.quest.name}" se te escapa`,
      detail: `Completada ${missed.done} de los últimos ${missed.expected} días.`,
      to: "/misiones",
    });
  const lastWorkout = s.workouts[0]?.workout_date;
  if (lastWorkout ? daysBetween(lastWorkout, today) >= 7 : account >= 7)
    signals.push({
      id: "sin-entrenar",
      tone: "aviso",
      title: "El cuerpo se estanca",
      detail: lastWorkout
        ? `Tu último entrenamiento fue hace ${daysBetween(lastWorkout, today)} días.`
        : "Aún no has registrado ningún entrenamiento.",
      to: "/entrenamiento",
    });
  const lastLearning = s.learning[0]?.session_date;
  if (lastLearning ? daysBetween(lastLearning, today) >= 7 : account >= 7)
    signals.push({
      id: "sin-aprender",
      tone: "aviso",
      title: "El aprendizaje está en pausa",
      detail: lastLearning
        ? `Tu última sesión registrada fue hace ${daysBetween(lastLearning, today)} días.`
        : "Aún no has registrado ninguna sesión de aprendizaje.",
      to: "/conocimiento",
    });
  const rusty = s.skills
    .filter((k) => skillStatus(k, s.skills, s.prereqs, today) === "oxidada")
    .sort((a, b) => b.mastery - a.mastery)[0];
  if (rusty)
    signals.push({
      id: `oxidada-${rusty.id}`,
      tone: "aviso",
      title: `${rusty.name} pierde filo`,
      detail: `Tenías un ${rusty.mastery}% y se estima en un ${readiness(rusty)}% por falta de práctica.`,
      to: "/habilidades",
      skillId: rusty.id,
    });

  for (const goal of s.goals.filter((g) => g.active && !g.achieved_at)) {
    const skill = s.skills.find(
      (k) => k.mastery >= 80 && goal.label.toLowerCase().includes(k.name.toLowerCase()),
    );
    if (skill)
      signals.push({
        id: `objetivo-${goal.id}`,
        tone: "oportunidad",
        title: "¿Objetivo cumplido?",
        detail: `${skill.name} está al ${skill.mastery}%. Si ya cumpliste "${goal.label}", márcalo y el Sistema cambiará de prioridad.`,
        to: "/sistema",
      });
  }
  const level = levelProgress(s.totalXp);
  if (level.pct >= 80)
    signals.push({
      id: "nivel",
      tone: "oportunidad",
      title: `A un paso del nivel ${level.level + 1}`,
      detail: `Te faltan ${level.needed - level.current} XP.`,
      to: "/misiones",
    });
  for (const k of s.skills) {
    if (skillStatus(k, s.skills, s.prereqs, today) !== "bloqueada") continue;
    const gate = s.prereqs
      .filter((p) => p.skill_id === k.id)
      .map((p) => s.skills.find((x) => x.id === p.prerequisite_id))
      .filter((x): x is Skill => x !== undefined && x.mastery < UNLOCK_MASTERY);
    const only = gate[0];
    if (gate.length === 1 && only && only.mastery >= UNLOCK_MASTERY / 2) {
      signals.push({
        id: `desbloqueo-${k.id}`,
        tone: "oportunidad",
        title: `${k.name} está cerca de abrirse`,
        detail: `Lleva ${only.name} del ${only.mastery}% al ${UNLOCK_MASTERY}%.`,
        to: "/habilidades",
        skillId: only.id,
      });
      break;
    }
  }
  const untouched = DOMAINS.filter(
    (d) => !s.skills.some((k) => k.domain === d && k.last_practice_date),
  );
  const domain = untouched[0];
  if (domain && untouched.length < DOMAINS.length)
    signals.push({
      id: "dominio",
      tone: "oportunidad",
      title: `${DOMAIN_LABEL[domain] ?? domain}, sin explorar`,
      detail: "Todavía no hay práctica registrada en este dominio.",
      to: "/habilidades",
    });
  return signals;
}

/** A free spot for a new skill: outwards from its parent or domain hub, away from the others. */
export function placeSkill(
  origin: { x: number; y: number },
  taken: { position_x: number; position_y: number }[],
): { x: number; y: number } {
  const outward = Math.atan2(origin.y, origin.x);
  let best = { x: origin.x, y: origin.y, clearance: -1 };
  for (const distance of [170, 260, 350]) {
    for (const turn of [0, 0.5, -0.5, 1, -1, 1.5, -1.5]) {
      const x = Math.round(origin.x + Math.cos(outward + turn) * distance);
      const y = Math.round(origin.y + Math.sin(outward + turn) * distance);
      const clearance = Math.min(
        ...taken.map((t) => Math.hypot(t.position_x - x, t.position_y - y)),
        Infinity,
      );
      if (clearance >= 150) return { x, y };
      if (clearance > best.clearance) best = { x, y, clearance };
    }
  }
  return { x: best.x, y: best.y };
}
