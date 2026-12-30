-- ============ TABLAS ============

CREATE TABLE public.profiles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL UNIQUE DEFAULT auth.uid(),
  display_name text NOT NULL DEFAULT 'Jugador',
  title text NOT NULL DEFAULT 'Despierto',
  bio text,
  availability_hours_week int NOT NULL DEFAULT 10,
  priorities jsonb NOT NULL DEFAULT '[]'::jsonb,
  onboarded boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.goals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES public.profiles(user_id) ON DELETE CASCADE,
  label text NOT NULL,
  category text NOT NULL DEFAULT 'general',
  priority int NOT NULL DEFAULT 2,
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.player_attributes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES public.profiles(user_id) ON DELETE CASCADE UNIQUE,
  strength int NOT NULL DEFAULT 10,
  intellect int NOT NULL DEFAULT 10,
  discipline int NOT NULL DEFAULT 10,
  vitality int NOT NULL DEFAULT 10,
  social int NOT NULL DEFAULT 10,
  creativity int NOT NULL DEFAULT 10,
  streak_days int NOT NULL DEFAULT 0,
  last_activity_date date,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.skills (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES public.profiles(user_id) ON DELETE CASCADE,
  name text NOT NULL,
  domain text NOT NULL,
  description text,
  mastery int NOT NULL DEFAULT 0 CHECK (mastery BETWEEN 0 AND 100),
  confidence text NOT NULL DEFAULT 'baja' CHECK (confidence IN ('baja','media','alta')),
  last_practice_date date,
  next_action text,
  position_x double precision NOT NULL DEFAULT 0,
  position_y double precision NOT NULL DEFAULT 0,
  is_custom boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, name)
);

CREATE TABLE public.skill_prerequisites (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES public.profiles(user_id) ON DELETE CASCADE,
  skill_id uuid NOT NULL REFERENCES public.skills(id) ON DELETE CASCADE,
  prerequisite_id uuid NOT NULL REFERENCES public.skills(id) ON DELETE CASCADE,
  UNIQUE (skill_id, prerequisite_id)
);

CREATE TABLE public.skill_assessments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES public.profiles(user_id) ON DELETE CASCADE,
  skill_id uuid NOT NULL REFERENCES public.skills(id) ON DELETE CASCADE,
  mastery int NOT NULL CHECK (mastery BETWEEN 0 AND 100),
  confidence text NOT NULL DEFAULT 'baja' CHECK (confidence IN ('baja','media','alta')),
  evidence text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.quests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES public.profiles(user_id) ON DELETE CASCADE,
  name text NOT NULL,
  description text,
  quest_type text NOT NULL CHECK (quest_type IN ('daily','weekly','main','side','exploration','boss','recovery','legendary')),
  difficulty text NOT NULL DEFAULT 'D' CHECK (difficulty IN ('E','D','C','B','A','S')),
  category text NOT NULL DEFAULT 'general',
  xp_reward int NOT NULL DEFAULT 50 CHECK (xp_reward >= 0),
  duration_minutes int NOT NULL DEFAULT 30,
  objectives jsonb NOT NULL DEFAULT '[]'::jsonb,
  evidence_required text,
  is_system boolean NOT NULL DEFAULT false,
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.quest_completions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES public.profiles(user_id) ON DELETE CASCADE,
  quest_id uuid NOT NULL REFERENCES public.quests(id) ON DELETE CASCADE,
  xp_granted int NOT NULL DEFAULT 0,
  evidence text,
  period_key text NOT NULL,
  completed_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (quest_id, user_id, period_key)
);

CREATE TABLE public.xp_transactions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES public.profiles(user_id) ON DELETE CASCADE,
  amount int NOT NULL,
  source text NOT NULL,
  description text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.exercises (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES public.profiles(user_id) ON DELETE CASCADE,
  name text NOT NULL,
  muscle_group text NOT NULL,
  equipment text,
  is_global boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, name)
);

CREATE TABLE public.workouts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES public.profiles(user_id) ON DELETE CASCADE,
  name text NOT NULL,
  workout_date date NOT NULL DEFAULT CURRENT_DATE,
  duration_minutes int,
  total_volume numeric NOT NULL DEFAULT 0,
  notes text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.workout_sets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES public.profiles(user_id) ON DELETE CASCADE,
  workout_id uuid NOT NULL REFERENCES public.workouts(id) ON DELETE CASCADE,
  exercise_id uuid NOT NULL REFERENCES public.exercises(id),
  set_index int NOT NULL,
  weight numeric NOT NULL DEFAULT 0,
  reps int NOT NULL DEFAULT 0,
  tempo text,
  rest_seconds int,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.journal_entries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES public.profiles(user_id) ON DELETE CASCADE,
  entry_date date NOT NULL DEFAULT CURRENT_DATE,
  content text NOT NULL,
  mood text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.discoveries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES public.profiles(user_id) ON DELETE CASCADE,
  name text NOT NULL,
  description text,
  rarity text NOT NULL DEFAULT 'comun' CHECK (rarity IN ('comun','raro','epico','legentario')),
  discovered_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.achievements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES public.profiles(user_id) ON DELETE CASCADE,
  code text NOT NULL,
  name text NOT NULL,
  description text,
  title text,
  rarity text NOT NULL DEFAULT 'comun' CHECK (rarity IN ('comun','raro','epico','legentario')),
  is_global boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (code)
);

CREATE TABLE public.player_achievements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES public.profiles(user_id) ON DELETE CASCADE,
  achievement_id uuid NOT NULL REFERENCES public.achievements(id) ON DELETE CASCADE,
  unlocked_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, achievement_id)
);

CREATE TABLE public.ai_recommendations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES public.profiles(user_id) ON DELETE CASCADE,
  rec_type text NOT NULL CHECK (rec_type IN ('mission','skill','warning','report','discovery')),
  payload jsonb NOT NULL,
  reason text,
  status text NOT NULL DEFAULT 'nuevo' CHECK (status IN ('nuevo','aceptado','descartado')),
  created_at timestamptz NOT NULL DEFAULT now()
);

-- ============ INDICES ============

CREATE INDEX IF NOT EXISTS idx_goals_user ON public.goals(user_id);
CREATE INDEX IF NOT EXISTS idx_skills_user ON public.skills(user_id);
CREATE INDEX IF NOT EXISTS idx_prereq_skill ON public.skill_prerequisites(skill_id);
CREATE INDEX IF NOT EXISTS idx_assess_skill ON public.skill_assessments(skill_id);
CREATE INDEX IF NOT EXISTS idx_quests_user_type ON public.quests(user_id, quest_type);
CREATE INDEX IF NOT EXISTS idx_completions_user ON public.quest_completions(user_id, completed_at);
CREATE INDEX IF NOT EXISTS idx_xp_user ON public.xp_transactions(user_id, created_at);
CREATE INDEX IF NOT EXISTS idx_sets_workout ON public.workout_sets(workout_id);
CREATE INDEX IF NOT EXISTS idx_workouts_user_date ON public.workouts(user_id, workout_date);

CREATE INDEX idx_prereq_user ON public.skill_prerequisites(user_id);
CREATE INDEX idx_prereq_parent ON public.skill_prerequisites(prerequisite_id);
CREATE INDEX idx_assess_user ON public.skill_assessments(user_id);
CREATE INDEX idx_sets_user ON public.workout_sets(user_id, created_at);
CREATE INDEX idx_sets_exercise ON public.workout_sets(exercise_id);
CREATE INDEX idx_journal_user ON public.journal_entries(user_id, entry_date);
CREATE INDEX idx_discoveries_user ON public.discoveries(user_id, discovered_at);
CREATE INDEX idx_achievements_user ON public.achievements(user_id);
CREATE INDEX idx_player_ach_achievement ON public.player_achievements(achievement_id);
CREATE INDEX idx_ai_rec_user ON public.ai_recommendations(user_id, created_at);

-- ============ RLS ============

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.goals ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.player_attributes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.skills ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.skill_prerequisites ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.skill_assessments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.quests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.quest_completions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.xp_transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.exercises ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.workouts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.workout_sets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.journal_entries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.discoveries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.achievements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.player_achievements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ai_recommendations ENABLE ROW LEVEL SECURITY;

-- ============ POLICIES: owner-scoped (authenticated) ============

CREATE POLICY "profiles_select_own" ON public.profiles FOR SELECT TO authenticated USING ((select auth.uid()) = user_id);
CREATE POLICY "profiles_insert_own" ON public.profiles FOR INSERT TO authenticated WITH CHECK ((select auth.uid()) = user_id);
CREATE POLICY "profiles_update_own" ON public.profiles FOR UPDATE TO authenticated USING ((select auth.uid()) = user_id) WITH CHECK ((select auth.uid()) = user_id);

CREATE POLICY "goals_select_own" ON public.goals FOR SELECT TO authenticated USING ((select auth.uid()) = user_id);
CREATE POLICY "goals_insert_own" ON public.goals FOR INSERT TO authenticated WITH CHECK ((select auth.uid()) = user_id);
CREATE POLICY "goals_update_own" ON public.goals FOR UPDATE TO authenticated USING ((select auth.uid()) = user_id) WITH CHECK ((select auth.uid()) = user_id);
CREATE POLICY "goals_delete_own" ON public.goals FOR DELETE TO authenticated USING ((select auth.uid()) = user_id);

-- player_attributes: cliente solo lee y edita atributos base; nivel/XP NO se aceptan del cliente
CREATE POLICY "attributes_select_own" ON public.player_attributes FOR SELECT TO authenticated USING ((select auth.uid()) = user_id);
CREATE POLICY "attributes_update_own" ON public.player_attributes FOR UPDATE TO authenticated USING ((select auth.uid()) = user_id) WITH CHECK ((select auth.uid()) = user_id);
CREATE POLICY "attributes_insert_own" ON public.player_attributes FOR INSERT TO authenticated WITH CHECK ((select auth.uid()) = user_id);

CREATE POLICY "skills_select_own" ON public.skills FOR SELECT TO authenticated USING ((select auth.uid()) = user_id);
CREATE POLICY "skills_insert_own" ON public.skills FOR INSERT TO authenticated WITH CHECK ((select auth.uid()) = user_id);
CREATE POLICY "skills_update_own" ON public.skills FOR UPDATE TO authenticated USING ((select auth.uid()) = user_id) WITH CHECK ((select auth.uid()) = user_id);
CREATE POLICY "skills_delete_own" ON public.skills FOR DELETE TO authenticated USING ((select auth.uid()) = user_id);

CREATE POLICY "prereq_select_own" ON public.skill_prerequisites FOR SELECT TO authenticated USING ((select auth.uid()) = user_id);
CREATE POLICY "prereq_insert_own" ON public.skill_prerequisites FOR INSERT TO authenticated WITH CHECK ((select auth.uid()) = user_id AND EXISTS (SELECT 1 FROM public.skills k WHERE k.id = skill_id AND k.user_id = (select auth.uid())) AND EXISTS (SELECT 1 FROM public.skills k WHERE k.id = prerequisite_id AND k.user_id = (select auth.uid())));
CREATE POLICY "prereq_delete_own" ON public.skill_prerequisites FOR DELETE TO authenticated USING ((select auth.uid()) = user_id);

CREATE POLICY "assess_select_own" ON public.skill_assessments FOR SELECT TO authenticated USING ((select auth.uid()) = user_id);
CREATE POLICY "assess_insert_own" ON public.skill_assessments FOR INSERT TO authenticated WITH CHECK ((select auth.uid()) = user_id AND EXISTS (SELECT 1 FROM public.skills k WHERE k.id = skill_id AND k.user_id = (select auth.uid())));

CREATE POLICY "quests_select_own" ON public.quests FOR SELECT TO authenticated USING ((select auth.uid()) = user_id);
CREATE POLICY "quests_insert_own" ON public.quests FOR INSERT TO authenticated WITH CHECK ((select auth.uid()) = user_id);
CREATE POLICY "quests_update_own" ON public.quests FOR UPDATE TO authenticated USING ((select auth.uid()) = user_id) WITH CHECK ((select auth.uid()) = user_id);
CREATE POLICY "quests_delete_own" ON public.quests FOR DELETE TO authenticated USING ((select auth.uid()) = user_id);

CREATE POLICY "completions_select_own" ON public.quest_completions FOR SELECT TO authenticated USING ((select auth.uid()) = user_id);

CREATE POLICY "xp_select_own" ON public.xp_transactions FOR SELECT TO authenticated USING ((select auth.uid()) = user_id);

CREATE POLICY "workouts_select_own" ON public.workouts FOR SELECT TO authenticated USING ((select auth.uid()) = user_id);
CREATE POLICY "workouts_insert_own" ON public.workouts FOR INSERT TO authenticated WITH CHECK ((select auth.uid()) = user_id);
CREATE POLICY "workouts_update_own" ON public.workouts FOR UPDATE TO authenticated USING ((select auth.uid()) = user_id) WITH CHECK ((select auth.uid()) = user_id);
CREATE POLICY "workouts_delete_own" ON public.workouts FOR DELETE TO authenticated USING ((select auth.uid()) = user_id);

