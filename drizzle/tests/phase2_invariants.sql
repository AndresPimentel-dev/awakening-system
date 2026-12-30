-- Runs after the full migration chain in a real PostgreSQL instance.
INSERT INTO public.profiles (user_id, display_name) VALUES
  ('10000000-0000-4000-8000-000000000001', 'Mission guard test'),
  ('10000000-0000-4000-8000-000000000002', 'Rate-limit test'),
  ('10000000-0000-4000-8000-000000000003', 'Evaluation test'),
  ('10000000-0000-4000-8000-000000000004', 'Unlock test'),
  ('10000000-0000-4000-8000-000000000007', 'Cycle test');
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

SELECT set_config('request.jwt.claim.sub', '10000000-0000-4000-8000-000000000007', false);
SET ROLE authenticated;
INSERT INTO public.skills (user_id, name, domain, description, is_custom)
VALUES (auth.uid(), 'Cycle A', 'Carrera e Inteligencia', 'Test node A', true),
       (auth.uid(), 'Cycle B', 'Carrera e Inteligencia', 'Test node B', true);
DO $$
DECLARE v_a uuid; v_b uuid; v_rejected boolean := false;
BEGIN
  SELECT id INTO v_a FROM public.skills WHERE user_id = auth.uid() AND name = 'Cycle A';
  SELECT id INTO v_b FROM public.skills WHERE user_id = auth.uid() AND name = 'Cycle B';
  INSERT INTO public.skill_prerequisites (user_id, skill_id, prerequisite_id) VALUES (auth.uid(), v_a, v_b);
  BEGIN
    INSERT INTO public.skill_prerequisites (user_id, skill_id, prerequisite_id) VALUES (auth.uid(), v_b, v_a);
  EXCEPTION WHEN OTHERS THEN
    v_rejected := SQLERRM = 'Los requisitos no pueden formar un ciclo';
  END;
  IF NOT v_rejected OR (SELECT count(*) FROM public.skill_prerequisites
      WHERE user_id = auth.uid() AND skill_id IN (v_a, v_b)) <> 1 THEN
    RAISE EXCEPTION 'Prerequisite cycle was not rejected';
  END IF;
END;
$$;
INSERT INTO public.skills (user_id, name, domain, description, is_custom)
VALUES (auth.uid(), 'Manual mission skill', 'Carrera e Inteligencia', 'Self-declared mission target', true);
DO $$
DECLARE v_quest uuid; v_skill uuid;
BEGIN
  SELECT id INTO v_skill FROM public.skills
    WHERE user_id = auth.uid() AND name = 'Manual mission skill';
  INSERT INTO public.quests (user_id, name, quest_type, difficulty, category, xp_reward, objectives,
    accepted_at, source, verification_method, success_criteria, skill_id)
  VALUES (auth.uid(), 'Self-declared linked mission', 'side', 'D', 'general', 50, '[]'::jsonb,
    now(), 'player', 'self_reported', '[]'::jsonb, v_skill)
  RETURNING id INTO v_quest;
  PERFORM public.complete_quest(v_quest, 'Self-declared completion');
  IF (SELECT demonstrated_mastery FROM public.skills WHERE id = v_skill) <> 0
    OR (SELECT verification FROM public.quest_completions WHERE quest_id = v_quest) <> 'self_reported' THEN
    RAISE EXCEPTION 'A self-declared linked mission advanced demonstrated mastery';
  END IF;
END;
$$;
RESET ROLE;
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
INSERT INTO public.quests (user_id, name, quest_type, difficulty, category, xp_reward, objectives,
  accepted_at, source, verification_method, success_criteria, evidence_required)
VALUES ('10000000-0000-4000-8000-000000000003', 'AI rejected', 'side', 'D', 'general', 50,
  '[]'::jsonb, now(), 'ai', 'ai_evaluated', '["Provide verifiable evidence"]'::jsonb, 'Evidence text');
