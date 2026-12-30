-- Phase 2: evidence-based mission verification. Additive only: existing rows are kept.

-- 1. Every mission says how it is verified and what counts as success.
ALTER TABLE public.quests
  ADD COLUMN verification_method text NOT NULL DEFAULT 'self_reported'
    CHECK (verification_method IN ('automatic', 'ai_evaluated', 'self_reported')),
  ADD COLUMN success_criteria jsonb NOT NULL DEFAULT '[]'::jsonb
    CHECK (jsonb_typeof(success_criteria) = 'array');

-- 2. Evidence the player submits: one row per attempt.
CREATE TABLE public.mission_evidence (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(user_id) ON DELETE CASCADE,
  quest_id uuid NOT NULL REFERENCES public.quests(id) ON DELETE CASCADE,
  period_key text NOT NULL,
  attempt int NOT NULL DEFAULT 1,
  content text NOT NULL,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'passed', 'failed')),
  created_at timestamptz NOT NULL DEFAULT now(),
  evaluated_at timestamptz
);
CREATE INDEX mission_evidence_user_idx ON public.mission_evidence (user_id, created_at DESC);
CREATE INDEX mission_evidence_quest_idx ON public.mission_evidence (quest_id, attempt DESC);
CREATE UNIQUE INDEX mission_evidence_one_pending ON public.mission_evidence (quest_id) WHERE status = 'pending';
GRANT SELECT ON public.mission_evidence TO authenticated;
GRANT ALL ON public.mission_evidence TO service_role;
ALTER TABLE public.mission_evidence ENABLE ROW LEVEL SECURITY;
CREATE POLICY "mission_evidence_select_own" ON public.mission_evidence FOR SELECT TO authenticated
  USING ((select auth.uid()) = user_id);

-- 3. The result of evaluating one piece of evidence, with the feedback given.
CREATE TABLE public.mission_evaluations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(user_id) ON DELETE CASCADE,
  quest_id uuid NOT NULL REFERENCES public.quests(id) ON DELETE CASCADE,
  evidence_id uuid NOT NULL UNIQUE REFERENCES public.mission_evidence(id) ON DELETE CASCADE,
  passed boolean NOT NULL,
  score int NOT NULL CHECK (score BETWEEN 0 AND 100),
  summary text NOT NULL,
  criteria jsonb NOT NULL DEFAULT '[]'::jsonb,
  correct jsonb NOT NULL DEFAULT '[]'::jsonb,
  incorrect jsonb NOT NULL DEFAULT '[]'::jsonb,
  improvements jsonb NOT NULL DEFAULT '[]'::jsonb,
  model text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX mission_evaluations_user_idx ON public.mission_evaluations (user_id, created_at DESC);
CREATE INDEX mission_evaluations_quest_idx ON public.mission_evaluations (quest_id);
GRANT SELECT ON public.mission_evaluations TO authenticated;
GRANT ALL ON public.mission_evaluations TO service_role;
ALTER TABLE public.mission_evaluations ENABLE ROW LEVEL SECURITY;
CREATE POLICY "mission_evaluations_select_own" ON public.mission_evaluations FOR SELECT TO authenticated
  USING ((select auth.uid()) = user_id);

-- 4. Each completion records how it was verified.
ALTER TABLE public.quest_completions
  ADD COLUMN verification text NOT NULL DEFAULT 'self_reported'
    CHECK (verification IN ('automatic', 'ai_evaluated', 'self_reported')),
  ADD COLUMN score int,
  ADD COLUMN evidence_id uuid REFERENCES public.mission_evidence(id) ON DELETE SET NULL;
CREATE INDEX quest_completions_evidence_idx ON public.quest_completions (evidence_id);

