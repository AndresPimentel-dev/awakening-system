INSERT INTO public.profiles (user_id, display_name) VALUES
  ('10000000-0000-4000-8000-000000000008', 'Gym sync test'),
  ('10000000-0000-4000-8000-000000000009', 'Gym isolation test');
INSERT INTO public.player_attributes (user_id)
VALUES ('10000000-0000-4000-8000-000000000008'),
       ('10000000-0000-4000-8000-000000000009');

SELECT set_config('request.jwt.claim.sub', '10000000-0000-4000-8000-000000000008', false);
SET ROLE authenticated;

INSERT INTO public.exercises (id, user_id, name, muscle_group)
VALUES (
  '20000000-0000-4000-8000-000000000008',
  auth.uid(),
  'Gym sync test exercise',
  'test'
);
INSERT INTO public.workout_routines (id, name)
VALUES ('30000000-0000-4000-8000-000000000008', 'Gym sync test routine');
INSERT INTO public.workout_routine_exercises
  (routine_id, exercise_id, position, target_sets, reps_min, reps_max, rest_seconds)
VALUES (
  '30000000-0000-4000-8000-000000000008',
  '20000000-0000-4000-8000-000000000008', 0, 3, 8, 12, 90
);
INSERT INTO public.body_measurements (weight_kg, waist_cm)
VALUES (75, 82);

DO $$
DECLARE
  v_result jsonb;
  v_session jsonb;
  v_workout uuid;
  v_count int;
