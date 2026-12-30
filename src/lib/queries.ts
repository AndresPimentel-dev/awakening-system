import { queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { lovable } from "@/integrations/lovable-client";
import { getTrainingExerciseCatalog } from "./workout-queries";
import type { TablesInsert, TablesUpdate } from "@/integrations/supabase/types";
import type {
  Profile,
  Goal,
  PlayerAttributes,
  Skill,
  SkillPrereq,
  SkillAssessment,
  Quest,
  QuestCompletion,
  SkillUpgradePurchase,
  MissionEvidence,
  MissionEvaluation,
  XpTransaction,
  Exercise,
  Workout,
  WorkoutSet,
  JournalEntry,
  Discovery,
  Achievement,
  PlayerAchievement,
  AiRecommendation,
  LearningSession,
  PlayerMemory,
  PlayerState,
  ProgressResult,
  WorkoutResult,
} from "./types";

export async function getProfile(): Promise<Profile | null> {
  const { data, error } = await supabase.from("profiles").select("*").maybeSingle();
  if (error) throw error;
  return data as unknown as Profile | null;
}

export async function updateProfile(id: string, patch: TablesUpdate<"profiles">): Promise<void> {
  const { error } = await supabase.from("profiles").update(patch).eq("id", id);
  if (error) throw error;
}

export async function getAttributes(): Promise<PlayerAttributes | null> {
  const { data, error } = await supabase.from("player_attributes").select("*").maybeSingle();
  if (error) throw error;
  return data as unknown as PlayerAttributes | null;
}

export async function getGoals(): Promise<Goal[]> {
  const { data, error } = await supabase.from("goals").select("*").order("priority");
  if (error) throw error;
  return (data ?? []) as unknown as Goal[];
}

export async function addGoal(label: string, category: string, priority: number): Promise<Goal> {
  const { data, error } = await supabase
    .from("goals")
    .insert({ label, category, priority })
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function updateGoal(id: string, patch: TablesUpdate<"goals">): Promise<void> {
  const { error } = await supabase.from("goals").update(patch).eq("id", id);
  if (error) throw error;
}

export async function deleteGoal(id: string): Promise<void> {
  const { error } = await supabase.from("goals").delete().eq("id", id);
  if (error) throw error;
}

export async function getSkills(): Promise<Skill[]> {
  const { error: syncError } = await supabase.rpc("sync_skill_unlocks");
  if (syncError) throw syncError;
  const { data, error } = await supabase.from("skills").select("*").order("name");
  if (error) throw error;
  return (data ?? []) as unknown as Skill[];
}

export async function addSkill(s: TablesInsert<"skills">): Promise<Skill> {
  const { data, error } = await supabase.from("skills").insert(s).select().single();
  if (error) throw error;
  return data as unknown as Skill;
}

export async function updateSkill(id: string, patch: TablesUpdate<"skills">): Promise<void> {
  const { error } = await supabase.from("skills").update(patch).eq("id", id);
  if (error) throw error;
}

export async function deleteSkill(id: string): Promise<void> {
  const { error } = await supabase.from("skills").delete().eq("id", id);
  if (error) throw error;
}

export async function getPrereqs(): Promise<SkillPrereq[]> {
  const { data, error } = await supabase.from("skill_prerequisites").select("*");
  if (error) throw error;
  return (data ?? []) as unknown as SkillPrereq[];
}

export async function getSkillUpgradePurchases(): Promise<SkillUpgradePurchase[]> {
  const { data, error } = await supabase
    .from("skill_upgrade_purchases")
    .select("*")
    .order("created_at", { ascending: false });
  if (error) throw error;
  return data as unknown as SkillUpgradePurchase[];
}

export async function upgradeSkill(skillId: string): Promise<{
  skill_id: string;
  skill_level: number;
  xp_cost: number;
  xp_available: number;
  effect: { level: number; description: string } | Record<string, never>;
}> {
  const { data, error } = await supabase.rpc("upgrade_skill", { p_skill_id: skillId });
  if (error) throw error;
  return data as unknown as {
    skill_id: string;
    skill_level: number;
    xp_cost: number;
    xp_available: number;
    effect: { level: number; description: string } | Record<string, never>;
  };
}

export async function addPrereq(skillId: string, prerequisiteId: string): Promise<void> {
  const { error } = await supabase
    .from("skill_prerequisites")
    .insert({ skill_id: skillId, prerequisite_id: prerequisiteId });
  if (error) throw error;
}

export async function removePrereq(id: string): Promise<void> {
  const { error } = await supabase.from("skill_prerequisites").delete().eq("id", id);
  if (error) throw error;
}

export async function getAssessments(skillId: string): Promise<SkillAssessment[]> {
  const { data, error } = await supabase
    .from("skill_assessments")
    .select("*")
    .eq("skill_id", skillId)
    .order("created_at", { ascending: false })
    .limit(20);
  if (error) throw error;
  return (data ?? []) as unknown as SkillAssessment[];
}

export async function logAssessment(
  skillId: string,
  mastery: number,
  confidence: string,
  evidence: string | null,
): Promise<ProgressResult> {
  const { data, error } = await supabase.rpc("log_skill_assessment", {
    p_skill_id: skillId,
    p_mastery: mastery,
    p_confidence: confidence,
    ...(evidence ? { p_evidence: evidence } : {}),
  });
  if (error) throw error;
  return data as unknown as ProgressResult;
}

export async function getQuests(): Promise<Quest[]> {
  const { data, error } = await supabase.from("quests").select("*").order("created_at");
  if (error) throw error;
  return (data ?? []) as unknown as Quest[];
}

export async function addQuest(q: TablesInsert<"quests">): Promise<Quest> {
  const { data, error } = await supabase.from("quests").insert(q).select().single();
  if (error) throw error;
  return data as unknown as Quest;
}

export async function updateQuest(id: string, patch: TablesUpdate<"quests">): Promise<void> {
  const { error } = await supabase.from("quests").update(patch).eq("id", id);
  if (error) throw error;
}

export async function deleteQuest(id: string): Promise<void> {
  const { error } = await supabase.from("quests").delete().eq("id", id);
  if (error) throw error;
}

// One-time missions stay completed forever, so they are read apart from the recent history.
export async function getCompletions(): Promise<QuestCompletion[]> {
  const table = () =>
    supabase.from("quest_completions").select("*").order("completed_at", { ascending: false });
  const [recent, once] = await Promise.all([
    table().neq("period_key", "once").limit(500),
    table().eq("period_key", "once").limit(1000),
  ]);
  if (recent.error) throw recent.error;
  if (once.error) throw once.error;
  return [...recent.data, ...once.data];
}

export async function getMissionEvidence(): Promise<MissionEvidence[]> {
  const { data, error } = await supabase
    .from("mission_evidence")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(200);
  if (error) throw error;
  return data as unknown as MissionEvidence[];
}

export async function getMissionEvaluations(): Promise<MissionEvaluation[]> {
  const { data, error } = await supabase
    .from("mission_evaluations")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(200);
  if (error) throw error;
  return data as unknown as MissionEvaluation[];
}

export async function completeQuest(
  questId: string,
  evidence: string | null,
): Promise<ProgressResult> {
  const { data, error } = await supabase.rpc("complete_quest", {
    p_quest_id: questId,
    ...(evidence ? { p_evidence: evidence } : {}),
  });
  if (error) throw error;
  return data as unknown as ProgressResult;
}

export async function acceptQuest(questId: string): Promise<{ name: string; revealed: boolean }> {
  const { data, error } = await supabase.rpc("accept_quest", { p_quest_id: questId });
  if (error) throw error;
  return data as unknown as { name: string; revealed: boolean };
}

export async function setQuestObjective(
  questId: string,
  index: number,
  done: boolean,
): Promise<void> {
  const { error } = await supabase.rpc("set_quest_objective", {
    p_quest_id: questId,
    p_index: index,
    p_done: done,
  });
  if (error) throw error;
}

export async function getXpTransactions(): Promise<XpTransaction[]> {
  const { data, error } = await supabase
    .from("xp_transactions")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(400);
  if (error) throw error;
  return (data ?? []) as unknown as XpTransaction[];
}

export async function getTotalXp(): Promise<number> {
  const { data: auth } = await lovable.auth.getSession();
  if (!auth) return 0;
  const { data, error } = await supabase.rpc("player_total_xp", {
    p_user_id: auth.user.id,
  });
  if (error) throw error;
  return data;
}

export async function getExercises(): Promise<Exercise[]> {
  const { data, error } = await supabase.from("exercises").select("*").order("name");
  if (error) throw error;
  return (data ?? []) as unknown as Exercise[];
}

export async function addExercise(
  name: string,
  muscleGroup: string,
  equipment: string | null,
  details: Pick<
    TablesInsert<"exercises">,
    "description" | "instructions" | "secondary_muscles" | "movement_pattern"
  > = {},
): Promise<Exercise> {
  const { data: auth, error: authError } = await lovable.auth.getSession();
  if (authError) throw authError;
  if (!auth) throw new Error("Debes iniciar sesión para crear ejercicios.");
  const { data, error } = await supabase
    .from("exercises")
    .insert({
      user_id: auth.user.id,
      name,
      muscle_group: muscleGroup,
      equipment,
      ...details,
    })
    .select()
    .single();
  if (error) throw error;
  return data as unknown as Exercise;
}

export async function getWorkouts(): Promise<Workout[]> {
  const { data, error } = await supabase
    .from("workouts")
    .select("*")
    .order("workout_date", { ascending: false })
    .order("created_at", { ascending: false })
    .limit(100);
  if (error) throw error;
  return (data ?? []) as unknown as Workout[];
}

export async function logWorkout(input: {
  name: string;
  date: string;
  duration: number | null;
  notes: string;
  sets: { exercise_id: string; weight: number; reps: number }[];
}): Promise<WorkoutResult> {
  const { data, error } = await supabase.rpc("log_workout", {
    p_name: input.name,
    p_date: input.date,
    // The function takes null for "not recorded"; the generated type does not say so.
    p_duration: input.duration as number,
    p_notes: input.notes,
    p_sets: input.sets,
  });
  if (error) throw error;
  return data as unknown as WorkoutResult;
}

export async function getExerciseHistory(
  exerciseId: string,
): Promise<{ date: string; weight: number }[]> {
  const { data, error } = await supabase
    .from("workout_sets")
    .select("weight, workouts!inner(workout_date)")
    .eq("exercise_id", exerciseId)
    .order("created_at", { ascending: false })
    .limit(500);
  if (error) throw error;
  const best = new Map<string, number>();
  for (const row of data) {
    const date = row.workouts.workout_date;
    best.set(date, Math.max(best.get(date) ?? 0, Number(row.weight)));
  }
  return [...best]
    .map(([date, weight]) => ({ date, weight }))
    .sort((a, b) => a.date.localeCompare(b.date));
}

export async function getWorkoutSets(workoutId: string): Promise<WorkoutSet[]> {
  const { data, error } = await supabase
    .from("workout_sets")
    .select("*")
    .eq("workout_id", workoutId)
    .order("set_index");
  if (error) throw error;
  return (data ?? []) as unknown as WorkoutSet[];
}

export async function deleteWorkout(id: string): Promise<void> {
  const { error } = await supabase.from("workouts").delete().eq("id", id);
  if (error) throw error;
}

export async function getJournalEntries(): Promise<JournalEntry[]> {
  const { data, error } = await supabase
    .from("journal_entries")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(100);
  if (error) throw error;
  return data;
}

export async function addJournalEntry(content: string, mood: string | null): Promise<void> {
  const { error } = await supabase.from("journal_entries").insert({ content, mood });
  if (error) throw error;
}

export async function deleteJournalEntry(id: string): Promise<void> {
  const { error } = await supabase.from("journal_entries").delete().eq("id", id);
  if (error) throw error;
}

export async function getDiscoveries(): Promise<Discovery[]> {
  const { data, error } = await supabase
    .from("discoveries")
    .select("*")
    .order("discovered_at", { ascending: false });
  if (error) throw error;
  return (data ?? []) as unknown as Discovery[];
}

export async function addDiscovery(
  name: string,
  description: string,
  rarity: Discovery["rarity"],
): Promise<void> {
  const { error } = await supabase.from("discoveries").insert({ name, description, rarity });
  if (error) throw error;
}

export async function getAchievements(): Promise<Achievement[]> {
  const { data, error } = await supabase.from("achievements").select("*").order("code");
  if (error) throw error;
  return (data ?? []) as unknown as Achievement[];
}

export async function getPlayerAchievements(): Promise<PlayerAchievement[]> {
  const { data, error } = await supabase.from("player_achievements").select("*");
  if (error) throw error;
  return (data ?? []) as unknown as PlayerAchievement[];
}

export async function getLearningSessions(): Promise<LearningSession[]> {
  const { data, error } = await supabase
    .from("learning_sessions")
    .select("*")
    .order("session_date", { ascending: false })
    .order("created_at", { ascending: false })
    .limit(200);
  if (error) throw error;
  return data as unknown as LearningSession[];
}

export async function logLearning(input: {
  title: string;
  kind: string;
  minutes: number;
  pages: number | null;
  takeaway: string;
  skillId: string | null;
}): Promise<ProgressResult> {
  const { data, error } = await supabase.rpc("log_learning", {
    p_title: input.title,
    p_kind: input.kind,
    p_minutes: input.minutes,
    // Null means "not recorded" for both; the generated types do not say so.
    p_pages: input.pages as number,
    p_takeaway: input.takeaway,
    p_skill_id: input.skillId as string,
  });
  if (error) throw error;
  return data as unknown as ProgressResult;
}

export async function deleteLearningSession(id: string): Promise<void> {
  const { error } = await supabase.from("learning_sessions").delete().eq("id", id);
  if (error) throw error;
}

export async function getMemories(): Promise<PlayerMemory[]> {
  const { data, error } = await supabase
    .from("player_memories")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(200);
  if (error) throw error;
  return data as unknown as PlayerMemory[];
}

export async function addMemory(kind: PlayerMemory["kind"], content: string): Promise<void> {
  const { error } = await supabase.from("player_memories").insert({ kind, content });
  if (error) throw error;
}

export async function deleteMemory(id: string): Promise<void> {
  const { error } = await supabase.from("player_memories").delete().eq("id", id);
  if (error) throw error;
}

async function getRecommendations(
  filter: "pending" | "resolved" | "report",
): Promise<AiRecommendation[]> {
  let query = supabase.from("ai_recommendations").select("*");
  if (filter === "report") query = query.eq("rec_type", "report");
  else
    query = query
      .neq("rec_type", "report")
      .in("status", filter === "pending" ? ["nuevo", "pospuesto"] : ["aceptado", "descartado"]);
  const { data, error } = await query.order("created_at", { ascending: false }).limit(40);
  if (error) throw error;
  return data as unknown as AiRecommendation[];
}

export async function resolveRecommendation(
  id: string,
  action: "accept" | "dismiss" | "postpone",
): Promise<{ status: string; kind: string | null; created_id: string | null }> {
  if (action === "accept") {
    const { data: recommendation, error: lookupError } = await supabase
      .from("ai_recommendations")
      .select("rec_type")
      .eq("id", id)
      .maybeSingle();
    if (lookupError) throw lookupError;
    if (recommendation?.rec_type === "skill") {
      const { data, error } = await supabase.rpc("accept_ai_skill_recommendation", { p_id: id });
      if (error) throw error;
      return data as unknown as { status: string; kind: string | null; created_id: string | null };
    }
  }
  const { data, error } = await supabase.rpc("resolve_recommendation", {
    p_id: id,
    p_action: action,
  });
  if (error) throw error;
  return data as unknown as { status: string; kind: string | null; created_id: string | null };
}

async function getPlayerState(): Promise<PlayerState> {
  const { data, error } = await supabase.rpc("player_state");
  if (error) throw error;
  return data as unknown as PlayerState;
}

// Days reset at the player's own midnight, so the server has to know their time zone first.
async function syncTimezone(profile: Profile | null): Promise<void> {
  const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  if (profile && timezone && profile.timezone !== timezone)
    await updateProfile(profile.id, { timezone });
}

async function getPlayerData() {
  const profile = await getProfile();
  await syncTimezone(profile);
  const [attrs, goals, skills, quests, completions, xp, prereqs, totalXp, state] =
    await Promise.all([
      getAttributes(),
      getGoals(),
      getSkills(),
      getQuests(),
      getCompletions(),
      getXpTransactions(),
      getPrereqs(),
      getTotalXp(),
      getPlayerState(),
    ]);
  return { profile, attrs, goals, skills, quests, completions, xp, prereqs, totalXp, state };
}
export type PlayerData = Awaited<ReturnType<typeof getPlayerData>>;

export const playerQuery = queryOptions({ queryKey: ["player"], queryFn: getPlayerData });
export const skillUpgradePurchasesQuery = queryOptions({
  queryKey: ["skill-upgrade-purchases"],
  queryFn: getSkillUpgradePurchases,
});
export const missionVerificationQuery = queryOptions({
  queryKey: ["mission-verification"],
  queryFn: async () => {
    const [evidence, evaluations] = await Promise.all([
      getMissionEvidence(),
      getMissionEvaluations(),
    ]);
    return { evidence, evaluations };
  },
});
export const workoutsQuery = queryOptions({ queryKey: ["workouts"], queryFn: getWorkouts });
export const exercisesQuery = queryOptions({
  queryKey: ["exercises"],
  queryFn: getTrainingExerciseCatalog,
});
export const learningQuery = queryOptions({
  queryKey: ["learning"],
  queryFn: getLearningSessions,
});
export const journalQuery = queryOptions({ queryKey: ["journal"], queryFn: getJournalEntries });
export const memoriesQuery = queryOptions({ queryKey: ["memories"], queryFn: getMemories });
export const discoveriesQuery = queryOptions({
  queryKey: ["discoveries"],
  queryFn: getDiscoveries,
});
export const achievementsQuery = queryOptions({
  queryKey: ["achievements"],
  queryFn: async () => {
    // Unlocks anything already earned, such as by a journal entry, before reading the list.
    const { error } = await supabase.rpc("sync_achievements");
    if (error) throw error;
    const [catalog, unlocked] = await Promise.all([getAchievements(), getPlayerAchievements()]);
    return { catalog, unlocked };
  },
});
export const recommendationsQuery = queryOptions({
  queryKey: ["recommendations", "pending"],
  queryFn: () => getRecommendations("pending"),
});
export const resolvedRecommendationsQuery = queryOptions({
  queryKey: ["recommendations", "resolved"],
  queryFn: () => getRecommendations("resolved"),
});
export const reportsQuery = queryOptions({
  queryKey: ["recommendations", "reports"],
  queryFn: () => getRecommendations("report"),
});