INSERT INTO public.mission_evidence (user_id, quest_id, period_key, attempt, content)
SELECT user_id, id, 'once', 1, 'Evidence content that does not satisfy the mission criteria.'
FROM public.quests WHERE user_id = '10000000-0000-4000-8000-000000000003' AND name = 'AI rejected';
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
  v_quest uuid; v_evidence uuid; v_content text; v_rejected_quest uuid; v_rejected_evidence uuid; v_duplicate boolean := false;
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
  SELECT id INTO v_rejected_quest FROM public.quests WHERE user_id = v_user AND name = 'AI rejected';
  SELECT id, content INTO v_rejected_evidence, v_content FROM public.mission_evidence WHERE quest_id = v_rejected_quest;
  PERFORM public.record_mission_evaluation(v_rejected_evidence, v_user, v_content, false, 35,
    'Needs improvement', '[{"criterion":"Provide verifiable evidence","met":false,"explanation":"Evidence is insufficient"}]'::jsonb,
    '[]'::jsonb, '["Evidence missing"]'::jsonb, '["Add detail"]'::jsonb, 'test-model');
  IF (SELECT count(*) FROM public.quest_completions WHERE quest_id = v_quest) <> 1
    OR (SELECT count(*) FROM public.xp_transactions WHERE user_id = v_user AND source = 'mision') <> 1 THEN
    RAISE EXCEPTION 'AI mission completion or XP was duplicated';
  END IF;
  IF (SELECT status FROM public.mission_evidence WHERE id = v_rejected_evidence) <> 'failed'
    OR EXISTS (SELECT 1 FROM public.quest_completions WHERE quest_id = v_rejected_quest) THEN
    RAISE EXCEPTION 'A rejected AI evaluation completed the mission';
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
  SELECT e.id INTO v_evidence FROM public.mission_evidence e JOIN public.quests q ON q.id = e.quest_id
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
DO $$
BEGIN
  BEGIN
    UPDATE public.player_attributes SET intellect = 100, attribute_xp = '{"intellect":100000}'::jsonb
    WHERE user_id = auth.uid();
  EXCEPTION WHEN insufficient_privilege THEN
    NULL;
  END;
  IF (SELECT intellect FROM public.player_attributes WHERE user_id = auth.uid()) <> 10
    OR (SELECT attribute_xp FROM public.player_attributes WHERE user_id = auth.uid()) <> '{}'::jsonb THEN
    RAISE EXCEPTION 'Client modified progression attributes or their XP ledger directly';
  END IF;
END;
$$;
INSERT INTO public.skills (user_id, name, domain, description, is_custom, mastery)
VALUES (auth.uid(), 'Unlock parent', 'Carrera e Inteligencia', 'Root', true, 0);
UPDATE public.skills SET mastery = 100, demonstrated_mastery = 100
WHERE user_id = auth.uid() AND name = 'Unlock parent';
DO $$
BEGIN
  IF (SELECT mastery FROM public.skills WHERE user_id = auth.uid() AND name = 'Unlock parent') <> 0
    OR (SELECT demonstrated_mastery FROM public.skills WHERE user_id = auth.uid() AND name = 'Unlock parent') <> 0 THEN
    RAISE EXCEPTION 'Client modified self-assessed or demonstrated mastery directly';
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
SELECT public.log_skill_assessment(
  (SELECT id FROM public.skills WHERE user_id = auth.uid() AND name = 'Unlock parent'), 100, 'alta', NULL
);
DO $$
BEGIN
  IF (SELECT mastery FROM public.skills WHERE user_id = auth.uid() AND name = 'Unlock parent') <> 100
    OR (SELECT demonstrated_mastery FROM public.skills WHERE user_id = auth.uid() AND name = 'Unlock parent') <> 0
    OR (SELECT unlocked_at FROM public.skills WHERE user_id = auth.uid() AND name = 'Unlock child') IS NOT NULL THEN
    RAISE EXCEPTION 'Self-assessment bypassed demonstrated mastery';
  END IF;