CREATE POLICY "sets_select_own" ON public.workout_sets FOR SELECT TO authenticated USING ((select auth.uid()) = user_id);
CREATE POLICY "sets_insert_own" ON public.workout_sets FOR INSERT TO authenticated WITH CHECK ((select auth.uid()) = user_id AND EXISTS (SELECT 1 FROM public.workouts w WHERE w.id = workout_id AND w.user_id = (select auth.uid())));
CREATE POLICY "sets_delete_own" ON public.workout_sets FOR DELETE TO authenticated USING ((select auth.uid()) = user_id);

CREATE POLICY "journal_select_own" ON public.journal_entries FOR SELECT TO authenticated USING ((select auth.uid()) = user_id);
CREATE POLICY "journal_insert_own" ON public.journal_entries FOR INSERT TO authenticated WITH CHECK ((select auth.uid()) = user_id);
CREATE POLICY "journal_delete_own" ON public.journal_entries FOR DELETE TO authenticated USING ((select auth.uid()) = user_id);

CREATE POLICY "discoveries_select_own" ON public.discoveries FOR SELECT TO authenticated USING ((select auth.uid()) = user_id);
CREATE POLICY "discoveries_insert_own" ON public.discoveries FOR INSERT TO authenticated WITH CHECK ((select auth.uid()) = user_id);

CREATE POLICY "player_ach_select_own" ON public.player_achievements FOR SELECT TO authenticated USING ((select auth.uid()) = user_id);

CREATE POLICY "ai_rec_select_own" ON public.ai_recommendations FOR SELECT TO authenticated USING ((select auth.uid()) = user_id);
CREATE POLICY "ai_rec_update_own" ON public.ai_recommendations FOR UPDATE TO authenticated USING ((select auth.uid()) = user_id) WITH CHECK ((select auth.uid()) = user_id);

-- ============ POLICIES: catalogos globales (legibles por todos, editables solo dueño) ============

CREATE POLICY "exercises_select" ON public.exercises FOR SELECT TO authenticated USING (user_id IS NULL OR (select auth.uid()) = user_id);
CREATE POLICY "exercises_insert_own" ON public.exercises FOR INSERT TO authenticated WITH CHECK ((select auth.uid()) = user_id);
CREATE POLICY "exercises_update_own" ON public.exercises FOR UPDATE TO authenticated USING ((select auth.uid()) = user_id) WITH CHECK ((select auth.uid()) = user_id);
CREATE POLICY "exercises_delete_own" ON public.exercises FOR DELETE TO authenticated USING ((select auth.uid()) = user_id);

CREATE POLICY "achievements_select" ON public.achievements FOR SELECT TO authenticated USING (user_id IS NULL OR (select auth.uid()) = user_id);
CREATE POLICY "achievements_insert_own" ON public.achievements FOR INSERT TO authenticated WITH CHECK ((select auth.uid()) = user_id);

-- ============ GRANTS ============

GRANT SELECT, INSERT, UPDATE ON public.profiles TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.goals TO authenticated;
GRANT SELECT, UPDATE, INSERT ON public.player_attributes TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.skills TO authenticated;
GRANT SELECT, INSERT, DELETE ON public.skill_prerequisites TO authenticated;
GRANT SELECT, INSERT ON public.skill_assessments TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.quests TO authenticated;
GRANT SELECT ON public.quest_completions TO authenticated;
GRANT SELECT ON public.xp_transactions TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.exercises TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.workouts TO authenticated;
GRANT SELECT, INSERT, DELETE ON public.workout_sets TO authenticated;
GRANT SELECT, INSERT, DELETE ON public.journal_entries TO authenticated;
GRANT SELECT, INSERT ON public.discoveries TO authenticated;
GRANT SELECT, INSERT ON public.achievements TO authenticated;
GRANT SELECT ON public.player_achievements TO authenticated;
GRANT SELECT, UPDATE ON public.ai_recommendations TO authenticated;

GRANT ALL ON ALL TABLES IN SCHEMA public TO service_role;

-- ============ FUNCIONES RPC (SECURITY DEFINER) ============

CREATE OR REPLACE FUNCTION public.player_total_xp(p_user_id uuid)
RETURNS int
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = ''
AS $$
  SELECT COALESCE(SUM(amount), 0)::int FROM public.xp_transactions WHERE user_id = p_user_id;
$$;

CREATE OR REPLACE FUNCTION public.complete_quest(p_quest_id uuid, p_evidence text DEFAULT NULL)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_user uuid := auth.uid();
  v_quest public.quests;
  v_xp int;
  v_period text;
  v_already int;
BEGIN
  IF v_user IS NULL THEN
    RAISE EXCEPTION 'No autenticado';
  END IF;

  SELECT * INTO v_quest FROM public.quests WHERE id = p_quest_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Mision no encontrada';
  END IF;
  IF v_quest.user_id <> v_user THEN
    RAISE EXCEPTION 'No autorizado';
  END IF;
  IF NOT v_quest.active THEN
    RAISE EXCEPTION 'Mision inactiva';
  END IF;

  IF v_quest.quest_type = 'daily' THEN
    v_period := to_char(now(), 'YYYY-MM-DD');
  ELSIF v_quest.quest_type = 'weekly' THEN
    v_period := to_char(now(), 'IYYY-"W"IW');
  ELSE
    v_period := 'once';
  END IF;

  SELECT count(*) INTO v_already FROM public.quest_completions
    WHERE quest_id = p_quest_id AND user_id = v_user AND period_key = v_period;
  IF v_already > 0 THEN
    RAISE EXCEPTION 'Mision ya completada en este periodo';
  END IF;

  v_xp := v_quest.xp_reward;

  INSERT INTO public.quest_completions (user_id, quest_id, xp_granted, evidence, period_key)
    VALUES (v_user, p_quest_id, v_xp, p_evidence, v_period);

  INSERT INTO public.xp_transactions (user_id, amount, source, description)
    VALUES (v_user, v_xp, 'mision', v_quest.name);

  UPDATE public.player_attributes
    SET streak_days = CASE
          WHEN last_activity_date = CURRENT_DATE THEN GREATEST(streak_days, 1)
          WHEN last_activity_date = CURRENT_DATE - 1 THEN streak_days + 1
          ELSE 1 END,
        last_activity_date = CURRENT_DATE,
        updated_at = now()
    WHERE user_id = v_user;

  RETURN jsonb_build_object('xp_granted', v_xp, 'quest_name', v_quest.name);
END;
$$;

