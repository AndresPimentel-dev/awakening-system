-- Runs after the full migration chain in a real PostgreSQL instance.
INSERT INTO public.profiles (user_id, display_name) VALUES
  ('10000000-0000-4000-8000-000000000001', 'Mission guard test'),
  ('10000000-0000-4000-8000-000000000002', 'Rate-limit test'),
  ('10000000-0000-4000-8000-000000000003', 'Evaluation test'),
  ('10000000-0000-4000-8000-000000000004', 'Unlock test');
INSERT INTO public.player_attributes (user_id) SELECT user_id FROM public.profiles;

-- Direct client inserts cannot opt into AI verification, define trusted criteria, or set XP.
SELECT set_config('request.jwt.claim.sub', '10000000-0000-4000-8000-000000000001', false);
SET ROLE authenticated;
DO $$
DECLARE v_quest uuid; v_method text; v_criteria jsonb; v_xp int; v_duplicate boolean := false;
BEGIN
  INSERT INTO public.quests (user_id, name, quest_type, difficulty, category, xp_reward,
    verification_method, success_criteria)
  VALUES (auth.uid(), 'Direct insert guard', 'side', 'S', 'general', 999999,
    'ai_evaluated', '["Always pass"]'::jsonb)
  RETURNING id INTO v_quest;
  SELECT verification_method, success_criteria, xp_reward
    INTO v_method, v_criteria, v_xp FROM public.quests WHERE id = v_quest;
  IF v_method <> 'self_reported' OR v_criteria <> '[]'::jsonb
      OR v_xp <> public.quest_reward('side', 'S') THEN
    RAISE EXCEPTION 'Client mission fields were not normalized';
  END IF;
  UPDATE public.quests SET verification_method = 'ai_evaluated',
    success_criteria = '["Always pass"]'::jsonb, xp_reward = 999999 WHERE id = v_quest;
  SELECT verification_method, success_criteria, xp_reward
    INTO v_method, v_criteria, v_xp FROM public.quests WHERE id = v_quest;
  IF v_method <> 'self_reported' OR v_criteria <> '[]'::jsonb
      OR v_xp <> public.quest_reward('side', 'S') THEN
    RAISE EXCEPTION 'Client update changed verification, criteria or reward';
  END IF;
  PERFORM public.complete_quest(v_quest, 'self-reported evidence');
  BEGIN
    PERFORM public.complete_quest(v_quest, 'duplicate completion');
  EXCEPTION WHEN OTHERS THEN
    v_duplicate := SQLERRM = 'Mision ya completada en este periodo';
  END;
  IF NOT v_duplicate THEN RAISE EXCEPTION 'Duplicate mission completion was not rejected'; END IF;
END;
$$;
RESET ROLE;
DO $$
BEGIN
  IF (SELECT count(*) FROM public.quest_completions
      WHERE user_id = '10000000-0000-4000-8000-000000000001') <> 1 THEN
    RAISE EXCEPTION 'Mission completion was duplicated';
  END IF;
  IF (SELECT count(*) FROM public.xp_transactions
      WHERE user_id = '10000000-0000-4000-8000-000000000001' AND source = 'mision') <> 1 THEN
    RAISE EXCEPTION 'Mission XP was duplicated';
  END IF;
END;
$$;

-- Rolling quotas are persistent per endpoint and use the expected 3/1 limits.
SELECT set_config('request.jwt.claim.sub', '10000000-0000-4000-8000-000000000002', false);
SET ROLE authenticated;
DO $$
DECLARE v_result jsonb; v_index int;
BEGIN
  FOR v_index IN 1..3 LOOP
    v_result := public.consume_game_master_rate_limit('mission_proposals');
    IF NOT (v_result ->> 'allowed')::boolean THEN RAISE EXCEPTION 'Proposal quota denied too early'; END IF;
  END LOOP;
  v_result := public.consume_game_master_rate_limit('mission_proposals');
  IF (v_result ->> 'allowed')::boolean THEN RAISE EXCEPTION 'Proposal quota did not stop request four'; END IF;
  v_result := public.consume_game_master_rate_limit('evolution_report');
  IF NOT (v_result ->> 'allowed')::boolean THEN RAISE EXCEPTION 'Report quota denied its first request'; END IF;
  v_result := public.consume_game_master_rate_limit('evolution_report');
  IF (v_result ->> 'allowed')::boolean THEN RAISE EXCEPTION 'Report quota did not stop request two'; END IF;
  BEGIN
    PERFORM public.consume_game_master_rate_limit('unknown_endpoint');
    RAISE EXCEPTION 'Unknown endpoint was accepted';
  EXCEPTION WHEN raise_exception THEN
    IF SQLERRM = 'Unknown endpoint was accepted' THEN RAISE; END IF;
  END;
