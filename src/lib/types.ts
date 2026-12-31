export interface Profile {
  id: string;
  user_id: string;
  display_name: string;
  title: string;
  bio: string | null;
  availability_hours_week: number;
  priorities: string[];
  onboarded: boolean;
  timezone: string;
  intensity_mode: IntensityMode;
  memory_summary: MemorySummary | null;
  memory_updated_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface Goal {
  id: string;
  user_id: string;
  label: string;
  category: string;
  priority: number;
  active: boolean;
  achieved_at: string | null;
  created_at: string;
}

export interface PlayerAttributes {
  id: string;
  user_id: string;
  strength: number;
  intellect: number;
  discipline: number;
  vitality: number;
  social: number;
  creativity: number;
  streak_days: number;
  last_activity_date: string | null;
}

export interface Skill {
  id: string;
  user_id: string;
  name: string;
  domain: string;
  description: string | null;
  mastery: number;
  demonstrated_mastery: number;
  confidence: "baja" | "media" | "alta";
  last_practice_date: string | null;
  next_action: string | null;
  position_x: number;
  position_y: number;
  is_custom: boolean;
  origin: "system" | "player" | "ai";
  unlocked_at: string | null;
  unlock_level: number;
  unlock_xp: number;
  unlock_attribute:
    | keyof Pick<
        PlayerAttributes,
        "strength" | "intellect" | "discipline" | "vitality" | "social" | "creativity"
      >
    | null;
  unlock_attribute_value: number;
  prerequisite_mastery: number;
  specialization: string | null;
  skill_level: number;
  max_level: number;
  upgrade_xp_cost: number;
  effects: { level: number; description: string }[];
}

export interface SkillPrereq {
  id: string;
  skill_id: string;
  prerequisite_id: string;
}

export interface SkillUpgradePurchase {
  id: string;
  skill_id: string;
  skill_level: number;
  xp_cost: number;
  effect: { level: number; description: string } | Record<string, never>;
  created_at: string;
}

export interface SkillAssessment {
  id: string;
  skill_id: string;
  mastery: number;
  confidence: string;
  evidence: string | null;
  created_at: string;
}

export interface QuestObjective {
  label: string;
}

export interface Quest {
  id: string;
  user_id: string;
  name: string;
  description: string | null;
  quest_type:
    "daily" | "weekly" | "main" | "side" | "exploration" | "boss" | "recovery" | "legendary";
  difficulty: "E" | "D" | "C" | "B" | "A" | "S";
  category: string;
  xp_reward: number;
  duration_minutes: number;
  objectives: QuestObjective[];
  evidence_required: string | null;
  verification_method: "automatic" | "ai_evaluated" | "self_reported";
  success_criteria: string[];
  is_system: boolean;
  active: boolean;
  source: "system" | "player" | "ai";
  requirement: { metric?: string; target?: number; reveal?: boolean } | null;
  progress: { period?: string; done?: number[] };
  accepted_at: string | null;
  rationale: string | null;
  skill_id: string | null;
  created_at: string;
}

export interface QuestCompletion {
  id: string;
  quest_id: string;
  xp_granted: number;
  evidence: string | null;
  period_key: string;
  completed_at: string;
}

export interface MissionEvidence {
  id: string;
  quest_id: string;
  period_key: string;
  attempt: number;
  content: string;
  status: "pending" | "passed" | "failed";
  created_at: string;
  evaluated_at: string | null;
}

export interface MissionEvaluation {
  id: string;
  quest_id: string;
  evidence_id: string;
  passed: boolean;
  score: number;
  summary: string;
  criteria: { criterion: string; met: boolean; explanation: string }[];
  correct: string[];
  incorrect: string[];
  improvements: string[];
  created_at: string;
}

export interface XpTransaction {
  id: string;
  amount: number;
  source: string;
  description: string | null;
  created_at: string;
}

export interface Exercise {
  id: string;
  user_id: string | null;
  name: string;
  muscle_group: string;
  equipment: string | null;
  is_global: boolean;
  description: string | null;
  instructions: string | null;
  secondary_muscles: string[];
  movement_pattern: string | null;
}

export interface WorkoutRoutine {
  id: string;
  user_id: string;
  name: string;
  description: string | null;
  scheduled_weekdays: number[];
  created_at: string;
  updated_at: string;
}

export interface WorkoutRoutineExercise {
  id: string;
  user_id: string;
  routine_id: string;
  exercise_id: string;
  position: number;
  target_sets: number;
  reps_min: number;
  reps_max: number;
  rest_seconds: number;
  tempo_eccentric_seconds: number;
  tempo_pause_seconds: number;
  tempo_concentric_seconds: number;
  target_weight: number | null;
  notes: string | null;
  is_warmup: boolean;
  created_at: string;
}

export interface Workout {
  id: string;
  user_id: string;
  name: string;
  workout_date: string;
  duration_minutes: number | null;
  total_volume: number;
  notes: string | null;
  created_at: string;
}

export interface WorkoutSet {
  id: string;
  workout_id: string;
  exercise_id: string;
  set_index: number;
  weight: number;
  reps: number;
  tempo: string | null;
  rest_seconds: number | null;
}

export interface BodyMeasurement {
  id: string;
  user_id: string;
  measured_at: string;
  weight_kg: number | null;
  neck_cm: number | null;
  chest_cm: number | null;
  waist_cm: number | null;
  hip_cm: number | null;
  left_arm_cm: number | null;
  right_arm_cm: number | null;
  left_thigh_cm: number | null;
  right_thigh_cm: number | null;
  notes: string | null;
  created_at: string;
}

export type WorkoutRestState = "idle" | "running" | "paused";
export type WorkoutSessionStatus = "active" | "completed" | "abandoned";

export interface WorkoutSession {
  id: string;
  user_id: string;
  routine_id: string | null;
  workout_id: string | null;
  name: string;
  status: WorkoutSessionStatus;
  started_at: string;
  completed_at: string | null;
  revision: number;
  rest_state: WorkoutRestState;
  rest_started_at: string | null;
  rest_ends_at: string | null;
  rest_remaining_seconds: number | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface WorkoutSessionSet {
  id: string;
  sequence: number;
  session_id: string;
  exercise_id: string;
  set_index: number;
  weight: number;
  reps: number;
  tempo: string | null;
  rest_seconds: number | null;
  is_warmup: boolean;
  created_at: string;
}

export interface JournalEntry {
  id: string;
  entry_date: string;
  content: string;
  mood: string | null;
  created_at: string;
}

export interface Discovery {
  id: string;
  name: string;
  description: string | null;
  rarity: "comun" | "raro" | "epico" | "legentario";
  discovered_at: string;
}

export interface Achievement {
  id: string;
  code: string;
  name: string;
  description: string | null;
  title: string | null;
  rarity: "comun" | "raro" | "epico" | "legentario";
  is_global: boolean;
  metric: string | null;
  threshold: number | null;
}

export interface PlayerAchievement {
  id: string;
  achievement_id: string;
  unlocked_at: string;
}

export interface AiRecommendation {
  id: string;
  rec_type: "mission" | "skill" | "warning" | "report" | "discovery";
  payload: Record<string, unknown>;
  reason: string | null;
  status: "nuevo" | "aceptado" | "descartado" | "pospuesto";
  snoozed_until: string | null;
  created_at: string;
}

export type IntensityMode = "auto" | "suave" | "normal" | "intenso";

export interface PlayerState {
  today: string;
  week: string;
  intensity: {
    mode: IntensityMode;
    level: "recuperacion" | "suave" | "normal" | "intenso";
    idle_days: number;
    active_days_7: number;
    daily_rate: number;
    time_factor: number;
    xp_factor: number;
  };
  metrics: Record<string, number>;
}

/** What every server function that can move progress returns. */
export interface ProgressResult {
  xp_granted: number;
  xp_before: number;
  xp_total: number;
  achievements: { name: string; title: string | null; rarity: string }[];
}

export interface WorkoutResult extends ProgressResult {
  records: { exercise: string; weight: number; previous: number }[];
}

export interface LearningSession {
  id: string;
  skill_id: string | null;
  title: string;
  kind: "libro" | "curso" | "proyecto" | "idioma" | "practica" | "otro";
  minutes: number;
  pages: number | null;
  takeaway: string | null;
  session_date: string;
  created_at: string;
}

export interface PlayerMemory {
  id: string;
  kind: "contexto" | "preferencia" | "limite" | "objetivo";
  content: string;
  source: "jugador" | "ia";
  created_at: string;
}

export interface MemorySummary {
  enfoque: string;
  hechos: string[];
  estimaciones: string[];
  preferencias: string[];
  limites: string[];
  proximos_pasos: string[];
}

export interface MissionProposal {
  name: string;
  description: string;
  quest_type: "daily" | "weekly" | "side" | "exploration" | "recovery" | "boss";
  difficulty: "E" | "D" | "C" | "B" | "A" | "S";
  category: string;
  duration_minutes: number;
  objectives: string[];
  evidence_required?: string;
  verification_method: "automatic" | "ai_evaluated" | "self_reported";
  success_criteria: string[];
  metric?: "sets_today" | "workouts_week" | "learning_minutes_today";
  target?: number;
  skill?: string;
  replaces_quest_id?: string;
  replaces_name?: string;
}

/** Shared by every recommendation: facts come from the database, the rest is the AI's reading. */
export interface RecommendationBasis {
  facts?: string[];
  estimate?: string;
}

export interface EvolutionReport {
  period_start: string;
  period_end: string;
  stats: { label: string; value: number; previous: number; unit?: string }[];
  headline: string;
  facts: string[];
  analysis: string[];
  suggestions: string[];
}
