export const DOMAINS = [
  "Carrera e Inteligencia",
  "Evolucion Fisica",
  "Conocimiento y Aprendizaje",
  "Inteligencia Social",
  "Creatividad y Artes",
  "Pensamiento Estrategico",
  "Dominio de la Vida",
] as const;

export const DOMAIN_META: Record<string, { color: string; hex: string; glow: string }> = {
  "Carrera e Inteligencia": {
    color: "text-cyan-300",
    hex: "#22d3ee",
    glow: "rgba(34,211,238,0.5)",
  },
  "Evolucion Fisica": { color: "text-orange-300", hex: "#fb923c", glow: "rgba(251,146,60,0.5)" },
  "Conocimiento y Aprendizaje": {
    color: "text-emerald-300",
    hex: "#34d399",
    glow: "rgba(52,211,153,0.5)",
  },
  "Inteligencia Social": { color: "text-sky-300", hex: "#7dd3fc", glow: "rgba(125,211,252,0.5)" },
  "Creatividad y Artes": {
    color: "text-fuchsia-300",
    hex: "#f0abfc",
    glow: "rgba(240,171,252,0.5)",
  },
  "Pensamiento Estrategico": {
    color: "text-amber-300",
    hex: "#fcd34d",
    glow: "rgba(252,211,77,0.5)",
  },
  "Dominio de la Vida": { color: "text-teal-300", hex: "#5eead4", glow: "rgba(94,234,212,0.5)" },
};

export const QUEST_TYPE_META: Record<
  string,
  { label: string; color: string; border: string; hex: string }
> = {
  daily: { label: "Diaria", color: "text-cyan-300", border: "border-cyan-400/40", hex: "#22d3ee" },
  weekly: { label: "Semanal", color: "text-sky-300", border: "border-sky-400/40", hex: "#7dd3fc" },
  main: {
    label: "Principal",
    color: "text-amber-300",
    border: "border-amber-400/40",
    hex: "#fcd34d",
  },
  side: {
    label: "Secundaria",
    color: "text-slate-300",
    border: "border-slate-400/40",
    hex: "#cbd5e1",
  },
  exploration: {
    label: "Exploración",
    color: "text-emerald-300",
    border: "border-emerald-400/40",
    hex: "#34d399",
  },
  boss: { label: "Jefe", color: "text-rose-300", border: "border-rose-400/50", hex: "#fda4af" },
  recovery: {
    label: "Recuperación",
    color: "text-teal-300",
    border: "border-teal-400/40",
    hex: "#5eead4",
  },
  legendary: {
    label: "Legendaria",
    color: "text-yellow-200",
    border: "border-yellow-300/60",
    hex: "#fde047",
  },
};

export const DIFFICULTY_META: Record<string, string> = {
  E: "text-slate-300 border-slate-400/40",
  D: "text-cyan-300 border-cyan-400/40",
  C: "text-sky-300 border-sky-400/40",
  B: "text-amber-300 border-amber-400/40",
  A: "text-rose-300 border-rose-400/40",
  S: "text-yellow-200 border-yellow-300/60",
};

export const ATTRIBUTES = [
  { key: "strength", label: "Fuerza", color: "#fb923c" },
  { key: "intellect", label: "Intelecto", color: "#22d3ee" },
  { key: "discipline", label: "Disciplina", color: "#fcd34d" },
  { key: "vitality", label: "Vitalidad", color: "#34d399" },
  { key: "social", label: "Social", color: "#7dd3fc" },
  { key: "creativity", label: "Creatividad", color: "#f0abfc" },
] as const;

export type AttributeKey = (typeof ATTRIBUTES)[number]["key"];

/** The period a completion counts for, on the player's own calendar as the server computes it. */
export function periodKeyFor(questType: string, state: { today: string; week: string }): string {
  if (questType === "daily") return state.today;
  if (questType === "weekly") return state.week;
  return "once";
}

export const DOMAIN_LABEL: Record<string, string> = {
  "Evolucion Fisica": "Evolución Física",
  "Pensamiento Estrategico": "Pensamiento Estratégico",
};

export const INTENSITY_META: Record<string, { label: string; detail: string }> = {
  recuperacion: {
    label: "Recuperación",
    detail: "Las diarias duran la mitad y conservan todo su XP hasta que retomes el ritmo.",
  },
  suave: {
    label: "Suave",
    detail: "Las diarias duran un 30 % menos y conservan todo su XP.",
  },
  normal: { label: "Normal", detail: "Las diarias mantienen su duración y su XP." },
  intenso: {
    label: "Intenso",
    detail: "Las diarias duran un 25 % más y dan un 25 % más de XP.",
  },
};

/** Real records some missions are checked against, and where they are recorded. */
export const REQUIREMENT_META: Record<
  string,
  { label: string; to: "/entrenamiento" | "/conocimiento" | "/misiones"; action: string }
> = {
  sets_today: { label: "series registradas hoy", to: "/entrenamiento", action: "Registrar sesión" },
  workouts_week: {
    label: "sesiones esta semana",
    to: "/entrenamiento",
    action: "Registrar sesión",
  },
  learning_minutes_today: {
    label: "minutos de enfoque hoy",
    to: "/conocimiento",
    action: "Registrar enfoque",
  },
  daily_streak: { label: "días seguidos con una diaria", to: "/misiones", action: "Ver diarias" },
};

export const RARITY_META: Record<
  string,
  { label: string; tone: "slate" | "cyan" | "amber" | "rose" }
> = {
  comun: { label: "Común", tone: "slate" },
  raro: { label: "Raro", tone: "cyan" },
  epico: { label: "Épico", tone: "rose" },
  legentario: { label: "Legendario", tone: "amber" },
};