END;
$$;
RESET ROLE;
SELECT public.grant_xp('10000000-0000-4000-8000-000000000004', 100, 'test', 'Unlock test', 'intellect');
DO $$
BEGIN
  IF (SELECT unlocked_at FROM public.skills
      WHERE user_id = '10000000-0000-4000-8000-000000000004' AND name = 'Unlock child') IS NOT NULL THEN
    RAISE EXCEPTION 'XP and self-assessment bypassed the evidence requirement';
  END IF;
END;
$$;

INSERT INTO public.quests (user_id, name, quest_type, difficulty, category, xp_reward, objectives,
  accepted_at, source, verification_method, success_criteria, evidence_required, skill_id)
SELECT '10000000-0000-4000-8000-000000000004', mission.name, 'side', 'D', 'general', 0, '[]'::jsonb,
  now(), 'ai', 'ai_evaluated', '["Demonstrate the prerequisite skill"]'::jsonb, 'Evidence text', s.id
FROM public.skills AS s
CROSS JOIN (VALUES
  ('Verified skill evidence one'),
  ('Verified skill evidence two'),
  ('Rejected skill evidence')
) AS mission(name)
WHERE s.user_id = '10000000-0000-4000-8000-000000000004' AND s.name = 'Unlock parent';
INSERT INTO public.mission_evidence (user_id, quest_id, period_key, attempt, content)
SELECT user_id, id, 'once', 1, 'Evidence demonstrates the prerequisite skill in a verifiable way.'
FROM public.quests
WHERE user_id = '10000000-0000-4000-8000-000000000004'
  AND name IN ('Verified skill evidence one', 'Verified skill evidence two', 'Rejected skill evidence');
SELECT set_config('request.jwt.claim.sub', '10000000-0000-4000-8000-000000000004', false);
SET ROLE authenticated;
UPDATE public.quests SET skill_id = NULL
WHERE user_id = auth.uid() AND name = 'Verified skill evidence one';
DO $$
BEGIN
  IF (SELECT s.name FROM public.quests AS q JOIN public.skills AS s ON s.id = q.skill_id
      WHERE q.user_id = auth.uid() AND q.name = 'Verified skill evidence one')
      IS DISTINCT FROM 'Unlock parent' THEN
    RAISE EXCEPTION 'Client reassigned a verified mission to a different skill';
  END IF;
END;
$$;
RESET ROLE;
SET ROLE service_role;
DO $$
DECLARE
  v_user uuid := '10000000-0000-4000-8000-000000000004';
  v_evidence uuid;
  v_content text;
  v_name text;
BEGIN
  FOR v_evidence, v_content, v_name IN
    SELECT e.id, e.content, q.name
    FROM public.mission_evidence AS e
    JOIN public.quests AS q ON q.id = e.quest_id
    WHERE q.user_id = v_user
      AND q.name IN ('Verified skill evidence one', 'Verified skill evidence two', 'Rejected skill evidence')
    ORDER BY q.name
  LOOP
    PERFORM public.record_mission_evaluation(v_evidence, v_user, v_content,
      v_name <> 'Rejected skill evidence', 90, 'Evaluated evidence',
      '[{"criterion":"Demonstrate the prerequisite skill","met":true,"explanation":"Verified"}]'::jsonb,
      '[]'::jsonb, '[]'::jsonb, '[]'::jsonb, 'test-model');
  END LOOP;
  IF (SELECT demonstrated_mastery FROM public.skills
      WHERE user_id = v_user AND name = 'Unlock parent') <> 50
    OR (SELECT unlocked_at FROM public.skills
      WHERE user_id = v_user AND name = 'Unlock child') IS NULL THEN
    RAISE EXCEPTION 'Passed linked evidence did not advance mastery and unlock the child';
  END IF;
END;
$$;
RESET ROLE;

INSERT INTO public.ai_recommendations (user_id, rec_type, reason, payload)
VALUES ('10000000-0000-4000-8000-000000000004', 'skill', 'Test upgrade',
  '{"proposal_type":"upgrade","name":"Unlock parent level 2","domain":"Carrera e Inteligencia","description":"Expand the existing skill","next_action":"Use the new technique","target_skill":"Unlock parent","upgrade_xp_cost":10,"effects":["Unlocks the advanced technique"]}');
