-- Phase 2 integrity hardening. Additive and safe to apply after 0002_skill_progression.

-- Direct client writes may create only self-reported missions with no AI-authored criteria.
CREATE OR REPLACE FUNCTION public.guard_quest_write() RETURNS trigger
LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
  IF current_user IN ('authenticated', 'anon') THEN
    NEW.duration_minutes := least(greatest(NEW.duration_minutes, 0), 10000);
    IF TG_OP = 'INSERT' THEN
      NEW.is_system := false;
      NEW.source := 'player';
      NEW.requirement := NULL;
      NEW.progress := '{}'::jsonb;
      NEW.accepted_at := now();
      NEW.rationale := NULL;
      NEW.xp_reward := public.quest_reward(NEW.quest_type, NEW.difficulty);
      NEW.verification_method := 'self_reported';
      NEW.success_criteria := '[]'::jsonb;
    ELSE
      NEW.is_system := OLD.is_system;
      NEW.source := OLD.source;
      NEW.requirement := OLD.requirement;
      NEW.progress := OLD.progress;
      NEW.accepted_at := OLD.accepted_at;
      NEW.rationale := OLD.rationale;
      NEW.xp_reward := OLD.xp_reward;
      NEW.verification_method := OLD.verification_method;
      NEW.success_criteria := OLD.success_criteria;
      IF OLD.verification_method = 'ai_evaluated' THEN
        NEW.name := OLD.name;
        NEW.description := OLD.description;
        NEW.objectives := OLD.objectives;
        NEW.evidence_required := OLD.evidence_required;
      END IF;
      IF OLD.source <> 'player' THEN
        NEW.quest_type := OLD.quest_type;
        NEW.difficulty := OLD.difficulty;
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

-- A single database row per player and endpoint gives atomic rolling-window quotas across instances.
CREATE TABLE public.game_master_rate_limits (
  user_id uuid NOT NULL REFERENCES public.profiles(user_id) ON DELETE CASCADE,
  endpoint text NOT NULL CHECK (endpoint IN ('mission_proposals', 'evolution_report')),
  window_started_at timestamptz NOT NULL,
  request_count int NOT NULL DEFAULT 0 CHECK (request_count BETWEEN 0 AND 3),
  PRIMARY KEY (user_id, endpoint)
);
ALTER TABLE public.game_master_rate_limits ENABLE ROW LEVEL SECURITY;
GRANT ALL ON public.game_master_rate_limits TO service_role;

CREATE OR REPLACE FUNCTION public.guard_ai_recommendation_write() RETURNS trigger
LANGUAGE plpgsql SET search_path = '' AS $$
DECLARE v_action text; v_skill_id uuid; v_target public.skills;
BEGIN
  IF current_user IN ('authenticated', 'anon') THEN
    NEW.id := OLD.id;
    NEW.user_id := OLD.user_id;
    NEW.rec_type := OLD.rec_type;
    NEW.payload := OLD.payload;
    NEW.reason := OLD.reason;
    NEW.created_at := OLD.created_at;
    NEW.status := OLD.status;
    NEW.snoozed_until := OLD.snoozed_until;
  END IF;
  IF TG_OP = 'UPDATE' AND OLD.rec_type = 'skill' AND NEW.status = 'aceptado' AND OLD.status <> 'aceptado' THEN
    v_action := COALESCE(OLD.payload ->> 'proposal_type', 'new_skill');
    IF v_action = 'new_skill' THEN
      SELECT s.id INTO v_skill_id FROM public.skills s
      WHERE s.user_id = OLD.user_id AND lower(s.name) = lower(OLD.payload ->> 'name')
        AND s.origin = 'ai' AND s.unlocked_at IS NULL
        AND EXISTS (SELECT 1 FROM public.skill_prerequisites p
          WHERE p.user_id = s.user_id AND p.skill_id = s.id)
      LIMIT 1;
      IF v_skill_id IS NULL THEN RAISE EXCEPTION 'La propuesta requiere una habilidad AI bloqueada y conectada'; END IF;
    ELSIF v_action = 'upgrade' THEN
      SELECT s.* INTO v_target FROM public.skills s
      WHERE s.user_id = OLD.user_id AND lower(s.name) = lower(OLD.payload ->> 'target_skill')
      FOR UPDATE;
      IF NOT FOUND OR v_target.skill_level >= v_target.max_level THEN
        RAISE EXCEPTION 'La propuesta no creó una mejora de habilidad válida';
      END IF;
    ELSE
      RAISE EXCEPTION 'Tipo de recomendación de habilidad no válido';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

