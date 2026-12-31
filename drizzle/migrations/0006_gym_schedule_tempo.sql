ALTER TABLE public.workout_routines
  ADD COLUMN scheduled_weekdays smallint[] NOT NULL DEFAULT '{}'
    CHECK (
      cardinality(scheduled_weekdays) <= 7 AND
      scheduled_weekdays <@ ARRAY[0, 1, 2, 3, 4, 5, 6]::smallint[] AND
      array_position(scheduled_weekdays, NULL) IS NULL
    );

ALTER TABLE public.workout_routine_exercises
  ADD COLUMN tempo_eccentric_seconds int NOT NULL DEFAULT 3
    CHECK (tempo_eccentric_seconds BETWEEN 0 AND 60),
  ADD COLUMN tempo_pause_seconds int NOT NULL DEFAULT 1
    CHECK (tempo_pause_seconds BETWEEN 0 AND 60),
  ADD COLUMN tempo_concentric_seconds int NOT NULL DEFAULT 2
    CHECK (tempo_concentric_seconds BETWEEN 0 AND 60);