CREATE OR REPLACE FUNCTION public.log_skill_assessment(
  p_skill_id uuid,
  p_mastery int,
  p_confidence text,
  p_evidence text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_user uuid := auth.uid();
  v_old int;
BEGIN
  IF v_user IS NULL THEN
    RAISE EXCEPTION 'No autenticado';
  END IF;
  IF p_mastery < 0 OR p_mastery > 100 THEN
    RAISE EXCEPTION 'Maestria fuera de rango';
  END IF;

  SELECT mastery INTO v_old FROM public.skills WHERE id = p_skill_id AND user_id = v_user;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Habilidad no encontrada';
  END IF;

  UPDATE public.skills
    SET mastery = p_mastery,
        confidence = p_confidence,
        last_practice_date = CURRENT_DATE,
        updated_at = now()
    WHERE id = p_skill_id AND user_id = v_user;

  INSERT INTO public.skill_assessments (user_id, skill_id, mastery, confidence, evidence)
    VALUES (v_user, p_skill_id, p_mastery, p_confidence, p_evidence);

  RETURN jsonb_build_object('mastery', p_mastery, 'previous', v_old);
END;
$$;

CREATE OR REPLACE FUNCTION public.claim_achievement(p_code text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_user uuid := auth.uid();
  v_ach public.achievements;
  v_already int;
BEGIN
  IF v_user IS NULL THEN
    RAISE EXCEPTION 'No autenticado';
  END IF;
  SELECT * INTO v_ach FROM public.achievements WHERE code = p_code;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Logro no encontrado';
  END IF;
  SELECT count(*) INTO v_already FROM public.player_achievements
    WHERE user_id = v_user AND achievement_id = v_ach.id;
  IF v_already > 0 THEN
    RETURN jsonb_build_object('unlocked', false);
  END IF;
  INSERT INTO public.player_achievements (user_id, achievement_id) VALUES (v_user, v_ach.id);
  RETURN jsonb_build_object('unlocked', true, 'name', v_ach.name);
END;
$$;

CREATE OR REPLACE FUNCTION public.award_xp(p_amount int, p_source text, p_description text DEFAULT NULL)
RETURNS int
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_user uuid := auth.uid();
BEGIN
  IF v_user IS NULL THEN
    RAISE EXCEPTION 'No autenticado';
  END IF;
  IF p_amount IS NULL OR p_amount <= 0 OR p_amount > 500 THEN
    RAISE EXCEPTION 'Cantidad de XP no valida';
  END IF;
  INSERT INTO public.xp_transactions (user_id, amount, source, description)
    VALUES (v_user, p_amount, p_source, p_description);
  UPDATE public.player_attributes
    SET streak_days = CASE
          WHEN last_activity_date = CURRENT_DATE THEN GREATEST(streak_days, 1)
          WHEN last_activity_date = CURRENT_DATE - 1 THEN streak_days + 1
          ELSE 1 END,
        last_activity_date = CURRENT_DATE, updated_at = now()
    WHERE user_id = v_user;
  RETURN p_amount;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.complete_quest(uuid, text) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.log_skill_assessment(uuid, int, text, text) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.claim_achievement(text) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.award_xp(int, text, text) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.player_total_xp(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.complete_quest(uuid, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.log_skill_assessment(uuid, int, text, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.claim_achievement(text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.award_xp(int, text, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.player_total_xp(uuid) TO authenticated;

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_user uuid := NEW.id;
BEGIN
  INSERT INTO public.profiles (user_id) VALUES (v_user) ON CONFLICT DO NOTHING;
  INSERT INTO public.player_attributes (user_id) VALUES (v_user) ON CONFLICT DO NOTHING;

  INSERT INTO public.goals (user_id, label, category, priority) VALUES
    (v_user, 'Obtener mi primer trabajo profesional como desarrollador Python/backend', 'carrera', 1),
    (v_user, 'Desarrollar habilidades practicas de AWS e ingenieria cloud', 'carrera', 1),
    (v_user, 'Mejorar mi ingles a B2 y mas alla', 'idioma', 1),
    (v_user, 'Construir un fisico fuerte, sano y atletico', 'fisico', 2),
    (v_user, 'Mejorar en entrevistas tecnicas y resolucion de problemas', 'carrera', 2),
    (v_user, 'Leer libros utiles y desarrollar inteligencia social', 'conocimiento', 3),
    (v_user, 'Aprender piano', 'creatividad', 3),
    (v_user, 'Explorar nuevos intereses y habilidades por descubrir', 'exploracion', 4);

  INSERT INTO public.skills (user_id, name, domain, description, mastery, confidence, next_action, position_x, position_y) VALUES
    (v_user, 'Python', 'Carrera e Inteligencia', 'Lenguaje principal para backend profesional', 35, 'media', 'Completar un proyecto API con FastAPI y subirlo a GitHub', -260, 0),
    (v_user, 'FastAPI', 'Carrera e Inteligencia', 'Framework backend Python de alto rendimiento', 15, 'baja', 'Construir un CRUD con autenticacion', -120, -120),
    (v_user, 'SQL', 'Carrera e Inteligencia', 'Consultas, joins y modelado de datos', 30, 'media', 'Practicar 10 consultas con JOIN y GROUP BY', -120, 120),
    (v_user, 'PostgreSQL', 'Carrera e Inteligencia', 'Base de datos relacional avanzada', 10, 'baja', 'Disenar un esquema con relaciones e indices', 20, -180),
    (v_user, 'Testing', 'Carrera e Inteligencia', 'Pruebas unitarias y de integracion', 5, 'baja', 'Anadir pytest a un proyecto existente', 20, 180),
    (v_user, 'AWS', 'Carrera e Inteligencia', 'Servicios cloud: EC2, S3, Lambda, RDS', 5, 'baja', 'Desplegar una API en EC2 o Lambda', 160, -120),
    (v_user, 'Networking', 'Carrera e Inteligencia', 'Fundamentos de redes, DNS, HTTP, seguridad', 10, 'baja', 'Repasar como funciona DNS y TLS de punta a punta', 160, 120),
    (v_user, 'CI/CD', 'Carrera e Inteligencia', 'Integracion y despliegue continuo', 5, 'baja', 'Configurar un pipeline basico con GitHub Actions', 300, 0),
    (v_user, 'Ingles', 'Conocimiento y Aprendizaje', 'Objetivo B2 y mas alla', 40, 'media', 'Sesion de speaking 20 min + 10 flashcards', -260, 300),
    (v_user, 'Comunicacion', 'Inteligencia Social', 'Expresar ideas con claridad y seguridad', 25, 'media', 'Grabar 1 video explicando un tema tecnico', -120, 300),
    (v_user, 'Hipertrofia', 'Evolucion Fisica', 'Entrenamiento de fuerza y musculacion', 20, 'media', 'Registrar 3 sesiones de gimnasio esta semana', -260, -300),
    (v_user, 'Piano', 'Creatividad y Artes', 'Practica diaria de teoria y tecnica', 10, 'baja', 'Practicar escalas 15 min', -120, -300),
    (v_user, 'Lectura', 'Conocimiento y Aprendizaje', 'Libros utiles y notas aplicables', 30, 'media', 'Leer 20 paginas y escribir 3 ideas', 20, 300),
    (v_user, 'Resolucion de problemas', 'Pensamiento Estrategico', 'Algoritmos y entrevistas tecnicas', 20, 'media', 'Resolver 2 problemas de nivel medio', 20, -300),
    (v_user, 'Disciplina', 'Dominio de la Vida', 'Constancia y gestion de energia', 30, 'media', 'Mantener la racha diaria 7 dias', 300, 300);

  INSERT INTO public.skill_prerequisites (user_id, skill_id, prerequisite_id)
  SELECT v_user, child.id, parent.id
  FROM (VALUES
    ('FastAPI','Python'), ('SQL','Python'), ('PostgreSQL','SQL'), ('Testing','Python'),
    ('AWS','Networking'), ('CI/CD','AWS'), ('CI/CD','Testing'),
    ('Comunicacion','Ingles'), ('Resolucion de problemas','Python')
  ) AS p(child_name, parent_name)
  JOIN public.skills child ON child.user_id = v_user AND child.name = p.child_name
  JOIN public.skills parent ON parent.user_id = v_user AND parent.name = p.parent_name;

  -- Diarias
  INSERT INTO public.quests (user_id, name, description, quest_type, difficulty, category, xp_reward, duration_minutes, objectives, evidence_required, is_system) VALUES
    (v_user, 'Protocolo de despertar', 'Comienza el dia revisando tus misiones y prioridades.', 'daily', 'E', 'sistema', 30, 10, '[{"label":"Revisar misiones del dia"}]'::jsonb, NULL, true),
    (v_user, 'Entrenamiento de fuerza', 'Sesion de gimnasio registrada con series y peso.', 'daily', 'C', 'fisico', 80, 60, '[{"label":"Completar una sesion de entrenamiento"},{"label":"Registrar al menos 3 series"}]'::jsonb, 'Resumen de la sesion', true),
    (v_user, 'Inmersion tecnica', '60 minutos de codigo enfocado en tu meta backend.', 'daily', 'D', 'carrera', 70, 60, '[{"label":"60 min de practica Python/backend"}]'::jsonb, 'Nota de lo construido', true),
    (v_user, 'Practica de ingles', 'Speaking, escucha o vocabulario activo.', 'daily', 'D', 'idioma', 60, 30, '[{"label":"25 min de ingles activo"}]'::jsonb, NULL, true),
    (v_user, 'Lectura profunda', '20 paginas de un libro util con 3 ideas anotadas.', 'daily', 'E', 'conocimiento', 40, 25, '[{"label":"20 paginas leidas"},{"label":"3 ideas anotadas"}]'::jsonb, NULL, true),
    (v_user, 'Practica de piano', 'Sesion de teoria y tecnica al piano.', 'daily', 'E', 'creatividad', 40, 20, '[{"label":"15 min de practica"}]'::jsonb, NULL, true);

  -- Semanales
  INSERT INTO public.quests (user_id, name, description, quest_type, difficulty, category, xp_reward, duration_minutes, objectives, evidence_required, is_system) VALUES
    (v_user, 'Proyecto backend: hito semanal', 'Avanza tu proyecto principal una pieza concreta.', 'weekly', 'C', 'carrera', 250, 180, '[{"label":"Definir un hito"},{"label":"Entregar codigo funcionando"}]'::jsonb, 'Enlace o descripcion del avance', true),
    (v_user, 'Simulacro de entrevista', 'Una entrevista tecnica practica cronometrada.', 'weekly', 'B', 'carrera', 220, 90, '[{"label":"Resolver 3 problemas con tiempo limite"},{"label":"Grabar o anotar puntos de mejora"}]'::jsonb, 'Problemas resueltos', true),
    (v_user, 'Tres entrenamientos completos', 'Minimo de sesiones semanales de fuerza.', 'weekly', 'C', 'fisico', 200, 180, '[{"label":"Registrar 3 sesiones en la semana"}]'::jsonb, NULL, true);

  -- Principales
  INSERT INTO public.quests (user_id, name, description, quest_type, difficulty, category, xp_reward, duration_minutes, objectives, evidence_required, is_system) VALUES
    (v_user, 'MAIN: Portafolio profesional', 'Construir un portafolio con 2 proyectos backend desplegados.', 'main', 'A', 'carrera', 800, 1200, '[{"label":"Proyecto 1 desplegado y documentado"},{"label":"Proyecto 2 desplegado y documentado"},{"label":"CV y LinkedIn actualizados"}]'::jsonb, 'Enlaces a los proyectos', true),
    (v_user, 'MAIN: Ingles B2 certificado', 'Preparacion y superacion de una certificacion B2.', 'main', 'A', 'idioma', 900, 2400, '[{"label":"Evaluar nivel actual"},{"label":"Plan de estudio semanal"},{"label":"Rendir examen de certificacion"}]'::jsonb, 'Resultado de la certificacion', true);

  -- Secundarias
  INSERT INTO public.quests (user_id, name, description, quest_type, difficulty, category, xp_reward, duration_minutes, objectives, evidence_required, is_system) VALUES
    (v_user, 'Aprende un piano al 5%', 'Dominar una pieza sencilla completa.', 'side', 'D', 'creatividad', 180, 300, '[{"label":"Elegir una pieza inicial"},{"label":"Tocarla completa sin parar"}]'::jsonb, 'Video o nota de la sesion', true),
    (v_user, 'Un libro, tres ideas', 'Terminar un libro aplicable y destilar sus ideas.', 'side', 'C', 'conocimiento', 200, 400, '[{"label":"Terminar el libro"},{"label":"Escribir resumen accionable"}]'::jsonb, 'Resumen escrito', true);

  -- Exploracion
  INSERT INTO public.quests (user_id, name, description, quest_type, difficulty, category, xp_reward, duration_minutes, objectives, evidence_required, is_system) VALUES
    (v_user, '??? Zona desconocida', 'Una puerta al territorio inexplorado. El Sistema revelara la mision al aceptarla.', 'exploration', 'D', 'exploracion', 120, 45, '[{"label":"Aceptar la mision para revelar su contenido"}]'::jsonb, NULL, true);

  -- Jefe
  INSERT INTO public.quests (user_id, name, description, quest_type, difficulty, category, xp_reward, duration_minutes, objectives, evidence_required, is_system) VALUES
    (v_user, 'JEFE: La semana perfecta', 'Derrota al jefe de la constancia: 7 dias cumpliendo al menos una mision diaria.', 'boss', 'B', 'disciplina', 600, 0, '[{"label":"7 dias consecutivos con al menos 1 mision diaria"}]'::jsonb, 'Historial de racha', true),
    (v_user, 'JEFE: El maraton de codigo', '4 horas de programacion profunda en un solo dia.', 'boss', 'B', 'carrera', 550, 240, '[{"label":"4 horas de codigo enfocado en un dia"}]'::jsonb, 'Registro de sesion', true);

  -- Recuperacion
  INSERT INTO public.quests (user_id, name, description, quest_type, difficulty, category, xp_reward, duration_minutes, objectives, evidence_required, is_system) VALUES
    (v_user, 'Reinicio suave', 'Volviste tras una pausa. Sin castigos: retoma el ritmo con una accion minima.', 'recovery', 'E', 'sistema', 25, 10, '[{"label":"Elige UNA accion pequeña y hazla ahora"}]'::jsonb, NULL, true);

  -- Legendaria
  INSERT INTO public.quests (user_id, name, description, quest_type, difficulty, category, xp_reward, duration_minutes, objectives, evidence_required, is_system) VALUES
    (v_user, 'LEGendaria: El ascenso', 'Logra tu primer trabajo profesional como desarrollador backend. La mision que lo justifica todo.', 'legendary', 'S', 'carrera', 5000, 0, '[{"label":"Obtener y aceptar una oferta laboral backend"}]'::jsonb, 'Contrato firmado', true);

  INSERT INTO public.discoveries (user_id, name, description, rarity) VALUES
    (v_user, 'El despertar', 'Has aceptado el contrato con el Sistema. Tu evolucion comienza ahora.', 'legentario');

  RETURN NEW;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM PUBLIC, anon, authenticated;



-- Local days, adaptive intensity and derived attributes
ALTER TABLE public.profiles
  ADD COLUMN timezone text NOT NULL DEFAULT 'UTC',
  ADD COLUMN intensity_mode text NOT NULL DEFAULT 'auto'
    CHECK (intensity_mode IN ('auto','suave','normal','intenso')),
  ADD COLUMN memory_summary jsonb,
  ADD COLUMN memory_updated_at timestamptz;

ALTER TABLE public.goals ADD COLUMN achieved_at timestamptz;

ALTER TABLE public.player_attributes
  ADD COLUMN attribute_xp jsonb NOT NULL DEFAULT '{}'::jsonb;

ALTER TABLE public.achievements
  ADD COLUMN metric text,
  ADD COLUMN threshold int CHECK (threshold > 0);

ALTER TABLE public.quests
  ADD COLUMN source text NOT NULL DEFAULT 'player' CHECK (source IN ('system','player','ai')),
  ADD COLUMN requirement jsonb,
  ADD COLUMN progress jsonb NOT NULL DEFAULT '{}'::jsonb,
  ADD COLUMN accepted_at timestamptz,
  ADD COLUMN rationale text,
  ADD COLUMN skill_id uuid REFERENCES public.skills(id) ON DELETE SET NULL;
CREATE INDEX idx_quests_skill ON public.quests(skill_id);

ALTER TABLE public.ai_recommendations ADD COLUMN snoozed_until timestamptz;
ALTER TABLE public.ai_recommendations DROP CONSTRAINT ai_recommendations_status_check;
ALTER TABLE public.ai_recommendations ADD CONSTRAINT ai_recommendations_status_check
  CHECK (status IN ('nuevo','aceptado','descartado','pospuesto'));

-- Learning sessions, long-term memory and the conversation with the System
CREATE TABLE public.learning_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES public.profiles(user_id) ON DELETE CASCADE,
  skill_id uuid REFERENCES public.skills(id) ON DELETE SET NULL,
  title text NOT NULL,
  kind text NOT NULL CHECK (kind IN ('libro','curso','proyecto','idioma','practica','otro')),
  minutes int NOT NULL CHECK (minutes BETWEEN 1 AND 720),
  pages int CHECK (pages BETWEEN 0 AND 5000),
  takeaway text,
  session_date date NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX idx_learning_user_date ON public.learning_sessions(user_id, session_date DESC);
CREATE INDEX idx_learning_skill ON public.learning_sessions(skill_id);
GRANT SELECT, DELETE ON public.learning_sessions TO authenticated;
GRANT ALL ON public.learning_sessions TO service_role;
ALTER TABLE public.learning_sessions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "learning_select_own" ON public.learning_sessions FOR SELECT TO authenticated USING ((select auth.uid()) = user_id);
CREATE POLICY "learning_delete_own" ON public.learning_sessions FOR DELETE TO authenticated USING ((select auth.uid()) = user_id);

CREATE TABLE public.player_memories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES public.profiles(user_id) ON DELETE CASCADE,
  kind text NOT NULL DEFAULT 'contexto' CHECK (kind IN ('contexto','preferencia','limite','objetivo')),
  content text NOT NULL CHECK (char_length(content) BETWEEN 1 AND 500),
  source text NOT NULL DEFAULT 'jugador' CHECK (source IN ('jugador','ia')),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX idx_memories_user ON public.player_memories(user_id, created_at DESC);
GRANT SELECT, INSERT, DELETE ON public.player_memories TO authenticated;
GRANT ALL ON public.player_memories TO service_role;
ALTER TABLE public.player_memories ENABLE ROW LEVEL SECURITY;
CREATE POLICY "memories_select_own" ON public.player_memories FOR SELECT TO authenticated USING ((select auth.uid()) = user_id);
CREATE POLICY "memories_insert_own" ON public.player_memories FOR INSERT TO authenticated WITH CHECK ((select auth.uid()) = user_id);
CREATE POLICY "memories_delete_own" ON public.player_memories FOR DELETE TO authenticated USING ((select auth.uid()) = user_id);

CREATE TABLE public.chat_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES public.profiles(user_id) ON DELETE CASCADE,
  role text NOT NULL CHECK (role IN ('user','assistant')),
  parts jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp()
);
CREATE INDEX idx_chat_user ON public.chat_messages(user_id, created_at DESC);
GRANT SELECT, INSERT, DELETE ON public.chat_messages TO authenticated;
GRANT ALL ON public.chat_messages TO service_role;
ALTER TABLE public.chat_messages ENABLE ROW LEVEL SECURITY;
CREATE POLICY "chat_select_own" ON public.chat_messages FOR SELECT TO authenticated USING ((select auth.uid()) = user_id);
CREATE POLICY "chat_insert_own" ON public.chat_messages FOR INSERT TO authenticated WITH CHECK ((select auth.uid()) = user_id);
CREATE POLICY "chat_delete_own" ON public.chat_messages FOR DELETE TO authenticated USING ((select auth.uid()) = user_id);

-- ============ Internal helpers (not callable by players) ============

CREATE FUNCTION public.player_tz(p_user uuid) RETURNS text
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $$
DECLARE v_tz text;
BEGIN
  SELECT timezone INTO v_tz FROM public.profiles WHERE user_id = p_user;
  PERFORM now() AT TIME ZONE v_tz;
  RETURN COALESCE(v_tz, 'UTC');
EXCEPTION WHEN invalid_parameter_value THEN
  RETURN 'UTC';
END;
$$;

CREATE FUNCTION public.player_today(p_user uuid) RETURNS date
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT (now() AT TIME ZONE public.player_tz(p_user))::date;
$$;

CREATE FUNCTION public.quest_period(p_type text, p_today date) RETURNS text
LANGUAGE sql IMMUTABLE SET search_path = '' AS $$
  SELECT CASE p_type
    WHEN 'daily' THEN to_char(p_today, 'YYYY-MM-DD')
    WHEN 'weekly' THEN to_char(p_today, 'IYYY-"W"IW')
    ELSE 'once' END;
$$;

CREATE FUNCTION public.quest_reward(p_type text, p_difficulty text) RETURNS int
LANGUAGE sql IMMUTABLE SET search_path = '' AS $$
  SELECT round(
    CASE p_difficulty WHEN 'E' THEN 25 WHEN 'D' THEN 50 WHEN 'C' THEN 90 WHEN 'B' THEN 160 WHEN 'A' THEN 300 ELSE 600 END
    * CASE p_type WHEN 'weekly' THEN 2 WHEN 'main' THEN 3 WHEN 'side' THEN 1.5 WHEN 'exploration' THEN 1.5
        WHEN 'boss' THEN 3 WHEN 'legendary' THEN 5 ELSE 1 END)::int;
$$;

CREATE FUNCTION public.category_attribute(p_category text) RETURNS text
LANGUAGE sql IMMUTABLE SET search_path = '' AS $$
  SELECT CASE p_category
    WHEN 'fisico' THEN 'strength' WHEN 'Evolucion Fisica' THEN 'strength'
    WHEN 'salud' THEN 'vitality'
    WHEN 'carrera' THEN 'intellect' WHEN 'idioma' THEN 'intellect' WHEN 'conocimiento' THEN 'intellect'
    WHEN 'Carrera e Inteligencia' THEN 'intellect' WHEN 'Conocimiento y Aprendizaje' THEN 'intellect'
    WHEN 'Pensamiento Estrategico' THEN 'intellect'
    WHEN 'social' THEN 'social' WHEN 'Inteligencia Social' THEN 'social'
    WHEN 'creatividad' THEN 'creativity' WHEN 'exploracion' THEN 'creativity' WHEN 'Creatividad y Artes' THEN 'creativity'
    ELSE 'discipline' END;
$$;

CREATE FUNCTION public.xp_level(p_xp int) RETURNS int
LANGUAGE sql IMMUTABLE SET search_path = '' AS $$
  SELECT floor(sqrt(greatest(0, p_xp) / 100.0))::int + 1;
$$;

CREATE FUNCTION public.add_attribute(p_user uuid, p_attribute text, p_amount int) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE v_before int; v_gain int;
BEGIN
  SELECT COALESCE((attribute_xp ->> p_attribute)::int, 0) INTO v_before
    FROM public.player_attributes WHERE user_id = p_user FOR UPDATE;
  v_gain := floor(sqrt((v_before + p_amount) / 20.0))::int - floor(sqrt(v_before / 20.0))::int;
  UPDATE public.player_attributes SET
    attribute_xp = attribute_xp || jsonb_build_object(p_attribute, v_before + p_amount),
    strength = strength + CASE WHEN p_attribute = 'strength' THEN v_gain ELSE 0 END,
    intellect = intellect + CASE WHEN p_attribute = 'intellect' THEN v_gain ELSE 0 END,
    discipline = discipline + CASE WHEN p_attribute = 'discipline' THEN v_gain ELSE 0 END,
    vitality = vitality + CASE WHEN p_attribute = 'vitality' THEN v_gain ELSE 0 END,
    social = social + CASE WHEN p_attribute = 'social' THEN v_gain ELSE 0 END,
    creativity = creativity + CASE WHEN p_attribute = 'creativity' THEN v_gain ELSE 0 END,
    updated_at = now()
  WHERE user_id = p_user;
END;
$$;

-- The only path that records XP. It also keeps the streak and the attribute in step.
CREATE FUNCTION public.grant_xp(p_user uuid, p_amount int, p_source text, p_description text, p_attribute text) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE v_today date := public.player_today(p_user);
BEGIN
  IF p_amount > 0 THEN
    INSERT INTO public.xp_transactions (user_id, amount, source, description)
      VALUES (p_user, p_amount, p_source, p_description);
    PERFORM public.add_attribute(p_user, p_attribute, p_amount);
  END IF;
  UPDATE public.player_attributes
    SET streak_days = CASE
          WHEN last_activity_date >= v_today THEN GREATEST(streak_days, 1)
          WHEN last_activity_date = v_today - 1 THEN streak_days + 1
          ELSE 1 END,
        last_activity_date = v_today,
        updated_at = now()
    WHERE user_id = p_user;
END;
$$;

CREATE FUNCTION public.xp_from_source_today(p_user uuid, p_source text) RETURNS TABLE (total int, entries int)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT COALESCE(sum(amount), 0)::int, count(*)::int FROM public.xp_transactions
  WHERE user_id = p_user AND source = p_source
    AND (created_at AT TIME ZONE public.player_tz(p_user))::date = public.player_today(p_user);
$$;

CREATE FUNCTION public.player_metric(p_user uuid, p_metric text) RETURNS int
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $$
DECLARE v_today date := public.player_today(p_user); v int;
BEGIN
  IF p_metric = 'level' THEN
    SELECT public.xp_level(COALESCE(sum(amount), 0)::int) INTO v FROM public.xp_transactions WHERE user_id = p_user;
  ELSIF p_metric = 'missions_total' THEN
    SELECT count(*) INTO v FROM public.quest_completions WHERE user_id = p_user;
  ELSIF p_metric IN ('missions_daily','missions_weekly','missions_main','missions_exploration','missions_boss') THEN
    SELECT count(*) INTO v FROM public.quest_completions c JOIN public.quests q ON q.id = c.quest_id
      WHERE c.user_id = p_user AND q.quest_type = substr(p_metric, 10);
  ELSIF p_metric = 'streak' THEN
    SELECT CASE WHEN last_activity_date >= v_today - 1 THEN streak_days ELSE 0 END INTO v
      FROM public.player_attributes WHERE user_id = p_user;
  ELSIF p_metric = 'daily_streak' THEN
    WITH days AS (
      SELECT DISTINCT c.period_key::date AS d FROM public.quest_completions c JOIN public.quests q ON q.id = c.quest_id
      WHERE c.user_id = p_user AND q.quest_type = 'daily' AND c.period_key ~ '^\d{4}-\d{2}-\d{2}$'
    ), ranked AS (SELECT d, d + (row_number() OVER (ORDER BY d DESC))::int AS grp, max(d) OVER () AS last_day FROM days)
    SELECT count(*) INTO v FROM ranked WHERE grp = last_day + 1 AND last_day >= v_today - 1;
  ELSIF p_metric = 'workouts_total' THEN
    SELECT count(*) INTO v FROM public.workouts WHERE user_id = p_user;
  ELSIF p_metric = 'workouts_week' THEN
    SELECT count(*) INTO v FROM public.workouts WHERE user_id = p_user
      AND workout_date BETWEEN date_trunc('week', v_today)::date AND v_today;
  ELSIF p_metric = 'sets_today' THEN
    SELECT count(*) INTO v FROM public.workout_sets s JOIN public.workouts w ON w.id = s.workout_id
      WHERE w.user_id = p_user AND w.workout_date = v_today;
  ELSIF p_metric = 'volume_total' THEN
    SELECT least(COALESCE(sum(total_volume), 0), 2000000000)::int INTO v FROM public.workouts WHERE user_id = p_user;
  ELSIF p_metric = 'learning_minutes_total' THEN
    SELECT COALESCE(sum(minutes), 0) INTO v FROM public.learning_sessions WHERE user_id = p_user;
  ELSIF p_metric = 'learning_minutes_today' THEN
    SELECT COALESCE(sum(minutes), 0) INTO v FROM public.learning_sessions WHERE user_id = p_user AND session_date = v_today;
  ELSIF p_metric = 'skill_reviews' THEN
    SELECT count(*) INTO v FROM public.skill_assessments WHERE user_id = p_user;
  ELSIF p_metric = 'domains_practiced' THEN
    SELECT count(DISTINCT s.domain) INTO v FROM public.skill_assessments a JOIN public.skills s ON s.id = a.skill_id
      WHERE a.user_id = p_user;
  ELSIF p_metric = 'journal_total' THEN
    SELECT count(*) INTO v FROM public.journal_entries WHERE user_id = p_user;
  END IF;
  RETURN COALESCE(v, 0);
END;
$$;

CREATE FUNCTION public.unlock_achievements(p_user uuid) RETURNS jsonb
LANGUAGE sql SECURITY DEFINER SET search_path = '' AS $$
  WITH earned AS (
    INSERT INTO public.player_achievements (user_id, achievement_id)
    SELECT p_user, a.id FROM public.achievements a
    WHERE a.user_id IS NULL AND a.metric IS NOT NULL AND a.threshold IS NOT NULL
      AND NOT EXISTS (SELECT 1 FROM public.player_achievements p WHERE p.user_id = p_user AND p.achievement_id = a.id)
      AND public.player_metric(p_user, a.metric) >= a.threshold
    ON CONFLICT DO NOTHING
    RETURNING achievement_id
  )
  SELECT COALESCE(jsonb_agg(jsonb_build_object('name', a.name, 'title', a.title, 'rarity', a.rarity)), '[]'::jsonb)
  FROM earned JOIN public.achievements a ON a.id = earned.achievement_id;
$$;

-- Load for daily missions, decided from recorded activity unless the player fixed a level.
CREATE FUNCTION public.player_intensity(p_user uuid) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  v_today date := public.player_today(p_user);
  v_tz text := public.player_tz(p_user);
  v_mode text; v_account int; v_last date; v_active7 int; v_active14 int; v_dailies int; v_done int;
  v_rate numeric; v_idle int; v_level text;
BEGIN
  SELECT intensity_mode, v_today - (created_at AT TIME ZONE v_tz)::date INTO v_mode, v_account
    FROM public.profiles WHERE user_id = p_user;
  SELECT max(d), count(*) FILTER (WHERE d > v_today - 7), count(*) FILTER (WHERE d > v_today - 14)
    INTO v_last, v_active7, v_active14
    FROM (SELECT DISTINCT (created_at AT TIME ZONE v_tz)::date AS d FROM public.xp_transactions WHERE user_id = p_user) x;
  SELECT count(*) INTO v_dailies FROM public.quests
    WHERE user_id = p_user AND quest_type = 'daily' AND active AND accepted_at IS NOT NULL;
  SELECT count(*) INTO v_done FROM public.quest_completions c JOIN public.quests q ON q.id = c.quest_id
    WHERE c.user_id = p_user AND q.quest_type = 'daily' AND c.period_key > to_char(v_today - 14, 'YYYY-MM-DD');
  v_rate := CASE WHEN v_dailies = 0 THEN 0
    ELSE least(1, v_done::numeric / (v_dailies * greatest(1, least(14, v_account + 1)))) END;
  v_idle := CASE WHEN v_last IS NULL THEN v_account ELSE v_today - v_last END;
  v_level := CASE
    WHEN v_mode <> 'auto' THEN v_mode
    WHEN v_idle >= 4 THEN 'recuperacion'
    WHEN v_account >= 7 AND v_active7 <= 2 THEN 'suave'
    WHEN v_account >= 14 AND v_active14 >= 10 AND v_rate >= 0.8 THEN 'intenso'
    ELSE 'normal' END;
  RETURN jsonb_build_object(
    'mode', v_mode, 'level', v_level, 'idle_days', v_idle, 'active_days_7', v_active7,
    'daily_rate', round(v_rate, 2),
    'time_factor', CASE v_level WHEN 'recuperacion' THEN 0.5 WHEN 'suave' THEN 0.7 WHEN 'intenso' THEN 1.25 ELSE 1 END,
    'xp_factor', CASE v_level WHEN 'intenso' THEN 1.25 ELSE 1 END);
END;
$$;

CREATE FUNCTION public.progress_result(p_user uuid, p_before int, p_extra jsonb) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE v_total int; v_unlocked jsonb;
BEGIN
  v_unlocked := public.unlock_achievements(p_user);
  SELECT COALESCE(sum(amount), 0)::int INTO v_total FROM public.xp_transactions WHERE user_id = p_user;
  RETURN jsonb_build_object('xp_granted', v_total - p_before, 'xp_before', p_before, 'xp_total', v_total,
    'achievements', v_unlocked) || p_extra;
END;
$$;

CREATE FUNCTION public.begin_progress(OUT o_user uuid, OUT o_before int)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  o_user := auth.uid();
  IF o_user IS NULL THEN RAISE EXCEPTION 'No autenticado'; END IF;
  -- One progress change at a time per player, so repeated clicks cannot count twice.
  PERFORM pg_advisory_xact_lock(hashtextextended(o_user::text, 0));
  SELECT COALESCE(sum(amount), 0)::int INTO o_before FROM public.xp_transactions WHERE user_id = o_user;
END;
$$;

-- ============ Missions ============

-- What a player may write directly: never the reward, origin, requirement or progress.
CREATE FUNCTION public.guard_quest_write() RETURNS trigger
LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
  IF current_user NOT IN ('authenticated', 'anon') THEN RETURN NEW; END IF;
  NEW.duration_minutes := least(greatest(NEW.duration_minutes, 0), 10000);
  IF TG_OP = 'INSERT' THEN
    NEW.is_system := false; NEW.source := 'player'; NEW.requirement := NULL; NEW.progress := '{}'::jsonb;
    NEW.accepted_at := now(); NEW.rationale := NULL;
    NEW.xp_reward := public.quest_reward(NEW.quest_type, NEW.difficulty);
    RETURN NEW;
  END IF;
  NEW.is_system := OLD.is_system; NEW.source := OLD.source; NEW.requirement := OLD.requirement;
  NEW.progress := OLD.progress; NEW.accepted_at := OLD.accepted_at; NEW.rationale := OLD.rationale;
  NEW.xp_reward := OLD.xp_reward;
  IF OLD.source <> 'player' THEN
    NEW.quest_type := OLD.quest_type; NEW.difficulty := OLD.difficulty;
  ELSIF NEW.quest_type <> OLD.quest_type OR NEW.difficulty <> OLD.difficulty THEN
    NEW.xp_reward := public.quest_reward(NEW.quest_type, NEW.difficulty);
  END IF;
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;
CREATE TRIGGER quests_guard BEFORE INSERT OR UPDATE ON public.quests
  FOR EACH ROW EXECUTE FUNCTION public.guard_quest_write();

CREATE FUNCTION public.accept_quest(p_quest_id uuid) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE v_user uuid := auth.uid(); v_quest public.quests; v_new record;
BEGIN
  IF v_user IS NULL THEN RAISE EXCEPTION 'No autenticado'; END IF;
  SELECT * INTO v_quest FROM public.quests WHERE id = p_quest_id AND user_id = v_user FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Mision no encontrada'; END IF;
  IF NOT v_quest.active THEN RAISE EXCEPTION 'Mision inactiva'; END IF;
  IF v_quest.accepted_at IS NOT NULL THEN
    RETURN jsonb_build_object('name', v_quest.name, 'revealed', false);
  END IF;
  IF COALESCE((v_quest.requirement ->> 'reveal')::boolean, false) THEN
    SELECT * INTO v_new FROM (VALUES
      ('Territorio nuevo', 'Visita un lugar de tu ciudad en el que nunca hayas estado.', 'exploracion', 'D', 60, ARRAY['Elegir un lugar desconocido','Recorrerlo sin mirar el móvil','Anotar tres detalles']),
      ('Conversación improbable', 'Habla con alguien ajeno a tu círculo y aprende algo de su oficio.', 'social', 'C', 30, ARRAY['Iniciar la conversación','Hacer tres preguntas abiertas','Anotar lo aprendido']),
      ('Mano no dominante', 'Haz una tarea cotidiana con la mano que nunca usas.', 'disciplina', 'E', 20, ARRAY['Elegir la tarea','Completarla sin cambiar de mano']),
      ('Mapa de estrellas', 'Aprende a reconocer tres constelaciones visibles desde donde vives.', 'conocimiento', 'D', 45, ARRAY['Identificar tres constelaciones','Dibujarlas de memoria']),
      ('Receta desconocida', 'Cocina un plato de un país que no conozcas.', 'creatividad', 'D', 75, ARRAY['Elegir el plato','Cocinarlo','Valorar el resultado']),
      ('Dibujo a ciegas', 'Dibuja cinco objetos sin mirar el papel.', 'creatividad', 'E', 25, ARRAY['Dibujar cinco objetos','Elegir el mejor']),
      ('Ajedrez en tres jugadas', 'Resuelve cinco problemas de táctica de ajedrez.', 'conocimiento', 'C', 40, ARRAY['Resolver cinco problemas','Explicar la idea del más difícil']),
      ('Cuerpo en equilibrio', 'Prueba una disciplina física que nunca hayas practicado.', 'fisico', 'C', 45, ARRAY['Elegir la disciplina','Completar una sesión de iniciación']),
      ('Oído absoluto', 'Escucha un género musical que nunca eliges y describe lo que ocurre en la pieza.', 'creatividad', 'E', 40, ARRAY['Escuchar un álbum completo','Describir tres instrumentos']),
      ('Voz propia', 'Graba una historia de dos minutos y escúchala con atención.', 'social', 'C', 30, ARRAY['Grabar la historia','Escucharla','Anotar dos mejoras']),
      ('Desconexión total', 'Pasa dos horas sin pantallas.', 'salud', 'C', 120, ARRAY['Apagar las pantallas','Completar dos horas','Anotar en qué pensaste']),
      ('Finanzas al descubierto', 'Clasifica tus gastos del último mes y encuentra uno prescindible.', 'disciplina', 'D', 45, ARRAY['Clasificar los gastos','Decidir cuál eliminar'])
    ) AS pool(name, description, category, difficulty, minutes, steps)
    ORDER BY EXISTS (SELECT 1 FROM public.quests q WHERE q.user_id = v_user AND q.name = pool.name), random()
    LIMIT 1;
    UPDATE public.quests SET name = v_new.name, description = v_new.description, category = v_new.category,
      difficulty = v_new.difficulty, duration_minutes = v_new.minutes,
      xp_reward = public.quest_reward('exploration', v_new.difficulty),
      objectives = (SELECT jsonb_agg(jsonb_build_object('label', s)) FROM unnest(v_new.steps) s),
      requirement = NULL, accepted_at = now(), updated_at = now()
    WHERE id = p_quest_id;
    RETURN jsonb_build_object('name', v_new.name, 'revealed', true);
  END IF;
  UPDATE public.quests SET accepted_at = now(), updated_at = now() WHERE id = p_quest_id;
  RETURN jsonb_build_object('name', v_quest.name, 'revealed', false);
END;
$$;

CREATE FUNCTION public.set_quest_objective(p_quest_id uuid, p_index int, p_done boolean) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE v_user uuid := auth.uid(); v_quest public.quests; v_period text; v_done jsonb;
BEGIN
  IF v_user IS NULL THEN RAISE EXCEPTION 'No autenticado'; END IF;
  SELECT * INTO v_quest FROM public.quests WHERE id = p_quest_id AND user_id = v_user FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Mision no encontrada'; END IF;
  IF v_quest.accepted_at IS NULL OR NOT v_quest.active THEN RAISE EXCEPTION 'Mision inactiva'; END IF;
  IF p_index < 0 OR p_index >= jsonb_array_length(v_quest.objectives) THEN RAISE EXCEPTION 'Objetivo no valido'; END IF;
  v_period := public.quest_period(v_quest.quest_type, public.player_today(v_user));
  v_done := CASE WHEN v_quest.progress ->> 'period' = v_period THEN v_quest.progress -> 'done' ELSE '[]'::jsonb END;
  SELECT COALESCE(jsonb_agg(i ORDER BY i), '[]'::jsonb) INTO v_done FROM (
    SELECT value::int AS i FROM jsonb_array_elements_text(v_done) WHERE value::int <> p_index
    UNION SELECT p_index WHERE p_done) x;
  UPDATE public.quests SET progress = jsonb_build_object('period', v_period, 'done', v_done), updated_at = now()
    WHERE id = p_quest_id;
  RETURN jsonb_build_object('period', v_period, 'done', v_done);
END;
$$;

CREATE OR REPLACE FUNCTION public.complete_quest(p_quest_id uuid, p_evidence text DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  v_user uuid; v_before int; v_quest public.quests; v_xp int; v_period text; v_today date;
BEGIN
  SELECT o_user, o_before INTO v_user, v_before FROM public.begin_progress();
  SELECT * INTO v_quest FROM public.quests WHERE id = p_quest_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'Mision no encontrada'; END IF;
  IF v_quest.user_id <> v_user THEN RAISE EXCEPTION 'No autorizado'; END IF;
  IF NOT v_quest.active THEN RAISE EXCEPTION 'Mision inactiva'; END IF;
  IF v_quest.accepted_at IS NULL THEN RAISE EXCEPTION 'Mision sin aceptar'; END IF;

  v_today := public.player_today(v_user);
  v_period := public.quest_period(v_quest.quest_type, v_today);
  IF EXISTS (SELECT 1 FROM public.quest_completions
      WHERE quest_id = p_quest_id AND user_id = v_user AND period_key = v_period) THEN
    RAISE EXCEPTION 'Mision ya completada en este periodo';
  END IF;
  IF jsonb_array_length(v_quest.objectives) > 0 AND (v_quest.progress ->> 'period' IS DISTINCT FROM v_period
      OR jsonb_array_length(v_quest.progress -> 'done') < jsonb_array_length(v_quest.objectives)) THEN
    RAISE EXCEPTION 'Objetivos pendientes';
  END IF;
  IF v_quest.requirement ? 'metric' AND public.player_metric(v_user, v_quest.requirement ->> 'metric')
      < (v_quest.requirement ->> 'target')::int THEN
    RAISE EXCEPTION 'Requisito no cumplido';
  END IF;
  IF v_quest.evidence_required IS NOT NULL AND COALESCE(btrim(p_evidence), '') = '' THEN
    RAISE EXCEPTION 'Falta la evidencia';
  END IF;

  v_xp := v_quest.xp_reward;
  IF v_quest.quest_type = 'daily' THEN
    v_xp := round(v_xp * (public.player_intensity(v_user) ->> 'xp_factor')::numeric)::int;
  END IF;

  INSERT INTO public.quest_completions (user_id, quest_id, xp_granted, evidence, period_key)
    VALUES (v_user, p_quest_id, v_xp, left(btrim(p_evidence), 2000), v_period);
  PERFORM public.grant_xp(v_user, v_xp, 'mision', v_quest.name, public.category_attribute(v_quest.category));
  IF v_quest.skill_id IS NOT NULL THEN
    UPDATE public.skills SET last_practice_date = v_today, updated_at = now()
      WHERE id = v_quest.skill_id AND user_id = v_user;
  END IF;
  IF v_quest.is_system AND v_quest.quest_type = 'exploration' THEN
    INSERT INTO public.quests (user_id, name, description, quest_type, difficulty, category, xp_reward, duration_minutes,
      objectives, is_system, source, requirement)
    VALUES (v_user, '??? Zona desconocida', 'Una puerta al territorio inexplorado. El Sistema revelará la misión al aceptarla.',
      'exploration', 'D', 'exploracion', public.quest_reward('exploration', 'D'), 45,
      '[]'::jsonb, true, 'system', '{"reveal": true}'::jsonb);
  END IF;
  RETURN public.progress_result(v_user, v_before, jsonb_build_object('quest_name', v_quest.name));
END;
$$;

-- ============ Practice, training and learning ============

CREATE OR REPLACE FUNCTION public.log_skill_assessment(p_skill_id uuid, p_mastery int, p_confidence text, p_evidence text DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE v_user uuid; v_before int; v_skill public.skills; v_today date; v_fresh boolean;
BEGIN
  SELECT o_user, o_before INTO v_user, v_before FROM public.begin_progress();
  IF p_mastery IS NULL OR p_mastery < 0 OR p_mastery > 100 THEN RAISE EXCEPTION 'Maestria fuera de rango'; END IF;
  SELECT * INTO v_skill FROM public.skills WHERE id = p_skill_id AND user_id = v_user;
  IF NOT FOUND THEN RAISE EXCEPTION 'Habilidad no encontrada'; END IF;
  v_today := public.player_today(v_user);
  -- First review of a skill each day earns practice XP, for up to three skills a day.
  v_fresh := NOT EXISTS (SELECT 1 FROM public.skill_assessments WHERE skill_id = p_skill_id
      AND (created_at AT TIME ZONE public.player_tz(v_user))::date = v_today)
    AND (SELECT entries FROM public.xp_from_source_today(v_user, 'practica')) < 3;
  UPDATE public.skills SET mastery = p_mastery, confidence = p_confidence, last_practice_date = v_today, updated_at = now()
    WHERE id = p_skill_id;
  INSERT INTO public.skill_assessments (user_id, skill_id, mastery, confidence, evidence)
    VALUES (v_user, p_skill_id, p_mastery, p_confidence, left(p_evidence, 1000));
  PERFORM public.grant_xp(v_user, CASE WHEN v_fresh THEN 15 ELSE 0 END, 'practica', v_skill.name,
    public.category_attribute(v_skill.domain));
  RETURN public.progress_result(v_user, v_before, jsonb_build_object('mastery', p_mastery, 'previous', v_skill.mastery));
END;
$$;

CREATE FUNCTION public.log_workout(p_name text, p_date date, p_duration int, p_notes text, p_sets jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE v_user uuid; v_before int; v_today date; v_id uuid; v_count int; v_records jsonb; v_xp int := 0;
BEGIN
  SELECT o_user, o_before INTO v_user, v_before FROM public.begin_progress();
  v_today := public.player_today(v_user);
  IF COALESCE(btrim(p_name), '') = '' OR char_length(p_name) > 80 THEN RAISE EXCEPTION 'Nombre no valido'; END IF;
  IF p_date IS NULL OR p_date > v_today OR p_date < v_today - 365 THEN RAISE EXCEPTION 'Fecha no valida'; END IF;
  IF p_duration IS NOT NULL AND p_duration NOT BETWEEN 1 AND 1440 THEN RAISE EXCEPTION 'Duracion no valida'; END IF;
  v_count := jsonb_array_length(p_sets);
  IF v_count NOT BETWEEN 1 AND 100 THEN RAISE EXCEPTION 'Series no validas'; END IF;
  IF EXISTS (SELECT 1 FROM jsonb_to_recordset(p_sets) AS s(exercise_id uuid, weight numeric, reps int)
      WHERE s.weight IS NULL OR s.weight NOT BETWEEN 0 AND 2000 OR s.reps IS NULL OR s.reps NOT BETWEEN 1 AND 1000
        OR NOT EXISTS (SELECT 1 FROM public.exercises e WHERE e.id = s.exercise_id AND (e.user_id IS NULL OR e.user_id = v_user))) THEN
    RAISE EXCEPTION 'Series no validas';
  END IF;

  SELECT COALESCE(jsonb_agg(jsonb_build_object('exercise', e.name, 'weight', n.best, 'previous', o.best)), '[]'::jsonb)
    INTO v_records
    FROM (SELECT s.exercise_id, max(s.weight) AS best
            FROM jsonb_to_recordset(p_sets) AS s(exercise_id uuid, weight numeric, reps int) GROUP BY 1) n
    JOIN LATERAL (SELECT max(w.weight) AS best FROM public.workout_sets w
            WHERE w.user_id = v_user AND w.exercise_id = n.exercise_id) o ON o.best IS NOT NULL AND n.best > o.best
    JOIN public.exercises e ON e.id = n.exercise_id;

  INSERT INTO public.workouts (user_id, name, workout_date, duration_minutes, notes, total_volume)
    SELECT v_user, btrim(p_name), p_date, p_duration, NULLIF(btrim(left(p_notes, 2000)), ''), sum(s.weight * s.reps)
    FROM jsonb_to_recordset(p_sets) AS s(weight numeric, reps int)
    RETURNING id INTO v_id;
  INSERT INTO public.workout_sets (user_id, workout_id, exercise_id, set_index, weight, reps)
    SELECT v_user, v_id, (e.value ->> 'exercise_id')::uuid, e.ordinality::int, (e.value ->> 'weight')::numeric, (e.value ->> 'reps')::int
    FROM jsonb_array_elements(p_sets) WITH ORDINALITY e;

  -- One rewarded session a day; older sessions are kept as history.
  IF p_date >= v_today - 1 AND (SELECT entries FROM public.xp_from_source_today(v_user, 'entrenamiento')) = 0 THEN
    v_xp := 40 + least(40, v_count * 4);
    PERFORM public.grant_xp(v_user, v_xp, 'entrenamiento', btrim(p_name), 'strength');
    PERFORM public.add_attribute(v_user, 'vitality', v_xp);
  END IF;
  RETURN public.progress_result(v_user, v_before, jsonb_build_object('workout_id', v_id, 'records', v_records));
END;
$$;

CREATE FUNCTION public.log_learning(p_title text, p_kind text, p_minutes int, p_pages int, p_takeaway text, p_skill_id uuid)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE v_user uuid; v_before int; v_today date; v_domain text;
BEGIN
  SELECT o_user, o_before INTO v_user, v_before FROM public.begin_progress();
  v_today := public.player_today(v_user);
  IF COALESCE(btrim(p_title), '') = '' OR char_length(p_title) > 160 THEN RAISE EXCEPTION 'Titulo no valido'; END IF;
  IF p_minutes IS NULL OR p_minutes NOT BETWEEN 1 AND 720 THEN RAISE EXCEPTION 'Duracion no valida'; END IF;
  IF public.player_metric(v_user, 'learning_minutes_today') + p_minutes > 1440 THEN RAISE EXCEPTION 'Duracion no valida'; END IF;
  IF p_skill_id IS NOT NULL THEN
    UPDATE public.skills SET last_practice_date = v_today, updated_at = now()
      WHERE id = p_skill_id AND user_id = v_user RETURNING domain INTO v_domain;
    IF NOT FOUND THEN RAISE EXCEPTION 'Habilidad no encontrada'; END IF;
  END IF;
  INSERT INTO public.learning_sessions (user_id, skill_id, title, kind, minutes, pages, takeaway, session_date)
    VALUES (v_user, p_skill_id, btrim(p_title), p_kind, p_minutes, p_pages, NULLIF(btrim(left(p_takeaway, 2000)), ''), v_today);
  -- One XP a minute, up to 60 a day.
  PERFORM public.grant_xp(v_user,
    least(p_minutes, greatest(0, 60 - (SELECT total FROM public.xp_from_source_today(v_user, 'aprendizaje')))),
    'aprendizaje', btrim(p_title), public.category_attribute(COALESCE(v_domain, 'conocimiento')));
  RETURN public.progress_result(v_user, v_before, '{}'::jsonb);
END;
$$;

-- ============ Achievements and player state ============

CREATE OR REPLACE FUNCTION public.claim_achievement(p_code text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE v_user uuid := auth.uid(); v_ach public.achievements;
BEGIN
  IF v_user IS NULL THEN RAISE EXCEPTION 'No autenticado'; END IF;
  SELECT * INTO v_ach FROM public.achievements WHERE code = p_code AND (user_id IS NULL OR user_id = v_user);
  IF NOT FOUND THEN RAISE EXCEPTION 'Logro no encontrado'; END IF;
  IF EXISTS (SELECT 1 FROM public.player_achievements WHERE user_id = v_user AND achievement_id = v_ach.id) THEN
    RETURN jsonb_build_object('unlocked', false);
  END IF;
  IF v_ach.user_id IS NULL AND (v_ach.metric IS NULL OR v_ach.threshold IS NULL
      OR public.player_metric(v_user, v_ach.metric) < v_ach.threshold) THEN
    RAISE EXCEPTION 'Logro no conseguido';
  END IF;
  INSERT INTO public.player_achievements (user_id, achievement_id) VALUES (v_user, v_ach.id) ON CONFLICT DO NOTHING;
  RETURN jsonb_build_object('unlocked', true, 'name', v_ach.name);
END;
$$;

CREATE FUNCTION public.sync_achievements() RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'No autenticado'; END IF;
  RETURN public.unlock_achievements(auth.uid());
END;
$$;

CREATE FUNCTION public.player_state() RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $$
DECLARE v_user uuid := auth.uid(); v_today date; v_metrics jsonb;
BEGIN
  IF v_user IS NULL THEN RAISE EXCEPTION 'No autenticado'; END IF;
  v_today := public.player_today(v_user);
  SELECT jsonb_object_agg(m, public.player_metric(v_user, m)) INTO v_metrics FROM (
    SELECT unnest(ARRAY['streak','daily_streak','workouts_week','sets_today','learning_minutes_today']) AS m
    UNION SELECT DISTINCT metric FROM public.achievements WHERE user_id IS NULL AND metric IS NOT NULL) x;
  RETURN jsonb_build_object('today', v_today, 'week', public.quest_period('weekly', v_today),
    'intensity', public.player_intensity(v_user), 'metrics', v_metrics);
END;
$$;

-- ============ Recommendations: only this function turns one into content ============

CREATE FUNCTION public.resolve_recommendation(p_id uuid, p_action text, p_days int DEFAULT 3)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE v_user uuid := auth.uid(); v_rec public.ai_recommendations; v_p jsonb; v_created uuid; v_skill uuid; v_kind text;
BEGIN
  IF v_user IS NULL THEN RAISE EXCEPTION 'No autenticado'; END IF;
  SELECT * INTO v_rec FROM public.ai_recommendations WHERE id = p_id AND user_id = v_user FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Recomendacion no encontrada'; END IF;
  IF v_rec.status NOT IN ('nuevo', 'pospuesto') THEN RAISE EXCEPTION 'Recomendacion ya resuelta'; END IF;
  IF p_action = 'dismiss' THEN
    UPDATE public.ai_recommendations SET status = 'descartado', snoozed_until = NULL WHERE id = p_id;
    RETURN jsonb_build_object('status', 'descartado');
  ELSIF p_action = 'postpone' THEN
    UPDATE public.ai_recommendations SET status = 'pospuesto',
      snoozed_until = now() + make_interval(days => least(greatest(p_days, 1), 30)) WHERE id = p_id;
    RETURN jsonb_build_object('status', 'pospuesto');
  ELSIF p_action <> 'accept' THEN
    RAISE EXCEPTION 'Accion no valida';
  END IF;

  v_p := v_rec.payload;
  IF v_rec.rec_type = 'mission' THEN
    IF EXISTS (SELECT 1 FROM public.quests WHERE user_id = v_user AND active AND lower(name) = lower(v_p ->> 'name')
        AND NOT EXISTS (SELECT 1 FROM public.quest_completions c WHERE c.quest_id = quests.id AND c.period_key = 'once')) THEN
      RAISE EXCEPTION 'Mision repetida';
    END IF;
    IF v_p ->> 'quest_type' NOT IN ('daily','weekly','side','exploration','recovery','boss') THEN RAISE EXCEPTION 'Mision no valida'; END IF;
    SELECT id INTO v_skill FROM public.skills WHERE user_id = v_user AND lower(name) = lower(v_p ->> 'skill') LIMIT 1;
    INSERT INTO public.quests (user_id, name, description, quest_type, difficulty, category, xp_reward, duration_minutes,
      objectives, evidence_required, source, accepted_at, rationale, skill_id)
    VALUES (v_user, left(v_p ->> 'name', 120), left(v_p ->> 'description', 600), v_p ->> 'quest_type', v_p ->> 'difficulty',
      COALESCE(v_p ->> 'category', 'general'), public.quest_reward(v_p ->> 'quest_type', v_p ->> 'difficulty'),
      least(greatest((v_p ->> 'duration_minutes')::int, 5), 1200),
      (SELECT COALESCE(jsonb_agg(jsonb_build_object('label', left(s, 200))), '[]'::jsonb)
         FROM jsonb_array_elements_text(COALESCE(v_p -> 'objectives', '[]'::jsonb)) s),
      NULLIF(left(v_p ->> 'evidence_required', 200), ''), 'ai', now(), v_rec.reason, v_skill)
    RETURNING id INTO v_created;
    v_kind := 'quest';
    IF v_p ? 'replaces_quest_id' THEN
      UPDATE public.quests SET active = false, updated_at = now()
        WHERE id = (v_p ->> 'replaces_quest_id')::uuid AND user_id = v_user;
    END IF;
  ELSIF v_rec.rec_type = 'skill' THEN
    IF EXISTS (SELECT 1 FROM public.skills WHERE user_id = v_user AND lower(name) = lower(v_p ->> 'name')) THEN
      RAISE EXCEPTION 'Habilidad repetida';
    END IF;
    INSERT INTO public.skills (user_id, name, domain, description, next_action, is_custom)
      VALUES (v_user, left(v_p ->> 'name', 60), v_p ->> 'domain', left(v_p ->> 'description', 300), left(v_p ->> 'next_action', 300), true)
      RETURNING id INTO v_created;
    v_kind := 'skill';
  ELSIF v_rec.rec_type = 'discovery' THEN
    INSERT INTO public.discoveries (user_id, name, description, rarity)
      VALUES (v_user, left(v_p ->> 'name', 80), left(v_p ->> 'description', 600), 'raro') RETURNING id INTO v_created;
    v_kind := 'discovery';
  END IF;
  UPDATE public.ai_recommendations SET status = 'aceptado', snoozed_until = NULL WHERE id = p_id;
  RETURN jsonb_build_object('status', 'aceptado', 'kind', v_kind, 'created_id', v_created);
END;
$$;

-- ============ Starter content: constellation layout and verifiable goals ============

CREATE FUNCTION public.setup_starter_content(p_user uuid) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  UPDATE public.skills s SET position_x = m.nx, position_y = m.ny
  FROM (VALUES
    ('Python', -260, 0, 0, -430), ('FastAPI', -120, -120, -10, -610), ('SQL', -120, 120, -190, -520),
    ('PostgreSQL', 20, -180, -290, -670), ('Testing', 20, 180, 170, -560), ('AWS', 160, -120, 400, -570),
    ('Networking', 160, 120, 330, -390), ('CI/CD', 300, 0, 270, -720), ('Ingles', -260, 300, 20, 500),
    ('Comunicacion', -120, 300, 270, 470), ('Hipertrofia', -260, -300, -500, -130), ('Piano', -120, -300, -470, 250),
    ('Lectura', 20, 300, -190, 480), ('Resolucion de problemas', 20, -300, 500, -170), ('Disciplina', 300, 300, 520, 160)
  ) AS m(name, ox, oy, nx, ny)
  WHERE s.user_id = p_user AND NOT s.is_custom AND s.name = m.name AND s.position_x = m.ox AND s.position_y = m.oy;

  UPDATE public.quests SET source = 'system',
    accepted_at = CASE WHEN quest_type IN ('daily','weekly') OR EXISTS (
      SELECT 1 FROM public.quest_completions c WHERE c.quest_id = quests.id) THEN created_at END,
    requirement = CASE name
      WHEN 'Entrenamiento de fuerza' THEN '{"metric":"sets_today","target":3}'::jsonb
      WHEN 'Tres entrenamientos completos' THEN '{"metric":"workouts_week","target":3}'::jsonb
      WHEN 'JEFE: La semana perfecta' THEN '{"metric":"daily_streak","target":7}'::jsonb
      WHEN 'JEFE: El maraton de codigo' THEN '{"metric":"learning_minutes_today","target":240}'::jsonb
      WHEN '??? Zona desconocida' THEN '{"reveal":true}'::jsonb END,
    objectives = CASE WHEN name = '??? Zona desconocida' THEN '[]'::jsonb ELSE objectives END
  WHERE user_id = p_user AND is_system;
END;
$$;

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_user uuid := NEW.id;
BEGIN
  INSERT INTO public.profiles (user_id) VALUES (v_user) ON CONFLICT DO NOTHING;
  INSERT INTO public.player_attributes (user_id) VALUES (v_user) ON CONFLICT DO NOTHING;

  INSERT INTO public.goals (user_id, label, category, priority) VALUES
    (v_user, 'Obtener mi primer trabajo profesional como desarrollador Python/backend', 'carrera', 1),
    (v_user, 'Desarrollar habilidades practicas de AWS e ingenieria cloud', 'carrera', 1),
    (v_user, 'Mejorar mi ingles a B2 y mas alla', 'idioma', 1),
    (v_user, 'Construir un fisico fuerte, sano y atletico', 'fisico', 2),
    (v_user, 'Mejorar en entrevistas tecnicas y resolucion de problemas', 'carrera', 2),
    (v_user, 'Leer libros utiles y desarrollar inteligencia social', 'conocimiento', 3),
    (v_user, 'Aprender piano', 'creatividad', 3),
    (v_user, 'Explorar nuevos intereses y habilidades por descubrir', 'exploracion', 4);

  INSERT INTO public.skills (user_id, name, domain, description, mastery, confidence, next_action, position_x, position_y) VALUES
    (v_user, 'Python', 'Carrera e Inteligencia', 'Lenguaje principal para backend profesional', 35, 'media', 'Completar un proyecto API con FastAPI y subirlo a GitHub', -260, 0),
    (v_user, 'FastAPI', 'Carrera e Inteligencia', 'Framework backend Python de alto rendimiento', 15, 'baja', 'Construir un CRUD con autenticacion', -120, -120),
    (v_user, 'SQL', 'Carrera e Inteligencia', 'Consultas, joins y modelado de datos', 30, 'media', 'Practicar 10 consultas con JOIN y GROUP BY', -120, 120),
    (v_user, 'PostgreSQL', 'Carrera e Inteligencia', 'Base de datos relacional avanzada', 10, 'baja', 'Disenar un esquema con relaciones e indices', 20, -180),
    (v_user, 'Testing', 'Carrera e Inteligencia', 'Pruebas unitarias y de integracion', 5, 'baja', 'Anadir pytest a un proyecto existente', 20, 180),
    (v_user, 'AWS', 'Carrera e Inteligencia', 'Servicios cloud: EC2, S3, Lambda, RDS', 5, 'baja', 'Desplegar una API en EC2 o Lambda', 160, -120),
    (v_user, 'Networking', 'Carrera e Inteligencia', 'Fundamentos de redes, DNS, HTTP, seguridad', 10, 'baja', 'Repasar como funciona DNS y TLS de punta a punta', 160, 120),
    (v_user, 'CI/CD', 'Carrera e Inteligencia', 'Integracion y despliegue continuo', 5, 'baja', 'Configurar un pipeline basico con GitHub Actions', 300, 0),
    (v_user, 'Ingles', 'Conocimiento y Aprendizaje', 'Objetivo B2 y mas alla', 40, 'media', 'Sesion de speaking 20 min + 10 flashcards', -260, 300),
    (v_user, 'Comunicacion', 'Inteligencia Social', 'Expresar ideas con claridad y seguridad', 25, 'media', 'Grabar 1 video explicando un tema tecnico', -120, 300),
    (v_user, 'Hipertrofia', 'Evolucion Fisica', 'Entrenamiento de fuerza y musculacion', 20, 'media', 'Registrar 3 sesiones de gimnasio esta semana', -260, -300),
    (v_user, 'Piano', 'Creatividad y Artes', 'Practica diaria de teoria y tecnica', 10, 'baja', 'Practicar escalas 15 min', -120, -300),
    (v_user, 'Lectura', 'Conocimiento y Aprendizaje', 'Libros utiles y notas aplicables', 30, 'media', 'Leer 20 paginas y escribir 3 ideas', 20, 300),
    (v_user, 'Resolucion de problemas', 'Pensamiento Estrategico', 'Algoritmos y entrevistas tecnicas', 20, 'media', 'Resolver 2 problemas de nivel medio', 20, -300),
    (v_user, 'Disciplina', 'Dominio de la Vida', 'Constancia y gestion de energia', 30, 'media', 'Mantener la racha diaria 7 dias', 300, 300);

  INSERT INTO public.skill_prerequisites (user_id, skill_id, prerequisite_id)
  SELECT v_user, child.id, parent.id
  FROM (VALUES
    ('FastAPI','Python'), ('SQL','Python'), ('PostgreSQL','SQL'), ('Testing','Python'),
    ('AWS','Networking'), ('CI/CD','AWS'), ('CI/CD','Testing'),
    ('Comunicacion','Ingles'), ('Resolucion de problemas','Python')
  ) AS p(child_name, parent_name)
  JOIN public.skills child ON child.user_id = v_user AND child.name = p.child_name
  JOIN public.skills parent ON parent.user_id = v_user AND parent.name = p.parent_name;

  -- Diarias
  INSERT INTO public.quests (user_id, name, description, quest_type, difficulty, category, xp_reward, duration_minutes, objectives, evidence_required, is_system) VALUES
    (v_user, 'Protocolo de despertar', 'Comienza el dia revisando tus misiones y prioridades.', 'daily', 'E', 'sistema', 30, 10, '[{"label":"Revisar misiones del dia"}]'::jsonb, NULL, true),
    (v_user, 'Entrenamiento de fuerza', 'Sesion de gimnasio registrada con series y peso.', 'daily', 'C', 'fisico', 80, 60, '[{"label":"Completar una sesion de entrenamiento"},{"label":"Registrar al menos 3 series"}]'::jsonb, 'Resumen de la sesion', true),
    (v_user, 'Inmersion tecnica', '60 minutos de codigo enfocado en tu meta backend.', 'daily', 'D', 'carrera', 70, 60, '[{"label":"60 min de practica Python/backend"}]'::jsonb, 'Nota de lo construido', true),
    (v_user, 'Practica de ingles', 'Speaking, escucha o vocabulario activo.', 'daily', 'D', 'idioma', 60, 30, '[{"label":"25 min de ingles activo"}]'::jsonb, NULL, true),
    (v_user, 'Lectura profunda', '20 paginas de un libro util con 3 ideas anotadas.', 'daily', 'E', 'conocimiento', 40, 25, '[{"label":"20 paginas leidas"},{"label":"3 ideas anotadas"}]'::jsonb, NULL, true),
    (v_user, 'Practica de piano', 'Sesion de teoria y tecnica al piano.', 'daily', 'E', 'creatividad', 40, 20, '[{"label":"15 min de practica"}]'::jsonb, NULL, true);

  -- Semanales
  INSERT INTO public.quests (user_id, name, description, quest_type, difficulty, category, xp_reward, duration_minutes, objectives, evidence_required, is_system) VALUES
    (v_user, 'Proyecto backend: hito semanal', 'Avanza tu proyecto principal una pieza concreta.', 'weekly', 'C', 'carrera', 250, 180, '[{"label":"Definir un hito"},{"label":"Entregar codigo funcionando"}]'::jsonb, 'Enlace o descripcion del avance', true),
    (v_user, 'Simulacro de entrevista', 'Una entrevista tecnica practica cronometrada.', 'weekly', 'B', 'carrera', 220, 90, '[{"label":"Resolver 3 problemas con tiempo limite"},{"label":"Grabar o anotar puntos de mejora"}]'::jsonb, 'Problemas resueltos', true),
    (v_user, 'Tres entrenamientos completos', 'Minimo de sesiones semanales de fuerza.', 'weekly', 'C', 'fisico', 200, 180, '[{"label":"Registrar 3 sesiones en la semana"}]'::jsonb, NULL, true);

  -- Principales
  INSERT INTO public.quests (user_id, name, description, quest_type, difficulty, category, xp_reward, duration_minutes, objectives, evidence_required, is_system) VALUES
    (v_user, 'MAIN: Portafolio profesional', 'Construir un portafolio con 2 proyectos backend desplegados.', 'main', 'A', 'carrera', 800, 1200, '[{"label":"Proyecto 1 desplegado y documentado"},{"label":"Proyecto 2 desplegado y documentado"},{"label":"CV y LinkedIn actualizados"}]'::jsonb, 'Enlaces a los proyectos', true),
    (v_user, 'MAIN: Ingles B2 certificado', 'Preparacion y superacion de una certificacion B2.', 'main', 'A', 'idioma', 900, 2400, '[{"label":"Evaluar nivel actual"},{"label":"Plan de estudio semanal"},{"label":"Rendir examen de certificacion"}]'::jsonb, 'Resultado de la certificacion', true);

  -- Secundarias
  INSERT INTO public.quests (user_id, name, description, quest_type, difficulty, category, xp_reward, duration_minutes, objectives, evidence_required, is_system) VALUES
    (v_user, 'Aprende un piano al 5%', 'Dominar una pieza sencilla completa.', 'side', 'D', 'creatividad', 180, 300, '[{"label":"Elegir una pieza inicial"},{"label":"Tocarla completa sin parar"}]'::jsonb, 'Video o nota de la sesion', true),
    (v_user, 'Un libro, tres ideas', 'Terminar un libro aplicable y destilar sus ideas.', 'side', 'C', 'conocimiento', 200, 400, '[{"label":"Terminar el libro"},{"label":"Escribir resumen accionable"}]'::jsonb, 'Resumen escrito', true);

  -- Exploracion
  INSERT INTO public.quests (user_id, name, description, quest_type, difficulty, category, xp_reward, duration_minutes, objectives, evidence_required, is_system) VALUES
    (v_user, '??? Zona desconocida', 'Una puerta al territorio inexplorado. El Sistema revelara la mision al aceptarla.', 'exploration', 'D', 'exploracion', 120, 45, '[{"label":"Aceptar la mision para revelar su contenido"}]'::jsonb, NULL, true);

  -- Jefe
  INSERT INTO public.quests (user_id, name, description, quest_type, difficulty, category, xp_reward, duration_minutes, objectives, evidence_required, is_system) VALUES
    (v_user, 'JEFE: La semana perfecta', 'Derrota al jefe de la constancia: 7 dias cumpliendo al menos una mision diaria.', 'boss', 'B', 'disciplina', 600, 0, '[{"label":"7 dias consecutivos con al menos 1 mision diaria"}]'::jsonb, 'Historial de racha', true),
    (v_user, 'JEFE: El maraton de codigo', '4 horas de programacion profunda en un solo dia.', 'boss', 'B', 'carrera', 550, 240, '[{"label":"4 horas de codigo enfocado en un dia"}]'::jsonb, 'Registro de sesion', true);

  -- Recuperacion
  INSERT INTO public.quests (user_id, name, description, quest_type, difficulty, category, xp_reward, duration_minutes, objectives, evidence_required, is_system) VALUES
    (v_user, 'Reinicio suave', 'Volviste tras una pausa. Sin castigos: retoma el ritmo con una accion minima.', 'recovery', 'E', 'sistema', 25, 10, '[{"label":"Elige UNA accion pequeña y hazla ahora"}]'::jsonb, NULL, true);

  -- Legendaria
  INSERT INTO public.quests (user_id, name, description, quest_type, difficulty, category, xp_reward, duration_minutes, objectives, evidence_required, is_system) VALUES
    (v_user, 'LEGendaria: El ascenso', 'Logra tu primer trabajo profesional como desarrollador backend. La mision que lo justifica todo.', 'legendary', 'S', 'carrera', 5000, 0, '[{"label":"Obtener y aceptar una oferta laboral backend"}]'::jsonb, 'Contrato firmado', true);

  INSERT INTO public.discoveries (user_id, name, description, rarity) VALUES
    (v_user, 'El despertar', 'Has aceptado el contrato con el Sistema. Tu evolucion comienza ahora.', 'legentario');

  PERFORM public.setup_starter_content(v_user);

  RETURN NEW;
END;
$$;


-- Existing players get the same content and the player-made missions stay accepted.
UPDATE public.quests SET accepted_at = created_at WHERE NOT is_system;
SELECT public.setup_starter_content(user_id) FROM public.profiles;

-- ============ Who may call or write what ============

REVOKE EXECUTE ON FUNCTION public.award_xp(int, text, text) FROM authenticated;
REVOKE INSERT, UPDATE ON public.player_attributes FROM authenticated;
REVOKE UPDATE ON public.ai_recommendations FROM authenticated;

REVOKE EXECUTE ON FUNCTION public.player_tz(uuid), public.player_today(uuid), public.quest_period(text, date),
  public.category_attribute(text), public.xp_level(int), public.add_attribute(uuid, text, int),
  public.grant_xp(uuid, int, text, text, text), public.xp_from_source_today(uuid, text), public.player_metric(uuid, text),
  public.unlock_achievements(uuid), public.player_intensity(uuid), public.progress_result(uuid, int, jsonb),
  public.begin_progress(), public.guard_quest_write(), public.setup_starter_content(uuid), public.quest_reward(text, text)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.quest_reward(text, text) TO authenticated;

REVOKE EXECUTE ON FUNCTION public.accept_quest(uuid), public.set_quest_objective(uuid, int, boolean),
  public.log_workout(text, date, int, text, jsonb), public.log_learning(text, text, int, int, text, uuid),
  public.sync_achievements(), public.player_state(), public.resolve_recommendation(uuid, text, int) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.accept_quest(uuid), public.set_quest_objective(uuid, int, boolean),
  public.log_workout(text, date, int, text, jsonb), public.log_learning(text, text, int, int, text, uuid),
  public.sync_achievements(), public.player_state(), public.resolve_recommendation(uuid, text, int) TO authenticated;


-- ============ Lovable Auth: accounts are not rows in auth.users ============
-- The sign-up trigger is replaced by a function the server calls on sign-in.

CREATE FUNCTION public.provision_player(p_user uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_user uuid := p_user;
BEGIN
  IF v_user IS NULL THEN RETURN; END IF;
  -- Runs on every sign-in: only the first one creates the player and the starter data.
  INSERT INTO public.profiles (user_id) VALUES (v_user) ON CONFLICT (user_id) DO NOTHING;
  IF NOT FOUND THEN RETURN; END IF;
  INSERT INTO public.player_attributes (user_id) VALUES (v_user) ON CONFLICT DO NOTHING;

  INSERT INTO public.goals (user_id, label, category, priority) VALUES
    (v_user, 'Obtener mi primer trabajo profesional como desarrollador Python/backend', 'carrera', 1),
    (v_user, 'Desarrollar habilidades practicas de AWS e ingenieria cloud', 'carrera', 1),
    (v_user, 'Mejorar mi ingles a B2 y mas alla', 'idioma', 1),
    (v_user, 'Construir un fisico fuerte, sano y atletico', 'fisico', 2),
    (v_user, 'Mejorar en entrevistas tecnicas y resolucion de problemas', 'carrera', 2),
    (v_user, 'Leer libros utiles y desarrollar inteligencia social', 'conocimiento', 3),
    (v_user, 'Aprender piano', 'creatividad', 3),
    (v_user, 'Explorar nuevos intereses y habilidades por descubrir', 'exploracion', 4);

  INSERT INTO public.skills (user_id, name, domain, description, mastery, confidence, next_action, position_x, position_y) VALUES
    (v_user, 'Python', 'Carrera e Inteligencia', 'Lenguaje principal para backend profesional', 35, 'media', 'Completar un proyecto API con FastAPI y subirlo a GitHub', -260, 0),
    (v_user, 'FastAPI', 'Carrera e Inteligencia', 'Framework backend Python de alto rendimiento', 15, 'baja', 'Construir un CRUD con autenticacion', -120, -120),
    (v_user, 'SQL', 'Carrera e Inteligencia', 'Consultas, joins y modelado de datos', 30, 'media', 'Practicar 10 consultas con JOIN y GROUP BY', -120, 120),
    (v_user, 'PostgreSQL', 'Carrera e Inteligencia', 'Base de datos relacional avanzada', 10, 'baja', 'Disenar un esquema con relaciones e indices', 20, -180),
    (v_user, 'Testing', 'Carrera e Inteligencia', 'Pruebas unitarias y de integracion', 5, 'baja', 'Anadir pytest a un proyecto existente', 20, 180),
    (v_user, 'AWS', 'Carrera e Inteligencia', 'Servicios cloud: EC2, S3, Lambda, RDS', 5, 'baja', 'Desplegar una API en EC2 o Lambda', 160, -120),
    (v_user, 'Networking', 'Carrera e Inteligencia', 'Fundamentos de redes, DNS, HTTP, seguridad', 10, 'baja', 'Repasar como funciona DNS y TLS de punta a punta', 160, 120),
    (v_user, 'CI/CD', 'Carrera e Inteligencia', 'Integracion y despliegue continuo', 5, 'baja', 'Configurar un pipeline basico con GitHub Actions', 300, 0),
    (v_user, 'Ingles', 'Conocimiento y Aprendizaje', 'Objetivo B2 y mas alla', 40, 'media', 'Sesion de speaking 20 min + 10 flashcards', -260, 300),
    (v_user, 'Comunicacion', 'Inteligencia Social', 'Expresar ideas con claridad y seguridad', 25, 'media', 'Grabar 1 video explicando un tema tecnico', -120, 300),
    (v_user, 'Hipertrofia', 'Evolucion Fisica', 'Entrenamiento de fuerza y musculacion', 20, 'media', 'Registrar 3 sesiones de gimnasio esta semana', -260, -300),
    (v_user, 'Piano', 'Creatividad y Artes', 'Practica diaria de teoria y tecnica', 10, 'baja', 'Practicar escalas 15 min', -120, -300),
    (v_user, 'Lectura', 'Conocimiento y Aprendizaje', 'Libros utiles y notas aplicables', 30, 'media', 'Leer 20 paginas y escribir 3 ideas', 20, 300),
    (v_user, 'Resolucion de problemas', 'Pensamiento Estrategico', 'Algoritmos y entrevistas tecnicas', 20, 'media', 'Resolver 2 problemas de nivel medio', 20, -300),
    (v_user, 'Disciplina', 'Dominio de la Vida', 'Constancia y gestion de energia', 30, 'media', 'Mantener la racha diaria 7 dias', 300, 300);

  INSERT INTO public.skill_prerequisites (user_id, skill_id, prerequisite_id)
  SELECT v_user, child.id, parent.id
  FROM (VALUES
    ('FastAPI','Python'), ('SQL','Python'), ('PostgreSQL','SQL'), ('Testing','Python'),
    ('AWS','Networking'), ('CI/CD','AWS'), ('CI/CD','Testing'),
    ('Comunicacion','Ingles'), ('Resolucion de problemas','Python')
  ) AS p(child_name, parent_name)
  JOIN public.skills child ON child.user_id = v_user AND child.name = p.child_name
  JOIN public.skills parent ON parent.user_id = v_user AND parent.name = p.parent_name;

  -- Diarias
  INSERT INTO public.quests (user_id, name, description, quest_type, difficulty, category, xp_reward, duration_minutes, objectives, evidence_required, is_system) VALUES
    (v_user, 'Protocolo de despertar', 'Comienza el dia revisando tus misiones y prioridades.', 'daily', 'E', 'sistema', 30, 10, '[{"label":"Revisar misiones del dia"}]'::jsonb, NULL, true),
    (v_user, 'Entrenamiento de fuerza', 'Sesion de gimnasio registrada con series y peso.', 'daily', 'C', 'fisico', 80, 60, '[{"label":"Completar una sesion de entrenamiento"},{"label":"Registrar al menos 3 series"}]'::jsonb, 'Resumen de la sesion', true),
    (v_user, 'Inmersion tecnica', '60 minutos de codigo enfocado en tu meta backend.', 'daily', 'D', 'carrera', 70, 60, '[{"label":"60 min de practica Python/backend"}]'::jsonb, 'Nota de lo construido', true),
    (v_user, 'Practica de ingles', 'Speaking, escucha o vocabulario activo.', 'daily', 'D', 'idioma', 60, 30, '[{"label":"25 min de ingles activo"}]'::jsonb, NULL, true),
    (v_user, 'Lectura profunda', '20 paginas de un libro util con 3 ideas anotadas.', 'daily', 'E', 'conocimiento', 40, 25, '[{"label":"20 paginas leidas"},{"label":"3 ideas anotadas"}]'::jsonb, NULL, true),
    (v_user, 'Practica de piano', 'Sesion de teoria y tecnica al piano.', 'daily', 'E', 'creatividad', 40, 20, '[{"label":"15 min de practica"}]'::jsonb, NULL, true);

  -- Semanales
  INSERT INTO public.quests (user_id, name, description, quest_type, difficulty, category, xp_reward, duration_minutes, objectives, evidence_required, is_system) VALUES
    (v_user, 'Proyecto backend: hito semanal', 'Avanza tu proyecto principal una pieza concreta.', 'weekly', 'C', 'carrera', 250, 180, '[{"label":"Definir un hito"},{"label":"Entregar codigo funcionando"}]'::jsonb, 'Enlace o descripcion del avance', true),
    (v_user, 'Simulacro de entrevista', 'Una entrevista tecnica practica cronometrada.', 'weekly', 'B', 'carrera', 220, 90, '[{"label":"Resolver 3 problemas con tiempo limite"},{"label":"Grabar o anotar puntos de mejora"}]'::jsonb, 'Problemas resueltos', true),
    (v_user, 'Tres entrenamientos completos', 'Minimo de sesiones semanales de fuerza.', 'weekly', 'C', 'fisico', 200, 180, '[{"label":"Registrar 3 sesiones en la semana"}]'::jsonb, NULL, true);

  -- Principales
  INSERT INTO public.quests (user_id, name, description, quest_type, difficulty, category, xp_reward, duration_minutes, objectives, evidence_required, is_system) VALUES
    (v_user, 'MAIN: Portafolio profesional', 'Construir un portafolio con 2 proyectos backend desplegados.', 'main', 'A', 'carrera', 800, 1200, '[{"label":"Proyecto 1 desplegado y documentado"},{"label":"Proyecto 2 desplegado y documentado"},{"label":"CV y LinkedIn actualizados"}]'::jsonb, 'Enlaces a los proyectos', true),
    (v_user, 'MAIN: Ingles B2 certificado', 'Preparacion y superacion de una certificacion B2.', 'main', 'A', 'idioma', 900, 2400, '[{"label":"Evaluar nivel actual"},{"label":"Plan de estudio semanal"},{"label":"Rendir examen de certificacion"}]'::jsonb, 'Resultado de la certificacion', true);

  -- Secundarias
  INSERT INTO public.quests (user_id, name, description, quest_type, difficulty, category, xp_reward, duration_minutes, objectives, evidence_required, is_system) VALUES
    (v_user, 'Aprende un piano al 5%', 'Dominar una pieza sencilla completa.', 'side', 'D', 'creatividad', 180, 300, '[{"label":"Elegir una pieza inicial"},{"label":"Tocarla completa sin parar"}]'::jsonb, 'Video o nota de la sesion', true),
    (v_user, 'Un libro, tres ideas', 'Terminar un libro aplicable y destilar sus ideas.', 'side', 'C', 'conocimiento', 200, 400, '[{"label":"Terminar el libro"},{"label":"Escribir resumen accionable"}]'::jsonb, 'Resumen escrito', true);

  -- Exploracion
  INSERT INTO public.quests (user_id, name, description, quest_type, difficulty, category, xp_reward, duration_minutes, objectives, evidence_required, is_system) VALUES
    (v_user, '??? Zona desconocida', 'Una puerta al territorio inexplorado. El Sistema revelara la mision al aceptarla.', 'exploration', 'D', 'exploracion', 120, 45, '[{"label":"Aceptar la mision para revelar su contenido"}]'::jsonb, NULL, true);

  -- Jefe
  INSERT INTO public.quests (user_id, name, description, quest_type, difficulty, category, xp_reward, duration_minutes, objectives, evidence_required, is_system) VALUES
    (v_user, 'JEFE: La semana perfecta', 'Derrota al jefe de la constancia: 7 dias cumpliendo al menos una mision diaria.', 'boss', 'B', 'disciplina', 600, 0, '[{"label":"7 dias consecutivos con al menos 1 mision diaria"}]'::jsonb, 'Historial de racha', true),
    (v_user, 'JEFE: El maraton de codigo', '4 horas de programacion profunda en un solo dia.', 'boss', 'B', 'carrera', 550, 240, '[{"label":"4 horas de codigo enfocado en un dia"}]'::jsonb, 'Registro de sesion', true);

  -- Recuperacion
  INSERT INTO public.quests (user_id, name, description, quest_type, difficulty, category, xp_reward, duration_minutes, objectives, evidence_required, is_system) VALUES
    (v_user, 'Reinicio suave', 'Volviste tras una pausa. Sin castigos: retoma el ritmo con una accion minima.', 'recovery', 'E', 'sistema', 25, 10, '[{"label":"Elige UNA accion pequeña y hazla ahora"}]'::jsonb, NULL, true);

  -- Legendaria
  INSERT INTO public.quests (user_id, name, description, quest_type, difficulty, category, xp_reward, duration_minutes, objectives, evidence_required, is_system) VALUES
    (v_user, 'LEGendaria: El ascenso', 'Logra tu primer trabajo profesional como desarrollador backend. La mision que lo justifica todo.', 'legendary', 'S', 'carrera', 5000, 0, '[{"label":"Obtener y aceptar una oferta laboral backend"}]'::jsonb, 'Contrato firmado', true);

  INSERT INTO public.discoveries (user_id, name, description, rarity) VALUES
    (v_user, 'El despertar', 'Has aceptado el contrato con el Sistema. Tu evolucion comienza ahora.', 'legentario');

  PERFORM public.setup_starter_content(v_user);

END;
$$;

DROP FUNCTION public.handle_new_user();

REVOKE EXECUTE ON FUNCTION public.provision_player(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.provision_player(uuid) TO service_role;
