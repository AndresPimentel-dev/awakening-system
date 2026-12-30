ALTER TABLE public.exercises
  ADD COLUMN description text,
  ADD COLUMN instructions text,
  ADD COLUMN secondary_muscles text[] NOT NULL DEFAULT '{}',
  ADD COLUMN movement_pattern text;

CREATE TABLE public.workout_routines (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES public.profiles(user_id) ON DELETE CASCADE,
  name text NOT NULL CHECK (char_length(btrim(name)) BETWEEN 1 AND 100),
  description text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (id, user_id)
);

CREATE FUNCTION public.touch_workout_routine() RETURNS trigger
LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;
CREATE TRIGGER workout_routines_touch_updated_at
  BEFORE UPDATE ON public.workout_routines
  FOR EACH ROW EXECUTE FUNCTION public.touch_workout_routine();

CREATE TABLE public.workout_routine_exercises (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES public.profiles(user_id) ON DELETE CASCADE,
  routine_id uuid NOT NULL,
  exercise_id uuid NOT NULL REFERENCES public.exercises(id),
  position int NOT NULL CHECK (position >= 0),
  target_sets int NOT NULL DEFAULT 3 CHECK (target_sets BETWEEN 1 AND 30),
  reps_min int NOT NULL DEFAULT 8 CHECK (reps_min BETWEEN 1 AND 1000),
  reps_max int NOT NULL DEFAULT 12 CHECK (reps_max BETWEEN reps_min AND 1000),
  rest_seconds int NOT NULL DEFAULT 90 CHECK (rest_seconds BETWEEN 0 AND 3600),
  target_weight numeric CHECK (target_weight IS NULL OR target_weight BETWEEN 0 AND 2000),
  notes text,
  is_warmup boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (routine_id, user_id)
    REFERENCES public.workout_routines(id, user_id) ON DELETE CASCADE,
  UNIQUE (routine_id, position)
);

CREATE TABLE public.body_measurements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES public.profiles(user_id) ON DELETE CASCADE,
  measured_at date NOT NULL DEFAULT CURRENT_DATE,
  weight_kg numeric CHECK (weight_kg IS NULL OR weight_kg > 0),
  neck_cm numeric CHECK (neck_cm IS NULL OR neck_cm > 0),
  chest_cm numeric CHECK (chest_cm IS NULL OR chest_cm > 0),
  waist_cm numeric CHECK (waist_cm IS NULL OR waist_cm > 0),
  hip_cm numeric CHECK (hip_cm IS NULL OR hip_cm > 0),
  left_arm_cm numeric CHECK (left_arm_cm IS NULL OR left_arm_cm > 0),
  right_arm_cm numeric CHECK (right_arm_cm IS NULL OR right_arm_cm > 0),
  left_thigh_cm numeric CHECK (left_thigh_cm IS NULL OR left_thigh_cm > 0),
  right_thigh_cm numeric CHECK (right_thigh_cm IS NULL OR right_thigh_cm > 0),
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (
    weight_kg IS NOT NULL OR neck_cm IS NOT NULL OR chest_cm IS NOT NULL OR
    waist_cm IS NOT NULL OR hip_cm IS NOT NULL OR left_arm_cm IS NOT NULL OR
    right_arm_cm IS NOT NULL OR left_thigh_cm IS NOT NULL OR right_thigh_cm IS NOT NULL
  )
);