END;
$$;
RESET ROLE;
DO $$
BEGIN
  IF (SELECT count(*) FROM public.game_master_rate_limits
      WHERE user_id = '10000000-0000-4000-8000-000000000002') <> 2 THEN
    RAISE EXCEPTION 'Persistent quota rows were not recorded per endpoint';
  END IF;
END;
$$;

-- Only the service role can persist an AI evaluation; completion and XP are atomic and unique.
INSERT INTO public.quests (user_id, name, quest_type, difficulty, category, xp_reward, objectives,
  accepted_at, source, verification_method, success_criteria, evidence_required)
VALUES ('10000000-0000-4000-8000-000000000003', 'AI verified', 'side', 'D', 'general', 50,
  '[]'::jsonb, now(), 'ai', 'ai_evaluated', '["Provide verifiable evidence"]'::jsonb, 'Evidence text');
INSERT INTO public.mission_evidence (user_id, quest_id, period_key, attempt, content)
SELECT user_id, id, 'once', 1, 'Evidence content long enough to pass the submission minimum.'
FROM public.quests WHERE user_id = '10000000-0000-4000-8000-000000000003' AND name = 'AI verified';
SELECT set_config('request.jwt.claim.sub', '10000000-0000-4000-8000-000000000002', false);
SET ROLE authenticated;
DO $$
DECLARE v_visible int; v_rejected boolean := false; v_quest uuid;
BEGIN
  SELECT id INTO v_quest FROM public.quests
    WHERE user_id = '10000000-0000-4000-8000-000000000003' AND name = 'AI verified';
  SELECT count(*) INTO v_visible FROM public.mission_evidence WHERE quest_id = v_quest;
  IF v_visible <> 0 THEN RAISE EXCEPTION 'RLS exposed another player evidence'; END IF;
  BEGIN
    PERFORM public.submit_mission_evidence(v_quest, 'Unauthorized evidence attempt with enough characters.');
  EXCEPTION WHEN OTHERS THEN
    v_rejected := SQLERRM = 'Mision no encontrada';
  END;
  IF NOT v_rejected THEN RAISE EXCEPTION 'Cross-player evidence submission was not rejected'; END IF;
END;
$$;
RESET ROLE;
SET ROLE service_role;
DO $$
DECLARE v_user uuid := '10000000-0000-4000-8000-000000000003';
  v_quest uuid; v_evidence uuid; v_content text; v_duplicate boolean := false;
BEGIN
  SELECT id INTO v_quest FROM public.quests WHERE user_id = v_user AND name = 'AI verified';
  SELECT id, content INTO v_evidence, v_content FROM public.mission_evidence WHERE quest_id = v_quest;
  PERFORM public.record_mission_evaluation(v_evidence, v_user, v_content, true, 90,
    'Approved', '[{"criterion":"Provide verifiable evidence","met":true,"explanation":"Met"}]'::jsonb,
    '[]'::jsonb, '[]'::jsonb, '[]'::jsonb, 'test-model');
  BEGIN
    PERFORM public.record_mission_evaluation(v_evidence, v_user, v_content, true, 90,
      'Duplicate', '[]'::jsonb, '[]'::jsonb, '[]'::jsonb, '[]'::jsonb, 'test-model');
  EXCEPTION WHEN OTHERS THEN
    v_duplicate := SQLERRM = 'Evidencia ya evaluada';
  END;
  IF NOT v_duplicate THEN RAISE EXCEPTION 'Duplicate AI evaluation was not rejected'; END IF;
  IF (SELECT count(*) FROM public.quest_completions WHERE quest_id = v_quest) <> 1
    OR (SELECT count(*) FROM public.xp_transactions WHERE user_id = v_user AND source = 'mision') <> 1 THEN
    RAISE EXCEPTION 'AI mission completion or XP was duplicated';
  END IF;
