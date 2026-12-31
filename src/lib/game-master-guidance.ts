export interface GoalRecord {
  label: string;
  achieved_at: string | null;
  active: boolean;
}

export function buildGameMasterGuidance(
  goals: GoalRecord[],
  idleDays: number,
): {
  days_without_activity: number;
  recovery_mode: boolean;
  active_goals: string[];
  completed_goals: { label: string; achieved_on: string }[];
} {
  const days = Number.isInteger(idleDays) && idleDays > 0 ? idleDays : 0;
  return {
    days_without_activity: days,
    recovery_mode: days >= 3,
    active_goals: goals
      .filter((goal) => goal.active && !goal.achieved_at)
      .map((goal) => goal.label),
    completed_goals: goals.flatMap((goal) =>
      goal.achieved_at ? [{ label: goal.label, achieved_on: goal.achieved_at.slice(0, 10) }] : [],
    ),
  };
}

export function allowMissionDuringRecovery(
  idleDays: number,
  mission: { quest_type: string; difficulty: string; duration_minutes: number },
  alreadyRecommended = false,
): boolean {
  if (idleDays < 3) return true;
  return (
    !alreadyRecommended &&
    mission.quest_type === "recovery" &&
    (mission.difficulty === "E" || mission.difficulty === "D") &&
    mission.duration_minutes <= 20
  );
}

export function uniqueNewMemories<T extends { content: string }>(
  existing: string[],
  candidates: T[],
): T[] {
  const seen = new Set(existing.map((content) => content.trim().toLocaleLowerCase("es")));
  const unique: T[] = [];
  for (const candidate of candidates) {
    const key = candidate.content.trim().toLocaleLowerCase("es");
    if (!key || seen.has(key)) continue;
    seen.add(key);
    unique.push(candidate);
    if (unique.length === 5) break;
  }
  return unique;
}