CREATE TABLE public.workout_sessions (
  id uuid PRIMARY KEY,
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES public.profiles(user_id) ON DELETE CASCADE,
  routine_id uuid REFERENCES public.workout_routines(id) ON DELETE SET NULL,
  workout_id uuid UNIQUE REFERENCES public.workouts(id) ON DELETE SET NULL,
  name text NOT NULL CHECK (char_length(btrim(name)) BETWEEN 1 AND 80),
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'completed', 'abandoned')),
  started_at timestamptz NOT NULL DEFAULT now(),
  completed_at timestamptz,
  revision int NOT NULL DEFAULT 0 CHECK (revision >= 0),
  rest_state text NOT NULL DEFAULT 'idle' CHECK (rest_state IN ('idle', 'running', 'paused')),
  rest_started_at timestamptz,
  rest_ends_at timestamptz,
  rest_remaining_seconds int CHECK (
    rest_remaining_seconds IS NULL OR rest_remaining_seconds BETWEEN 0 AND 3600
  ),
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (id, user_id),
  CHECK (
    (rest_state = 'idle' AND rest_started_at IS NULL AND rest_ends_at IS NULL
      AND rest_remaining_seconds IS NULL) OR
    (rest_state = 'running' AND rest_started_at IS NOT NULL AND rest_ends_at IS NOT NULL
      AND rest_remaining_seconds IS NULL) OR
    (rest_state = 'paused' AND rest_started_at IS NULL AND rest_ends_at IS NULL
      AND rest_remaining_seconds IS NOT NULL)
  ),
  CHECK (
    (status = 'completed' AND completed_at IS NOT NULL) OR
    (status <> 'completed' AND completed_at IS NULL)
  )
);

CREATE UNIQUE INDEX workout_sessions_one_active_per_user
  ON public.workout_sessions(user_id) WHERE status = 'active';
CREATE INDEX workout_sessions_user_started ON public.workout_sessions(user_id, started_at DESC);

CREATE TABLE public.workout_session_sets (
  sequence bigint GENERATED ALWAYS AS IDENTITY UNIQUE,
  id uuid PRIMARY KEY,
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES public.profiles(user_id) ON DELETE CASCADE,
  session_id uuid NOT NULL,
  exercise_id uuid NOT NULL REFERENCES public.exercises(id),
  set_index int NOT NULL CHECK (set_index BETWEEN 1 AND 100),
  weight numeric NOT NULL CHECK (weight BETWEEN 0 AND 2000),
  reps int NOT NULL CHECK (reps BETWEEN 1 AND 1000),
  tempo text,
  rest_seconds int CHECK (rest_seconds IS NULL OR rest_seconds BETWEEN 0 AND 3600),
  is_warmup boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (session_id, user_id)
    REFERENCES public.workout_sessions(id, user_id) ON DELETE CASCADE
);
CREATE INDEX workout_session_sets_order ON public.workout_session_sets(session_id, sequence);

CREATE TABLE public.workout_session_operations (
  user_id uuid NOT NULL REFERENCES public.profiles(user_id) ON DELETE CASCADE,
  operation_id uuid NOT NULL,
  session_id uuid NOT NULL,
  operation_type text NOT NULL,
  result jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, operation_id)
);

ALTER TABLE public.workout_routines ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.workout_routine_exercises ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.body_measurements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.workout_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.workout_session_sets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.workout_session_operations ENABLE ROW LEVEL SECURITY;

CREATE POLICY workout_routines_own ON public.workout_routines
  FOR ALL TO authenticated USING ((select auth.uid()) = user_id)
  WITH CHECK ((select auth.uid()) = user_id);
CREATE POLICY workout_routine_exercises_own ON public.workout_routine_exercises
  FOR ALL TO authenticated USING ((select auth.uid()) = user_id)
  WITH CHECK (
    (select auth.uid()) = user_id AND EXISTS (
      SELECT 1 FROM public.workout_routines r
      WHERE r.id = routine_id AND r.user_id = (select auth.uid())
    ) AND EXISTS (
      SELECT 1 FROM public.exercises e
      WHERE e.id = exercise_id AND (e.user_id IS NULL OR e.user_id = (select auth.uid()))
    )
  );
CREATE POLICY body_measurements_own ON public.body_measurements
  FOR ALL TO authenticated USING ((select auth.uid()) = user_id)
  WITH CHECK ((select auth.uid()) = user_id);