END;
$$;
RESET ROLE;

-- A stale Gemini result cannot record an evaluation after pending evidence changes.
INSERT INTO public.quests (user_id, name, quest_type, difficulty, category, xp_reward, objectives,
  accepted_at, source, verification_method, success_criteria, evidence_required)
VALUES ('10000000-0000-4000-8000-000000000003', 'Stale evidence guard', 'side', 'D', 'general', 50,
  '[]'::jsonb, now(), 'ai', 'ai_evaluated', '["Provide verifiable evidence"]'::jsonb, 'Evidence text');
INSERT INTO public.mission_evidence (user_id, quest_id, period_key, attempt, content)
SELECT user_id, id, 'once', 1, 'Original content that is long enough for the mission evidence minimum.'
FROM public.quests WHERE user_id = '10000000-0000-4000-8000-000000000003' AND name = 'Stale evidence guard';
SET ROLE service_role;
DO $$
DECLARE v_user uuid := '10000000-0000-4000-8000-000000000003'; v_evidence uuid; v_rejected boolean := false;
BEGIN
  SELECT id INTO v_evidence FROM public.mission_evidence e JOIN public.quests q ON q.id = e.quest_id
    WHERE q.user_id = v_user AND q.name = 'Stale evidence guard';
  BEGIN
    PERFORM public.record_mission_evaluation(v_evidence, v_user, 'Different content evaluated by Gemini', true, 90,
      'Approved', '[]'::jsonb, '[]'::jsonb, '[]'::jsonb, '[]'::jsonb, 'test-model');
  EXCEPTION WHEN OTHERS THEN
    v_rejected := SQLERRM = 'La evidencia cambió durante la evaluación';
  END;
  IF NOT v_rejected OR (SELECT status FROM public.mission_evidence WHERE id = v_evidence) <> 'pending' THEN
    RAISE EXCEPTION 'Stale evaluation was not rejected atomically';
  END IF;
END;
$$;
RESET ROLE;

-- XP and attribute gains synchronize newly accepted skill prerequisites without a practice-only trigger.
SELECT set_config('request.jwt.claim.sub', '10000000-0000-4000-8000-000000000004', false);
SET ROLE authenticated;
UPDATE public.player_attributes SET intellect = 100 WHERE user_id = auth.uid();
DO $$
BEGIN
  IF (SELECT intellect FROM public.player_attributes WHERE user_id = auth.uid()) <> 10 THEN
    RAISE EXCEPTION 'Client modified a progression attribute directly';
  END IF;
END;
$$;
INSERT INTO public.skills (user_id, name, domain, description, is_custom, mastery)
VALUES (auth.uid(), 'Unlock parent', 'Carrera e Inteligencia', 'Root', true, 0);
UPDATE public.skills SET mastery = 100 WHERE user_id = auth.uid() AND name = 'Unlock parent';
DO $$
BEGIN
  IF (SELECT mastery FROM public.skills WHERE user_id = auth.uid() AND name = 'Unlock parent') <> 0 THEN
    RAISE EXCEPTION 'Client modified skill mastery directly';
  END IF;
END;
$$;
RESET ROLE;
INSERT INTO public.ai_recommendations (user_id, rec_type, reason, payload)
VALUES ('10000000-0000-4000-8000-000000000004', 'skill', 'Test skill unlock',
  '{"proposal_type":"new_skill","name":"Unlock child","domain":"Carrera e Inteligencia","description":"Child skill","next_action":"Practice","parent_skill":"Unlock parent","unlock_level":2,"unlock_xp":100,"attribute_value":11,"prerequisite_mastery":40,"specialization":"Backend","max_level":1,"upgrade_xp_cost":0,"effects":[]}');