CREATE FUNCTION public.consume_game_master_rate_limit(p_endpoint text) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  v_user uuid := auth.uid();
  v_limit int;
  v_started timestamptz;
  v_count int;
  v_reset timestamptz;
BEGIN
  IF v_user IS NULL THEN RAISE EXCEPTION 'No autenticado'; END IF;
  IF p_endpoint = 'mission_proposals' THEN
    v_limit := 3;
  ELSIF p_endpoint = 'evolution_report' THEN
    v_limit := 1;
  ELSE
    RAISE EXCEPTION 'Endpoint no válido';
  END IF;

  INSERT INTO public.game_master_rate_limits (user_id, endpoint, window_started_at, request_count)
    VALUES (v_user, p_endpoint, now(), 0)
    ON CONFLICT (user_id, endpoint) DO NOTHING;
  SELECT window_started_at, request_count INTO v_started, v_count
    FROM public.game_master_rate_limits
    WHERE user_id = v_user AND endpoint = p_endpoint
    FOR UPDATE;

  IF v_started <= now() - interval '24 hours' THEN
    v_started := now();
    v_count := 0;
  END IF;
  v_reset := v_started + interval '24 hours';
  IF v_count >= v_limit THEN
    RETURN jsonb_build_object('allowed', false, 'limit', v_limit, 'remaining', 0, 'reset_at', v_reset);
  END IF;
  v_count := v_count + 1;
  UPDATE public.game_master_rate_limits
    SET window_started_at = v_started, request_count = v_count
    WHERE user_id = v_user AND endpoint = p_endpoint;
  RETURN jsonb_build_object('allowed', true, 'limit', v_limit, 'remaining', v_limit - v_count, 'reset_at', v_reset);
END;
$$;
REVOKE ALL ON FUNCTION public.consume_game_master_rate_limit(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.consume_game_master_rate_limit(text) TO authenticated;

-- Unlock sync is parameterized internally so every XP writer, including privileged mission evaluation,
-- can update progression without depending on auth.uid() inside a service-role request.
CREATE OR REPLACE FUNCTION public.sync_skill_unlocks_for_user(p_user uuid) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  v_xp int;
  v_level int;
  v_attrs public.player_attributes;
  v_skill public.skills;
  v_unlocked jsonb := '[]'::jsonb;
  v_changed boolean;
BEGIN
  IF p_user IS NULL THEN RAISE EXCEPTION 'Jugador no válido'; END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended(p_user::text, 0));
  SELECT COALESCE(sum(amount), 0)::int INTO v_xp FROM public.xp_transactions WHERE user_id = p_user;
  v_level := public.xp_level(v_xp);
  SELECT * INTO v_attrs FROM public.player_attributes WHERE user_id = p_user;
  LOOP
    v_changed := false;
    FOR v_skill IN
      SELECT * FROM public.skills WHERE user_id = p_user AND unlocked_at IS NULL FOR UPDATE
    LOOP
      IF v_level < v_skill.unlock_level OR v_xp < v_skill.unlock_xp THEN CONTINUE; END IF;
      IF v_skill.unlock_attribute IS NOT NULL
        AND COALESCE((to_jsonb(v_attrs) ->> v_skill.unlock_attribute)::int, 0) < v_skill.unlock_attribute_value THEN
        CONTINUE;
      END IF;
      IF EXISTS (
        SELECT 1
        FROM public.skill_prerequisites AS p
        JOIN public.skills AS parent ON parent.id = p.prerequisite_id
        WHERE p.skill_id = v_skill.id AND p.user_id = p_user
          AND (parent.unlocked_at IS NULL OR parent.mastery < v_skill.prerequisite_mastery)
      ) THEN CONTINUE; END IF;
      UPDATE public.skills SET unlocked_at = now(), updated_at = now() WHERE id = v_skill.id;
      v_unlocked := v_unlocked || jsonb_build_array(v_skill.id);
      v_changed := true;
    END LOOP;
    EXIT WHEN NOT v_changed;
  END LOOP;
  RETURN jsonb_build_object('unlocked', v_unlocked, 'count', jsonb_array_length(v_unlocked));
END;
$$;
REVOKE ALL ON FUNCTION public.sync_skill_unlocks_for_user(uuid) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.sync_skill_unlocks() RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE v_user uuid; v_before int;
BEGIN
  SELECT o_user, o_before INTO v_user, v_before FROM public.begin_progress();
  RETURN public.sync_skill_unlocks_for_user(v_user);
END;
$$;
REVOKE ALL ON FUNCTION public.sync_skill_unlocks() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.sync_skill_unlocks() TO authenticated;