CREATE POLICY workout_sessions_own ON public.workout_sessions
  FOR SELECT TO authenticated USING ((select auth.uid()) = user_id);
CREATE POLICY workout_session_sets_own ON public.workout_session_sets
  FOR SELECT TO authenticated USING ((select auth.uid()) = user_id);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.workout_routines TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.workout_routine_exercises TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.body_measurements TO authenticated;
GRANT SELECT ON public.workout_sessions, public.workout_session_sets TO authenticated;
REVOKE ALL ON public.workout_session_operations FROM PUBLIC, anon, authenticated;

CREATE FUNCTION public.workout_operation_lock(p_operation uuid) RETURNS void
LANGUAGE sql SECURITY DEFINER SET search_path = '' AS $$
  SELECT pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_operation::text, 0));
$$;

CREATE FUNCTION public.start_workout_session(
  p_session_id uuid, p_operation_id uuid, p_name text, p_routine_id uuid DEFAULT NULL
) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  v_user uuid := auth.uid();
  v_session public.workout_sessions%ROWTYPE;
  v_result jsonb;
  v_operation_type text;
BEGIN
  IF v_user IS NULL THEN RAISE EXCEPTION 'Authentication required'; END IF;
  IF p_session_id IS NULL OR p_operation_id IS NULL OR
      COALESCE(char_length(btrim(p_name)), 0) NOT BETWEEN 1 AND 80 THEN
    RAISE EXCEPTION 'Invalid workout session';
  END IF;
  PERFORM public.workout_operation_lock(p_operation_id);
  SELECT operation_type, result INTO v_operation_type, v_result
    FROM public.workout_session_operations
    WHERE user_id = v_user AND operation_id = p_operation_id;
  IF FOUND THEN
    IF v_operation_type <> 'start' THEN RAISE EXCEPTION 'Operation ID already used'; END IF;
    RETURN v_result || jsonb_build_object('replayed', true);
  END IF;

  PERFORM pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(v_user::text, 1));
  SELECT * INTO v_session FROM public.workout_sessions
    WHERE user_id = v_user AND status = 'active' FOR UPDATE;
  IF FOUND THEN
    IF v_session.id = p_session_id THEN
      v_result := jsonb_build_object('ok', true, 'session', to_jsonb(v_session));
      INSERT INTO public.workout_session_operations
        (user_id, operation_id, session_id, operation_type, result)
        VALUES (v_user, p_operation_id, p_session_id, 'start', v_result);
      RETURN v_result;
    END IF;
    RETURN jsonb_build_object(
      'ok', false, 'code', 'active_session_exists', 'session', to_jsonb(v_session)
    );
  END IF;
  IF p_routine_id IS NOT NULL AND NOT EXISTS (
      SELECT 1 FROM public.workout_routines r WHERE r.id = p_routine_id AND r.user_id = v_user
  ) THEN
    RAISE EXCEPTION 'Routine not found';
  END IF;

  INSERT INTO public.workout_sessions (id, user_id, routine_id, name)
    VALUES (p_session_id, v_user, p_routine_id, btrim(p_name))
    RETURNING * INTO v_session;
  v_result := jsonb_build_object('ok', true, 'session', to_jsonb(v_session));
  INSERT INTO public.workout_session_operations
    (user_id, operation_id, session_id, operation_type, result)
    VALUES (v_user, p_operation_id, p_session_id, 'start', v_result);
  RETURN v_result;
END;
$$;

CREATE FUNCTION public.record_workout_session_set(
  p_session_id uuid, p_operation_id uuid, p_set_id uuid, p_expected_revision int,
  p_exercise_id uuid, p_set_index int, p_weight numeric, p_reps int,
  p_tempo text DEFAULT NULL, p_rest_seconds int DEFAULT NULL, p_is_warmup boolean DEFAULT false
) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  v_user uuid := auth.uid();
  v_session public.workout_sessions%ROWTYPE;
  v_existing public.workout_session_sets%ROWTYPE;
  v_result jsonb;
  v_operation_type text;