-- 5. Players cannot change how a mission is verified; a mission is automatic exactly when it has a record to check.
CREATE OR REPLACE FUNCTION public.guard_quest_write() RETURNS trigger
LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
  IF current_user IN ('authenticated', 'anon') THEN
    NEW.duration_minutes := least(greatest(NEW.duration_minutes, 0), 10000);
    IF TG_OP = 'INSERT' THEN
      NEW.is_system := false; NEW.source := 'player'; NEW.requirement := NULL; NEW.progress := '{}'::jsonb;
      NEW.accepted_at := now(); NEW.rationale := NULL;
      NEW.xp_reward := public.quest_reward(NEW.quest_type, NEW.difficulty);
      IF jsonb_array_length(NEW.success_criteria) > 8 THEN NEW.success_criteria := '[]'::jsonb; END IF;
    ELSE
      NEW.is_system := OLD.is_system; NEW.source := OLD.source; NEW.requirement := OLD.requirement;
      NEW.progress := OLD.progress; NEW.accepted_at := OLD.accepted_at; NEW.rationale := OLD.rationale;
      NEW.xp_reward := OLD.xp_reward;
      NEW.verification_method := OLD.verification_method; NEW.success_criteria := OLD.success_criteria;
      IF OLD.verification_method = 'ai_evaluated' THEN
        NEW.name := OLD.name; NEW.description := OLD.description; NEW.objectives := OLD.objectives;
        NEW.evidence_required := OLD.evidence_required;
      END IF;
      IF OLD.source <> 'player' THEN
        NEW.quest_type := OLD.quest_type; NEW.difficulty := OLD.difficulty;
      ELSIF NEW.quest_type <> OLD.quest_type OR NEW.difficulty <> OLD.difficulty THEN
        NEW.xp_reward := public.quest_reward(NEW.quest_type, NEW.difficulty);
      END IF;
      NEW.updated_at := now();
    END IF;
  END IF;
  IF COALESCE(NEW.requirement ? 'metric', false) THEN
    NEW.verification_method := 'automatic';
  ELSIF NEW.verification_method = 'automatic' THEN
    NEW.verification_method := 'self_reported';
  END IF;
  RETURN NEW;
END;
$$;

-- Existing missions and completions get the method they already behaved as.
UPDATE public.quests SET verification_method = 'automatic' WHERE COALESCE(requirement ? 'metric', false);
UPDATE public.quests SET verification_method = 'ai_evaluated'
  WHERE source = 'ai' AND evidence_required IS NOT NULL AND NOT COALESCE(requirement ? 'metric', false);
UPDATE public.quest_completions c SET verification = 'automatic'
  FROM public.quests q WHERE q.id = c.quest_id AND COALESCE(q.requirement ? 'metric', false);

-- 6. The one place a completion and its reward are written.
CREATE FUNCTION public.finish_quest(p_quest public.quests, p_period text, p_evidence text, p_verification text,
  p_score int, p_evidence_id uuid) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE v_user uuid := p_quest.user_id; v_xp int := p_quest.xp_reward;
BEGIN
  IF p_quest.quest_type = 'daily' THEN
    v_xp := round(v_xp * (public.player_intensity(v_user) ->> 'xp_factor')::numeric)::int;
  END IF;
  INSERT INTO public.quest_completions (user_id, quest_id, xp_granted, evidence, period_key, verification, score, evidence_id)
    VALUES (v_user, p_quest.id, v_xp, left(btrim(p_evidence), 2000), p_period, p_verification, p_score, p_evidence_id);
  PERFORM public.grant_xp(v_user, v_xp, 'mision', p_quest.name, public.category_attribute(p_quest.category));
  IF p_quest.skill_id IS NOT NULL THEN
    UPDATE public.skills SET last_practice_date = public.player_today(v_user), updated_at = now()
      WHERE id = p_quest.skill_id AND user_id = v_user;
  END IF;
  IF p_quest.is_system AND p_quest.quest_type = 'exploration' THEN
    INSERT INTO public.quests (user_id, name, description, quest_type, difficulty, category, xp_reward, duration_minutes,
      objectives, is_system, source, requirement)
    VALUES (v_user, '??? Zona desconocida', 'Una puerta al territorio inexplorado. El Sistema revelará la misión al aceptarla.',
      'exploration', 'D', 'exploracion', public.quest_reward('exploration', 'D'), 45,
      '[]'::jsonb, true, 'system', '{"reveal": true}'::jsonb);
  END IF;
END;
$$;
REVOKE ALL ON FUNCTION public.finish_quest(public.quests, text, text, text, int, uuid) FROM PUBLIC, anon, authenticated;