-- XP is recorded only by trusted database functions; every XP change now syncs skills automatically.
CREATE OR REPLACE FUNCTION public.grant_xp(
  p_user uuid, p_amount int, p_source text, p_description text, p_attribute text
) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE v_today date := public.player_today(p_user);
BEGIN
  IF p_user IS NULL THEN RAISE EXCEPTION 'Jugador no válido'; END IF;
  IF p_amount IS NULL OR p_amount < 0 THEN RAISE EXCEPTION 'Cantidad de XP no válida'; END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended(p_user::text, 0));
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
  PERFORM public.sync_skill_unlocks_for_user(p_user);
END;
$$;
REVOKE ALL ON FUNCTION public.grant_xp(uuid, int, text, text, text) FROM PUBLIC, anon, authenticated;

-- Keep the legacy privileged XP function's existing behavior, but also synchronize skill unlocks.
CREATE OR REPLACE FUNCTION public.award_xp(p_amount int, p_source text, p_description text DEFAULT NULL)
RETURNS int LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE v_user uuid := auth.uid(); v_today date;
BEGIN
  IF v_user IS NULL THEN RAISE EXCEPTION 'No autenticado'; END IF;
  IF p_amount IS NULL OR p_amount <= 0 OR p_amount > 500 THEN RAISE EXCEPTION 'Cantidad de XP no válida'; END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended(v_user::text, 0));
  INSERT INTO public.xp_transactions (user_id, amount, source, description)
    VALUES (v_user, p_amount, p_source, p_description);
  v_today := public.player_today(v_user);
  UPDATE public.player_attributes
    SET streak_days = CASE
          WHEN last_activity_date >= v_today THEN GREATEST(streak_days, 1)
          WHEN last_activity_date = v_today - 1 THEN streak_days + 1
          ELSE 1 END,
        last_activity_date = v_today, updated_at = now()
    WHERE user_id = v_user;
  PERFORM public.sync_skill_unlocks_for_user(v_user);
  RETURN p_amount;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.award_xp(int, text, text) FROM PUBLIC, anon, authenticated;

-- Replace the mutable pending-evidence path with row locking, bounded input, and an expected-content check.
CREATE OR REPLACE FUNCTION public.submit_mission_evidence(p_quest_id uuid, p_content text) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  v_user uuid := auth.uid();
  v_quest public.quests;
  v_today date;
  v_period text;
  v_content text := btrim(COALESCE(p_content, ''));
  v_id uuid;
  v_attempt int;
  v_used int;
BEGIN
  IF v_user IS NULL THEN RAISE EXCEPTION 'No autenticado'; END IF;
  IF char_length(v_content) < 20 OR char_length(v_content) > 6000 THEN RAISE EXCEPTION 'Evidencia no válida'; END IF;
  SELECT * INTO v_quest FROM public.quests WHERE id = p_quest_id AND user_id = v_user FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Mision no encontrada'; END IF;
  IF NOT v_quest.active OR v_quest.accepted_at IS NULL THEN RAISE EXCEPTION 'Mision inactiva'; END IF;
  IF v_quest.verification_method <> 'ai_evaluated' THEN RAISE EXCEPTION 'Mision sin evaluacion'; END IF;
  v_today := public.player_today(v_user);
  v_period := public.quest_period(v_quest.quest_type, v_today);
  IF EXISTS (SELECT 1 FROM public.quest_completions
      WHERE quest_id = p_quest_id AND user_id = v_user AND period_key = v_period) THEN
    RAISE EXCEPTION 'Mision ya completada en este periodo';
  END IF;
  SELECT count(*) INTO v_used FROM public.mission_evidence
    WHERE quest_id = p_quest_id AND status <> 'pending'
      AND (evaluated_at AT TIME ZONE public.player_tz(v_user))::date = v_today;
  IF v_used >= 5 THEN RAISE EXCEPTION 'Limite de intentos'; END IF;
  SELECT id, attempt INTO v_id, v_attempt FROM public.mission_evidence
    WHERE quest_id = p_quest_id AND status = 'pending' FOR UPDATE;
  IF FOUND THEN
    UPDATE public.mission_evidence SET content = v_content, period_key = v_period, created_at = now()
      WHERE id = v_id;
  ELSE
    SELECT COALESCE(max(attempt), 0) + 1 INTO v_attempt
      FROM public.mission_evidence WHERE quest_id = p_quest_id;
    INSERT INTO public.mission_evidence (user_id, quest_id, period_key, attempt, content)
      VALUES (v_user, p_quest_id, v_period, v_attempt, v_content) RETURNING id INTO v_id;
  END IF;
  RETURN jsonb_build_object('evidence_id', v_id, 'attempt', v_attempt, 'attempts_left', 4 - v_used);