BEGIN
  IF v_user IS NULL THEN RAISE EXCEPTION 'Authentication required'; END IF;
  IF p_operation_id IS NULL OR p_set_id IS NULL OR p_expected_revision IS NULL THEN
    RAISE EXCEPTION 'Invalid workout operation';
  END IF;
  PERFORM public.workout_operation_lock(p_operation_id);
  SELECT operation_type, result INTO v_operation_type, v_result
    FROM public.workout_session_operations
    WHERE user_id = v_user AND operation_id = p_operation_id;
  IF FOUND THEN
    IF v_operation_type <> 'set' THEN RAISE EXCEPTION 'Operation ID already used'; END IF;
    RETURN v_result || jsonb_build_object('replayed', true);
  END IF;

  SELECT * INTO v_session FROM public.workout_sessions
    WHERE id = p_session_id AND user_id = v_user FOR UPDATE;
  IF NOT FOUND OR v_session.status <> 'active' THEN RAISE EXCEPTION 'Active session not found'; END IF;
  IF p_expected_revision <> v_session.revision THEN
    RETURN jsonb_build_object('ok', false, 'code', 'revision_conflict', 'session', to_jsonb(v_session));
  END IF;
  IF NOT EXISTS (
      SELECT 1 FROM public.exercises e
      WHERE e.id = p_exercise_id AND (e.user_id IS NULL OR e.user_id = v_user)
  ) THEN RAISE EXCEPTION 'Exercise not found'; END IF;

  SELECT * INTO v_existing FROM public.workout_session_sets WHERE id = p_set_id;
  IF FOUND THEN
    IF v_existing.user_id <> v_user OR v_existing.session_id <> p_session_id OR
       v_existing.exercise_id <> p_exercise_id OR v_existing.weight <> p_weight OR
       v_existing.reps <> p_reps OR v_existing.set_index <> p_set_index THEN
      RAISE EXCEPTION 'Set ID already used for different data';
    END IF;
    v_result := jsonb_build_object('ok', true, 'duplicate', true, 'session', to_jsonb(v_session));
  ELSE
    INSERT INTO public.workout_session_sets
      (id, user_id, session_id, exercise_id, set_index, weight, reps, tempo, rest_seconds, is_warmup)
    VALUES
      (p_set_id, v_user, p_session_id, p_exercise_id, p_set_index, p_weight, p_reps,
       left(p_tempo, 40), p_rest_seconds, COALESCE(p_is_warmup, false));
    UPDATE public.workout_sessions SET revision = revision + 1, updated_at = now()
      WHERE id = p_session_id RETURNING * INTO v_session;
    v_result := jsonb_build_object('ok', true, 'duplicate', false, 'session', to_jsonb(v_session));
  END IF;
  INSERT INTO public.workout_session_operations
    (user_id, operation_id, session_id, operation_type, result)
    VALUES (v_user, p_operation_id, p_session_id, 'set', v_result);
  RETURN v_result;
END;
$$;

CREATE FUNCTION public.update_workout_rest(
  p_session_id uuid, p_operation_id uuid, p_expected_revision int,
  p_action text, p_seconds int DEFAULT NULL
) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  v_user uuid := auth.uid();
  v_session public.workout_sessions%ROWTYPE;
  v_result jsonb;
  v_operation_type text;
  v_remaining int;