-- 7. Completing by hand: only for missions checked against records or reported by the player.
CREATE OR REPLACE FUNCTION public.complete_quest(p_quest_id uuid, p_evidence text DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  v_user uuid; v_before int; v_quest public.quests; v_period text;
BEGIN
  SELECT o_user, o_before INTO v_user, v_before FROM public.begin_progress();
  SELECT * INTO v_quest FROM public.quests WHERE id = p_quest_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'Mision no encontrada'; END IF;
  IF v_quest.user_id <> v_user THEN RAISE EXCEPTION 'No autorizado'; END IF;
  IF NOT v_quest.active THEN RAISE EXCEPTION 'Mision inactiva'; END IF;
  IF v_quest.accepted_at IS NULL THEN RAISE EXCEPTION 'Mision sin aceptar'; END IF;
  IF v_quest.verification_method = 'ai_evaluated' THEN RAISE EXCEPTION 'Requiere evaluacion'; END IF;

  v_period := public.quest_period(v_quest.quest_type, public.player_today(v_user));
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

  PERFORM public.finish_quest(v_quest, v_period, p_evidence, v_quest.verification_method, NULL, NULL);
  RETURN public.progress_result(v_user, v_before, jsonb_build_object('quest_name', v_quest.name));
END;
$$;

-- 8. The player hands in evidence for an AI-evaluated mission. Nothing is awarded here.
CREATE FUNCTION public.submit_mission_evidence(p_quest_id uuid, p_content text) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE v_user uuid := auth.uid(); v_quest public.quests; v_today date; v_period text;
  v_content text := btrim(COALESCE(p_content, '')); v_id uuid; v_attempt int; v_used int;
BEGIN
  IF v_user IS NULL THEN RAISE EXCEPTION 'No autenticado'; END IF;
  SELECT * INTO v_quest FROM public.quests WHERE id = p_quest_id AND user_id = v_user FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Mision no encontrada'; END IF;
  IF NOT v_quest.active OR v_quest.accepted_at IS NULL THEN RAISE EXCEPTION 'Mision inactiva'; END IF;
  IF v_quest.verification_method <> 'ai_evaluated' THEN RAISE EXCEPTION 'Mision sin evaluacion'; END IF;
  IF char_length(v_content) < 20 THEN RAISE EXCEPTION 'Evidencia insuficiente'; END IF;
  v_today := public.player_today(v_user);
  v_period := public.quest_period(v_quest.quest_type, v_today);
  IF EXISTS (SELECT 1 FROM public.quest_completions
      WHERE quest_id = p_quest_id AND user_id = v_user AND period_key = v_period) THEN
    RAISE EXCEPTION 'Mision ya completada en este periodo';
  END IF;
  -- Up to five evaluated attempts per mission and day.
  SELECT count(*) INTO v_used FROM public.mission_evidence
    WHERE quest_id = p_quest_id AND status <> 'pending'
      AND (evaluated_at AT TIME ZONE public.player_tz(v_user))::date = v_today;
  IF v_used >= 5 THEN RAISE EXCEPTION 'Limite de intentos'; END IF;
  -- Evidence still waiting for an evaluation is replaced instead of counting as another attempt.
  SELECT id, attempt INTO v_id, v_attempt FROM public.mission_evidence
    WHERE quest_id = p_quest_id AND status = 'pending';
  IF FOUND THEN
    UPDATE public.mission_evidence SET content = left(v_content, 6000), period_key = v_period, created_at = now()
      WHERE id = v_id;
  ELSE
    SELECT COALESCE(max(attempt), 0) + 1 INTO v_attempt FROM public.mission_evidence WHERE quest_id = p_quest_id;
    INSERT INTO public.mission_evidence (user_id, quest_id, period_key, attempt, content)
      VALUES (v_user, p_quest_id, v_period, v_attempt, left(v_content, 6000)) RETURNING id INTO v_id;
  END IF;
  RETURN jsonb_build_object('evidence_id', v_id, 'attempt', v_attempt, 'attempts_left', 4 - v_used);
END;
$$;
REVOKE ALL ON FUNCTION public.submit_mission_evidence(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.submit_mission_evidence(uuid, text) TO authenticated;

-- 9. The server stores the evaluation and, only when it passed, completes the mission and awards its XP.
CREATE FUNCTION public.record_mission_evaluation(p_evidence_id uuid, p_user uuid, p_passed boolean, p_score int,
  p_summary text, p_criteria jsonb, p_correct jsonb, p_incorrect jsonb, p_improvements jsonb, p_model text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE v_ev public.mission_evidence; v_quest public.quests; v_before int;
  v_score int := least(greatest(COALESCE(p_score, 0), 0), 100); v_passed boolean;
BEGIN
  PERFORM pg_advisory_xact_lock(hashtextextended(p_user::text, 0));
  SELECT * INTO v_ev FROM public.mission_evidence WHERE id = p_evidence_id AND user_id = p_user FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Evidencia no encontrada'; END IF;
  IF v_ev.status <> 'pending' THEN RAISE EXCEPTION 'Evidencia ya evaluada'; END IF;
  SELECT * INTO v_quest FROM public.quests WHERE id = v_ev.quest_id AND user_id = p_user;
  IF NOT FOUND THEN RAISE EXCEPTION 'Mision no encontrada'; END IF;
  v_passed := COALESCE(p_passed, false) AND v_score >= 70;
  IF v_passed AND EXISTS (SELECT 1 FROM public.quest_completions
      WHERE quest_id = v_quest.id AND user_id = p_user AND period_key = v_ev.period_key) THEN
    RAISE EXCEPTION 'Mision ya completada en este periodo';
  END IF;
  SELECT COALESCE(sum(amount), 0)::int INTO v_before FROM public.xp_transactions WHERE user_id = p_user;

  INSERT INTO public.mission_evaluations (user_id, quest_id, evidence_id, passed, score, summary, criteria, correct,
    incorrect, improvements, model)
  VALUES (p_user, v_quest.id, p_evidence_id, v_passed, v_score, left(p_summary, 2000), COALESCE(p_criteria, '[]'::jsonb),
    COALESCE(p_correct, '[]'::jsonb), COALESCE(p_incorrect, '[]'::jsonb), COALESCE(p_improvements, '[]'::jsonb), p_model);
  UPDATE public.mission_evidence SET status = CASE WHEN v_passed THEN 'passed' ELSE 'failed' END, evaluated_at = now()
    WHERE id = p_evidence_id;
  IF v_passed THEN
    PERFORM public.finish_quest(v_quest, v_ev.period_key, v_ev.content, 'ai_evaluated', v_score, p_evidence_id);
  END IF;
  RETURN public.progress_result(p_user, v_before,
    jsonb_build_object('quest_name', v_quest.name, 'passed', v_passed, 'score', v_score));
END;
$$;
REVOKE ALL ON FUNCTION public.record_mission_evaluation(uuid, uuid, boolean, int, text, jsonb, jsonb, jsonb, jsonb, text)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.record_mission_evaluation(uuid, uuid, boolean, int, text, jsonb, jsonb, jsonb, jsonb, text)
  TO service_role;

-- 10. Accepting a Game Master mission keeps the verification it proposed.
CREATE OR REPLACE FUNCTION public.resolve_recommendation(p_id uuid, p_action text, p_days int DEFAULT 3)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE v_user uuid := auth.uid(); v_rec public.ai_recommendations; v_p jsonb; v_created uuid; v_skill uuid; v_kind text; v_method text := 'self_reported'; v_req jsonb; v_criteria jsonb := '[]'::jsonb;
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
    -- How the mission will be verified: records, an AI evaluation of written evidence, or the player's word.
    IF v_p ->> 'verification_method' = 'automatic'
        AND v_p ->> 'metric' IN ('sets_today', 'workouts_week', 'learning_minutes_today')
        AND COALESCE(v_p ->> 'target', '') ~ '^[1-9][0-9]{0,5}$' THEN
      v_method := 'automatic';
      v_req := jsonb_build_object('metric', v_p ->> 'metric', 'target', (v_p ->> 'target')::int);
    ELSIF v_p ->> 'verification_method' = 'ai_evaluated' THEN
      v_method := 'ai_evaluated';
    END IF;
    IF jsonb_typeof(v_p -> 'success_criteria') = 'array' THEN
      SELECT COALESCE(jsonb_agg(left(s, 300)), '[]'::jsonb) INTO v_criteria
        FROM (SELECT s FROM jsonb_array_elements_text(v_p -> 'success_criteria') s LIMIT 6) c;
    END IF;
    INSERT INTO public.quests (user_id, name, description, quest_type, difficulty, category, xp_reward, duration_minutes,
      objectives, evidence_required, source, accepted_at, rationale, skill_id,
      requirement, verification_method, success_criteria)
    VALUES (v_user, left(v_p ->> 'name', 120), left(v_p ->> 'description', 600), v_p ->> 'quest_type', v_p ->> 'difficulty',
      COALESCE(v_p ->> 'category', 'general'), public.quest_reward(v_p ->> 'quest_type', v_p ->> 'difficulty'),
      least(greatest((v_p ->> 'duration_minutes')::int, 5), 1200),
      (SELECT COALESCE(jsonb_agg(jsonb_build_object('label', left(s, 200))), '[]'::jsonb)
         FROM jsonb_array_elements_text(COALESCE(v_p -> 'objectives', '[]'::jsonb)) s),
      NULLIF(left(v_p ->> 'evidence_required', 200), ''), 'ai', now(), v_rec.reason, v_skill,
      v_req, v_method, v_criteria)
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
