export interface RankInfo {
  rank: "E" | "D" | "C" | "B" | "A" | "S";
  minLevel: number;
  minXp: number;
}

export const RANKS: RankInfo[] = [
  { rank: "E", minLevel: 1, minXp: 0 },
  { rank: "D", minLevel: 5, minXp: 1600 },
  { rank: "C", minLevel: 10, minXp: 8100 },
  { rank: "B", minLevel: 18, minXp: 28900 },
  { rank: "A", minLevel: 28, minXp: 72900 },
  { rank: "S", minLevel: 40, minXp: 152100 },
];

export function levelFromXp(xp: number): number {
  return Math.floor(Math.sqrt(Math.max(0, xp) / 100)) + 1;
}

export function xpForLevel(level: number): number {
  return Math.pow(Math.max(0, level - 1), 2) * 100;
}

export function levelProgress(xp: number): {
  level: number;
  current: number;
  needed: number;
  pct: number;
} {
  const level = levelFromXp(xp);
  const base = xpForLevel(level);
  const next = xpForLevel(level + 1);
  const current = xp - base;
  const needed = next - base;
  return {
    level,
    current,
    needed,
    pct: needed > 0 ? Math.min(100, (current / needed) * 100) : 100,
  };
}

export function rankFromXp(xp: number): RankInfo {
  let info: RankInfo = { rank: "E", minLevel: 1, minXp: 0 };
  for (const r of RANKS) {
    if (xp >= r.minXp) info = r;
  }
  return info;
}

const HALF_LIFE_DAYS: Record<string, number> = { alta: 30, media: 20, baja: 12 };

export function daysSince(dateStr: string | null | undefined): number {
  if (!dateStr) return 999;
  const then = new Date(dateStr + "T00:00:00").getTime();
  return Math.max(0, Math.floor((Date.now() - then) / 86_400_000));
}

export function readiness(skill: {
  mastery: number;
  confidence: string;
  last_practice_date: string | null;
}): number {
  const days = daysSince(skill.last_practice_date);
  const halfLife = HALF_LIFE_DAYS[skill.confidence] ?? 15;
  const factor = Math.pow(0.5, days / halfLife);
  return Math.round(skill.mastery * factor);
}

export function readinessLabel(readinessPct: number): { label: string; color: string } {
  if (readinessPct >= 70) return { label: "Listo", color: "text-emerald-300" };
  if (readinessPct >= 40) return { label: "En mantenimiento", color: "text-cyan-300" };
  if (readinessPct >= 15) return { label: "Decayendo", color: "text-amber-300" };
  return { label: "Oxidado", color: "text-rose-300" };
}

/** Same table as quest_reward in the database, which sets the reward that counts. */
export function questReward(type: string, difficulty: string): number {
  const base: Record<string, number> = { E: 25, D: 50, C: 90, B: 160, A: 300, S: 600 };
  const factor: Record<string, number> = {
    weekly: 2,
    main: 3,
    side: 1.5,
    exploration: 1.5,
    boss: 3,
    legendary: 5,
  };
  return Math.round((base[difficulty] ?? 0) * (factor[type] ?? 1));
}