BEGIN
  IF v_user IS NULL THEN RAISE EXCEPTION 'Authentication required'; END IF;
  IF p_operation_id IS NULL OR p_expected_revision IS NULL THEN
    RAISE EXCEPTION 'Invalid workout operation';
  END IF;
  PERFORM public.workout_operation_lock(p_operation_id);
  SELECT operation_type, result INTO v_operation_type, v_result
    FROM public.workout_session_operations
    WHERE user_id = v_user AND operation_id = p_operation_id;
  IF FOUND THEN
    IF v_operation_type <> 'rest' THEN RAISE EXCEPTION 'Operation ID already used'; END IF;
    RETURN v_result || jsonb_build_object('replayed', true);
  END IF;

  SELECT * INTO v_session FROM public.workout_sessions
    WHERE id = p_session_id AND user_id = v_user FOR UPDATE;
  IF NOT FOUND OR v_session.status <> 'active' THEN RAISE EXCEPTION 'Active session not found'; END IF;
  IF p_expected_revision <> v_session.revision THEN
    RETURN jsonb_build_object('ok', false, 'code', 'revision_conflict', 'session', to_jsonb(v_session));
  END IF;

  IF p_action = 'start' AND p_seconds BETWEEN 1 AND 3600 AND v_session.rest_state = 'idle' THEN
    UPDATE public.workout_sessions SET rest_state = 'running', rest_started_at = now(),
      rest_ends_at = now() + pg_catalog.make_interval(secs => p_seconds),
      rest_remaining_seconds = NULL, revision = revision + 1, updated_at = now()
      WHERE id = p_session_id RETURNING * INTO v_session;
  ELSIF p_action = 'pause' AND v_session.rest_state = 'running' THEN
    v_remaining := GREATEST(0, CEIL(EXTRACT(EPOCH FROM (v_session.rest_ends_at - now())))::int);
    UPDATE public.workout_sessions SET rest_state = 'paused', rest_started_at = NULL,
      rest_ends_at = NULL, rest_remaining_seconds = v_remaining,
      revision = revision + 1, updated_at = now()
      WHERE id = p_session_id RETURNING * INTO v_session;
  ELSIF p_action = 'resume' AND v_session.rest_state = 'paused' THEN
    UPDATE public.workout_sessions SET rest_state = 'running', rest_started_at = now(),
      rest_ends_at = now() + pg_catalog.make_interval(secs => v_session.rest_remaining_seconds),
      rest_remaining_seconds = NULL, revision = revision + 1, updated_at = now()
      WHERE id = p_session_id RETURNING * INTO v_session;
  ELSIF p_action = 'skip' AND v_session.rest_state <> 'idle' THEN
    UPDATE public.workout_sessions SET rest_state = 'idle', rest_started_at = NULL,
      rest_ends_at = NULL, rest_remaining_seconds = NULL,
      revision = revision + 1, updated_at = now()
      WHERE id = p_session_id RETURNING * INTO v_session;
  ELSE
    RAISE EXCEPTION 'Invalid rest timer transition';
  END IF;
  v_result := jsonb_build_object('ok', true, 'session', to_jsonb(v_session));
  INSERT INTO public.workout_session_operations
    (user_id, operation_id, session_id, operation_type, result)
    VALUES (v_user, p_operation_id, p_session_id, 'rest', v_result);
  RETURN v_result;
END;
$$;

CREATE FUNCTION public.finish_workout_session(
  p_session_id uuid, p_operation_id uuid, p_expected_revision int, p_notes text DEFAULT NULL
) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  v_user uuid := auth.uid();
  v_session public.workout_sessions%ROWTYPE;
  v_sets jsonb;
  v_progress jsonb;
  v_workout_id uuid;
  v_duration int;
  v_result jsonb;
  v_operation_type text;