SELECT set_config('request.jwt.claim.sub', '10000000-0000-4000-8000-000000000004', false);
SET ROLE authenticated;
DO $$
BEGIN
  BEGIN
    UPDATE public.ai_recommendations
    SET status = 'aceptado', payload = payload || '{"unlock_level":1,"unlock_xp":0}'::jsonb
    WHERE user_id = auth.uid() AND rec_type = 'skill' AND reason = 'Test upgrade';
  EXCEPTION WHEN insufficient_privilege THEN
    NULL;
  END;
  IF (SELECT status FROM public.ai_recommendations
      WHERE user_id = auth.uid() AND reason = 'Test upgrade') <> 'nuevo'
    OR (SELECT payload ->> 'unlock_level' FROM public.ai_recommendations
      WHERE user_id = auth.uid() AND reason = 'Test upgrade') IS NOT NULL THEN
    RAISE EXCEPTION 'Client rewrote an AI recommendation before acceptance';
  END IF;
END;
$$;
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
      WHERE user_id = '10000000-0000-4000-8000-000000000004') <> 115 THEN
    RAISE EXCEPTION 'Upgrade level, ledger or XP total is inconsistent';
  END IF;
END;
$$;

INSERT INTO public.ai_recommendations (user_id, rec_type, reason, payload)
VALUES ('10000000-0000-4000-8000-000000000004', 'skill', 'Test branch package',
  '{"proposal_type":"new_branch","name":"Cloud path","domain":"Carrera e Inteligencia","description":"A cloud specialization","parent_skill":"Unlock parent","specialization":"Cloud Path","skills":[{"name":"Cloud Foundations","description":"Cloud architecture basics","next_action":"Design a small service","parent_skill":"Unlock parent","unlock_level":2,"unlock_xp":100,"attribute_value":11,"prerequisite_mastery":40,"max_level":1,"upgrade_xp_cost":0,"effects":[]},{"name":"Cloud Operations","description":"Operate resilient workloads","next_action":"Deploy and observe a service","parent_skill":"Cloud Foundations","unlock_level":4,"unlock_xp":400,"attribute_value":15,"prerequisite_mastery":40,"max_level":1,"upgrade_xp_cost":0,"effects":[]}]}');
SELECT set_config('request.jwt.claim.sub', '10000000-0000-4000-8000-000000000004', false);
SET ROLE authenticated;
SELECT public.accept_ai_skill_recommendation(id) FROM public.ai_recommendations
WHERE user_id = auth.uid() AND rec_type = 'skill' AND reason = 'Test branch package';
RESET ROLE;
DO $$
DECLARE v_root public.skills; v_first public.skills; v_second public.skills;
BEGIN
  SELECT * INTO v_root FROM public.skills WHERE user_id = '10000000-0000-4000-8000-000000000004' AND name = 'Unlock parent';
  SELECT * INTO v_first FROM public.skills WHERE user_id = v_root.user_id AND name = 'Cloud Foundations';
  SELECT * INTO v_second FROM public.skills WHERE user_id = v_root.user_id AND name = 'Cloud Operations';
  IF v_first.id IS NULL OR v_second.id IS NULL
    OR v_first.specialization <> 'Cloud Path' OR v_second.specialization <> 'Cloud Path'
    OR NOT EXISTS (SELECT 1 FROM public.skill_prerequisites WHERE skill_id = v_first.id AND prerequisite_id = v_root.id)
    OR NOT EXISTS (SELECT 1 FROM public.skill_prerequisites WHERE skill_id = v_second.id AND prerequisite_id = v_first.id)
    OR sqrt(power(v_first.position_x - v_root.position_x, 2) + power(v_first.position_y - v_root.position_y, 2)) > 500 THEN
    RAISE EXCEPTION 'AI branch was not persisted as a connected nearby specialization';
  END IF;
  IF v_first.unlocked_at IS NULL OR v_second.unlocked_at IS NOT NULL THEN
    RAISE EXCEPTION 'AI branch did not apply its persisted unlock requirements';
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