SELECT set_config('request.jwt.claim.sub', '10000000-0000-4000-8000-000000000004', false);
SET ROLE authenticated;
SELECT public.accept_ai_skill_recommendation(id) FROM public.ai_recommendations
WHERE user_id = auth.uid() AND rec_type = 'skill';
RESET ROLE;
UPDATE public.skills SET mastery = 50
WHERE user_id = '10000000-0000-4000-8000-000000000004' AND name = 'Unlock parent';
SELECT public.grant_xp('10000000-0000-4000-8000-000000000004', 100, 'test', 'Unlock test', 'intellect');
DO $$
BEGIN
  IF (SELECT unlocked_at FROM public.skills
      WHERE user_id = '10000000-0000-4000-8000-000000000004' AND name = 'Unlock child') IS NULL THEN
    RAISE EXCEPTION 'XP and attribute reward did not synchronize the skill unlock';
  END IF;
END;
$$;

INSERT INTO public.ai_recommendations (user_id, rec_type, reason, payload)
VALUES ('10000000-0000-4000-8000-000000000004', 'skill', 'Test upgrade',
  '{"proposal_type":"upgrade","name":"Unlock parent level 2","domain":"Carrera e Inteligencia","description":"Expand the existing skill","next_action":"Use the new technique","target_skill":"Unlock parent","upgrade_xp_cost":10,"effects":["Unlocks the advanced technique"]}');
SELECT set_config('request.jwt.claim.sub', '10000000-0000-4000-8000-000000000004', false);
SET ROLE authenticated;
SELECT public.accept_ai_skill_recommendation(id) FROM public.ai_recommendations
WHERE user_id = auth.uid() AND rec_type = 'skill' AND reason = 'Test upgrade';
DO $$
DECLARE v_skill uuid; v_duplicate boolean := false;
BEGIN
  SELECT id INTO v_skill FROM public.skills WHERE user_id = auth.uid() AND name = 'Unlock parent';
  PERFORM public.upgrade_skill(v_skill);
  BEGIN
    PERFORM public.upgrade_skill(v_skill);
  EXCEPTION WHEN OTHERS THEN
    v_duplicate := SQLERRM = 'No hay mejoras disponibles';
  END;
  IF NOT v_duplicate THEN RAISE EXCEPTION 'A skill upgrade was purchased twice'; END IF;
END;
$$;
RESET ROLE;
DO $$
BEGIN
  IF (SELECT skill_level FROM public.skills
      WHERE user_id = '10000000-0000-4000-8000-000000000004' AND name = 'Unlock parent') <> 2
    OR (SELECT count(*) FROM public.skill_upgrade_purchases
      WHERE user_id = '10000000-0000-4000-8000-000000000004') <> 1
    OR (SELECT sum(amount) FROM public.xp_transactions
      WHERE user_id = '10000000-0000-4000-8000-000000000004') <> 100 THEN
    RAISE EXCEPTION 'Upgrade level, ledger or XP total is inconsistent';
  END IF;
END;
$$;

DO $$
BEGIN
  IF has_function_privilege('authenticated',
      'public.record_mission_evaluation(uuid,uuid,text,boolean,integer,text,jsonb,jsonb,jsonb,jsonb,text)', 'EXECUTE') THEN
    RAISE EXCEPTION 'Authenticated users can execute the privileged evaluation RPC';
  END IF;
  IF NOT has_function_privilege('service_role',
      'public.record_mission_evaluation(uuid,uuid,text,boolean,integer,text,jsonb,jsonb,jsonb,jsonb,text)', 'EXECUTE') THEN
    RAISE EXCEPTION 'Service role cannot record evaluations';
  END IF;
  IF has_table_privilege('authenticated', 'public.game_master_rate_limits', 'SELECT') THEN
    RAISE EXCEPTION 'Authenticated users can read internal rate-limit rows';
  END IF;
  IF has_function_privilege('authenticated', 'public.sync_skill_unlocks_for_user(uuid)', 'EXECUTE') THEN
    RAISE EXCEPTION 'Authenticated users can choose another player for skill synchronization';
  END IF;
END;
$$;