BEGIN
  v_result := public.start_workout_session(
    '30000000-0000-4000-8000-000000000001',
    '40000000-0000-4000-8000-000000000001',
    'Offline recovery session',
    '30000000-0000-4000-8000-000000000008'
  );
  IF (v_result ->> 'ok')::boolean IS DISTINCT FROM true THEN
    RAISE EXCEPTION 'Session start failed: %', v_result;
  END IF;

  v_result := public.start_workout_session(
    '30000000-0000-4000-8000-000000000001',
    '40000000-0000-4000-8000-000000000001',
    'Offline recovery session',
    '30000000-0000-4000-8000-000000000008'
  );
  IF (v_result ->> 'replayed')::boolean IS DISTINCT FROM true THEN
    RAISE EXCEPTION 'Start retry was not idempotent';
  END IF;

  v_result := public.start_workout_session(
    '30000000-0000-4000-8000-000000000002',
    '40000000-0000-4000-8000-000000000002',
    'Second device session'
  );
  IF v_result ->> 'code' <> 'active_session_exists' THEN
    RAISE EXCEPTION 'Concurrent session start did not return a conflict';
  END IF;

  v_result := public.record_workout_session_set(
    '30000000-0000-4000-8000-000000000001',
    '40000000-0000-4000-8000-000000000003',
    '50000000-0000-4000-8000-000000000001',
    0,
    '20000000-0000-4000-8000-000000000008',
    1,
    40,
    10,
    '2-1-2',
    90,
    false
  );
  IF (v_result ->> 'ok')::boolean IS DISTINCT FROM true THEN
    RAISE EXCEPTION 'Set sync failed: %', v_result;
  END IF;

  v_result := public.record_workout_session_set(
    '30000000-0000-4000-8000-000000000001',
    '40000000-0000-4000-8000-000000000003',
    '50000000-0000-4000-8000-000000000001',
    0,
    '20000000-0000-4000-8000-000000000008',
    1,
    40,
    10,
    '2-1-2',
    90,
    false
  );
  IF (v_result ->> 'replayed')::boolean IS DISTINCT FROM true THEN
    RAISE EXCEPTION 'Set retry was not idempotent';
  END IF;

  v_result := public.record_workout_session_set(
    '30000000-0000-4000-8000-000000000001',
    '40000000-0000-4000-8000-000000000004',
    '50000000-0000-4000-8000-000000000001',
    1,
    '20000000-0000-4000-8000-000000000008',
    1,
    40,
    10,
    '2-1-2',
    90,
    false
  );
  IF (v_result ->> 'duplicate')::boolean IS DISTINCT FROM true THEN
    RAISE EXCEPTION 'Duplicate set ID did not resolve idempotently';
  END IF;

  v_result := public.update_workout_rest(
    '30000000-0000-4000-8000-000000000001',
    '40000000-0000-4000-8000-000000000005',
    1,
    'start',
    60
  );
  IF (v_result ->> 'ok')::boolean IS DISTINCT FROM true THEN
    RAISE EXCEPTION 'Rest timer start failed: %', v_result;
  END IF;
  v_session := v_result -> 'session';
  IF v_session ->> 'rest_state' <> 'running' OR
     (v_session ->> 'rest_ends_at')::timestamptz <= now() THEN
    RAISE EXCEPTION 'Rest timer end timestamp was not persisted';
  END IF;

  v_result := public.record_workout_session_set(
    '30000000-0000-4000-8000-000000000001',
    '40000000-0000-4000-8000-000000000006',
    '50000000-0000-4000-8000-000000000002',
    1,
    '20000000-0000-4000-8000-000000000008',
    2,
    42,
    8
  );
  IF v_result ->> 'code' <> 'revision_conflict' THEN
    RAISE EXCEPTION 'Stale set write did not return a conflict';
  END IF;
  SELECT count(*) INTO v_count FROM public.workout_session_sets
    WHERE session_id = '30000000-0000-4000-8000-000000000001';
  IF v_count <> 1 THEN RAISE EXCEPTION 'Conflicting set was written'; END IF;

  v_result := public.update_workout_rest(
    '30000000-0000-4000-8000-000000000001',
    '40000000-0000-4000-8000-000000000007',
    2,
    'pause'
  );
  IF (v_result ->> 'ok')::boolean IS DISTINCT FROM true OR
     v_result #>> '{session,rest_state}' <> 'paused' OR
     v_result #> '{session,rest_remaining_seconds}' IS NULL THEN
    RAISE EXCEPTION 'Paused rest state was not preserved: %', v_result;
  END IF;

  v_result := public.update_workout_rest(
    '30000000-0000-4000-8000-000000000001',
    '40000000-0000-4000-8000-000000000008',
    2,
    'resume'
  );
  IF v_result ->> 'code' <> 'revision_conflict' THEN
    RAISE EXCEPTION 'Stale timer write did not return a conflict';
  END IF;

  v_result := public.finish_workout_session(
    '30000000-0000-4000-8000-000000000001',
    '40000000-0000-4000-8000-000000000009',
    3,
    'Completed from the offline queue'
  );
  IF (v_result ->> 'ok')::boolean IS DISTINCT FROM true OR
     v_result -> 'progress' IS NULL THEN
    RAISE EXCEPTION 'Session completion failed: %', v_result;
  END IF;
  v_workout := (v_result ->> 'workout_id')::uuid;

  v_result := public.finish_workout_session(
    '30000000-0000-4000-8000-000000000001',
    '40000000-0000-4000-8000-000000000009',
    3,
    'Completed from the offline queue'
  );
  IF (v_result ->> 'replayed')::boolean IS DISTINCT FROM true OR
     v_result ? 'progress' THEN
    RAISE EXCEPTION 'Finish retry repeated the reward result';
  END IF;

  v_result := public.finish_workout_session(
    '30000000-0000-4000-8000-000000000001',
    '40000000-0000-4000-8000-000000000010',
    1,
    'Repeated finish'
  );
  IF (v_result ->> 'already_completed')::boolean IS DISTINCT FROM true OR
     (v_result ->> 'workout_id')::uuid <> v_workout THEN
    RAISE EXCEPTION 'Second finish created or returned a different workout';
  END IF;

  SELECT count(*) INTO v_count FROM public.workouts
    WHERE user_id = auth.uid() AND id = v_workout;
  IF v_count <> 1 THEN RAISE EXCEPTION 'Workout was not persisted exactly once'; END IF;
  SELECT count(*) INTO v_count FROM public.workout_sets
    WHERE workout_id = v_workout AND tempo = '2-1-2' AND rest_seconds = 90;
  IF v_count <> 1 THEN RAISE EXCEPTION 'Set details were not copied to the workout'; END IF;
  SELECT count(*) INTO v_count FROM public.xp_transactions
    WHERE user_id = auth.uid() AND source = 'entrenamiento';
  IF v_count <> 1 THEN RAISE EXCEPTION 'Workout reward was duplicated or missing'; END IF;
END;
$$;

DO $$
BEGIN
  BEGIN
    UPDATE public.workout_sessions SET revision = revision + 100
      WHERE id = '30000000-0000-4000-8000-000000000001';
    RAISE EXCEPTION 'Authenticated client directly changed active session state';
  EXCEPTION WHEN insufficient_privilege THEN
    NULL;
  END;
END;
$$;

RESET ROLE;
SELECT set_config('request.jwt.claim.sub', '10000000-0000-4000-8000-000000000009', false);
SET ROLE authenticated;
DO $$
DECLARE v_count int;
BEGIN
  SELECT count(*) INTO v_count FROM public.workout_sessions;
  IF v_count <> 0 THEN RAISE EXCEPTION 'Workout session leaked across users'; END IF;
  SELECT count(*) INTO v_count FROM public.workout_routines;
  IF v_count <> 0 THEN RAISE EXCEPTION 'Workout routine leaked across users'; END IF;
  SELECT count(*) INTO v_count FROM public.body_measurements;
  IF v_count <> 0 THEN RAISE EXCEPTION 'Body measurements leaked across users'; END IF;
END;
$$;
RESET ROLE;