END;
$$;
REVOKE ALL ON FUNCTION public.submit_mission_evidence(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.submit_mission_evidence(uuid, text) TO authenticated;

DROP FUNCTION public.record_mission_evaluation(uuid, uuid, boolean, int, text, jsonb, jsonb, jsonb, jsonb, text);
CREATE FUNCTION public.record_mission_evaluation(
  p_evidence_id uuid, p_user uuid, p_evidence_content text, p_passed boolean, p_score int,
  p_summary text, p_criteria jsonb, p_correct jsonb, p_incorrect jsonb, p_improvements jsonb, p_model text
) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  v_ev public.mission_evidence;
  v_quest public.quests;
  v_before int;
  v_score int := least(greatest(COALESCE(p_score, 0), 0), 100);
  v_passed boolean;
BEGIN
  IF p_user IS NULL THEN RAISE EXCEPTION 'Jugador no válido'; END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended(p_user::text, 0));
  SELECT * INTO v_ev FROM public.mission_evidence
    WHERE id = p_evidence_id AND user_id = p_user;
  IF NOT FOUND THEN RAISE EXCEPTION 'Evidencia no encontrada'; END IF;
  SELECT * INTO v_quest FROM public.quests WHERE id = v_ev.quest_id AND user_id = p_user FOR UPDATE;
  IF NOT FOUND OR v_quest.verification_method <> 'ai_evaluated' THEN RAISE EXCEPTION 'Mision no válida'; END IF;
  SELECT * INTO v_ev FROM public.mission_evidence
    WHERE id = p_evidence_id AND user_id = p_user FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Evidencia no encontrada'; END IF;
  IF v_ev.status <> 'pending' THEN RAISE EXCEPTION 'Evidencia ya evaluada'; END IF;
  IF v_ev.content IS DISTINCT FROM p_evidence_content THEN RAISE EXCEPTION 'La evidencia cambió durante la evaluación'; END IF;
  v_passed := COALESCE(p_passed, false) AND v_score >= 70;
  IF v_passed AND EXISTS (SELECT 1 FROM public.quest_completions
      WHERE quest_id = v_quest.id AND user_id = p_user AND period_key = v_ev.period_key) THEN
    RAISE EXCEPTION 'Mision ya completada en este periodo';
  END IF;
  SELECT COALESCE(sum(amount), 0)::int INTO v_before FROM public.xp_transactions WHERE user_id = p_user;
  INSERT INTO public.mission_evaluations (user_id, quest_id, evidence_id, passed, score, summary, criteria,
    correct, incorrect, improvements, model)
  VALUES (p_user, v_quest.id, p_evidence_id, v_passed, v_score, left(p_summary, 2000),
    COALESCE(p_criteria, '[]'::jsonb), COALESCE(p_correct, '[]'::jsonb), COALESCE(p_incorrect, '[]'::jsonb),
    COALESCE(p_improvements, '[]'::jsonb), p_model);
  UPDATE public.mission_evidence
    SET status = CASE WHEN v_passed THEN 'passed' ELSE 'failed' END, evaluated_at = now()
    WHERE id = p_evidence_id;
  IF v_passed THEN
    PERFORM public.finish_quest(v_quest, v_ev.period_key, v_ev.content, 'ai_evaluated', v_score, p_evidence_id);
  END IF;
  RETURN public.progress_result(p_user, v_before,
    jsonb_build_object('quest_name', v_quest.name, 'passed', v_passed, 'score', v_score));
END;
$$;
REVOKE ALL ON FUNCTION public.record_mission_evaluation(uuid, uuid, text, boolean, int, text, jsonb, jsonb, jsonb, jsonb, text)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.record_mission_evaluation(uuid, uuid, text, boolean, int, text, jsonb, jsonb, jsonb, jsonb, text)
  TO service_role;

-- Re-run after attaching AI-created skills to their validated parent node.
CREATE OR REPLACE FUNCTION public.sync_skill_unlocks_after_prerequisite() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  PERFORM public.sync_skill_unlocks_for_user(NEW.user_id);
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.sync_skill_unlocks_after_prerequisite() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER skill_prerequisites_sync_unlocks
  AFTER INSERT ON public.skill_prerequisites
  FOR EACH ROW EXECUTE FUNCTION public.sync_skill_unlocks_after_prerequisite();