BEGIN
  IF v_user IS NULL THEN RAISE EXCEPTION 'Authentication required'; END IF;
  IF p_operation_id IS NULL OR p_expected_revision IS NULL THEN
    RAISE EXCEPTION 'Invalid workout operation';
  END IF;
  PERFORM public.workout_operation_lock(p_operation_id);
  SELECT operation_type, result INTO v_operation_type, v_result
    FROM public.workout_session_operations
    WHERE user_id = v_user AND operation_id = p_operation_id;
  IF FOUND THEN
    IF v_operation_type <> 'finish' THEN RAISE EXCEPTION 'Operation ID already used'; END IF;
    RETURN (v_result - 'progress') || jsonb_build_object('replayed', true);
  END IF;

  SELECT * INTO v_session FROM public.workout_sessions
    WHERE id = p_session_id AND user_id = v_user FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Workout session not found'; END IF;
  IF v_session.status = 'completed' THEN
    v_result := jsonb_build_object(
      'ok', true, 'already_completed', true, 'workout_id', v_session.workout_id
    );
    INSERT INTO public.workout_session_operations
      (user_id, operation_id, session_id, operation_type, result)
      VALUES (v_user, p_operation_id, p_session_id, 'finish', v_result);
    RETURN v_result;
  END IF;
  IF v_session.status <> 'active' THEN RAISE EXCEPTION 'Active session not found'; END IF;
  IF p_expected_revision <> v_session.revision THEN
    RETURN jsonb_build_object('ok', false, 'code', 'revision_conflict', 'session', to_jsonb(v_session));
  END IF;

  SELECT pg_catalog.jsonb_agg(
      pg_catalog.jsonb_build_object(
        'exercise_id', exercise_id, 'weight', weight, 'reps', reps,
        'tempo', tempo, 'rest_seconds', rest_seconds
      ) ORDER BY sequence
    ) INTO v_sets
    FROM public.workout_session_sets WHERE session_id = p_session_id AND user_id = v_user;
  IF COALESCE(pg_catalog.jsonb_array_length(v_sets), 0) = 0 THEN
    RETURN jsonb_build_object('ok', false, 'code', 'empty_session');
  END IF;
  v_duration := LEAST(1440, GREATEST(1, FLOOR(EXTRACT(EPOCH FROM (now() - v_session.started_at)) / 60)::int));
  v_progress := public.log_workout(
    v_session.name, public.player_today(v_user), v_duration,
    COALESCE(left(btrim(p_notes), 2000), ''), v_sets
  );
  v_workout_id := (v_progress ->> 'workout_id')::uuid;

  WITH ordered_sets AS (
    SELECT id, row_number() OVER (ORDER BY sequence)::int AS set_index, tempo, rest_seconds
    FROM public.workout_session_sets WHERE session_id = p_session_id AND user_id = v_user
  )
  UPDATE public.workout_sets AS saved
    SET tempo = ordered_sets.tempo, rest_seconds = ordered_sets.rest_seconds
    FROM ordered_sets
    WHERE saved.workout_id = v_workout_id AND saved.set_index = ordered_sets.set_index;

  UPDATE public.workout_sessions SET status = 'completed', completed_at = now(),
    workout_id = v_workout_id, notes = left(btrim(p_notes), 2000),
    rest_state = 'idle', rest_started_at = NULL, rest_ends_at = NULL,
    rest_remaining_seconds = NULL, revision = revision + 1, updated_at = now()
    WHERE id = p_session_id RETURNING * INTO v_session;

  v_result := jsonb_build_object(
    'ok', true, 'session', to_jsonb(v_session), 'workout_id', v_workout_id, 'progress', v_progress
  );
  INSERT INTO public.workout_session_operations
    (user_id, operation_id, session_id, operation_type, result)
    VALUES (v_user, p_operation_id, p_session_id, 'finish', v_result);
  RETURN v_result;
END;
$$;

REVOKE ALL ON FUNCTION public.workout_operation_lock(uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.start_workout_session(uuid, uuid, text, uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.record_workout_session_set(uuid, uuid, uuid, int, uuid, int, numeric, int, text, int, boolean) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.update_workout_rest(uuid, uuid, int, text, int) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.finish_workout_session(uuid, uuid, int, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.start_workout_session(uuid, uuid, text, uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.record_workout_session_set(uuid, uuid, uuid, int, uuid, int, numeric, int, text, int, boolean) TO authenticated;
GRANT EXECUTE ON FUNCTION public.update_workout_rest(uuid, uuid, int, text, int) TO authenticated;
GRANT EXECUTE ON FUNCTION public.finish_workout_session(uuid, uuid, int, text) TO authenticated;
