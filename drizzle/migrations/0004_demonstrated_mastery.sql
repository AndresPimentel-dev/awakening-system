-- Keep self-assessment for reflection, but require verified skill-linked missions for progression.
ALTER TABLE public.skills
  ADD COLUMN demonstrated_mastery int NOT NULL DEFAULT 0
    CHECK (demonstrated_mastery BETWEEN 0 AND 100);

-- Preserve progress supported by historical verified completions; self-reported missions do not count.
UPDATE public.skills AS s
SET demonstrated_mastery = LEAST(100, verified.completion_count * 25)
FROM (
  SELECT q.skill_id, c.user_id, count(*)::int AS completion_count
  FROM public.quest_completions AS c
  JOIN public.quests AS q ON q.id = c.quest_id AND q.user_id = c.user_id
  WHERE q.skill_id IS NOT NULL
    AND (
      c.verification = 'automatic'
      OR (c.verification = 'ai_evaluated' AND EXISTS (
        SELECT 1 FROM public.mission_evaluations AS e
        WHERE e.evidence_id = c.evidence_id AND e.quest_id = c.quest_id
          AND e.user_id = c.user_id AND e.passed
      ))
    )
  GROUP BY q.skill_id, c.user_id
) AS verified
WHERE s.id = verified.skill_id AND s.user_id = verified.user_id;

-- Clients may read this value but cannot initialize or edit it.
CREATE FUNCTION public.guard_demonstrated_mastery_write() RETURNS trigger
LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
  IF current_user IN ('authenticated', 'anon') THEN
    IF TG_OP = 'INSERT' THEN
      NEW.demonstrated_mastery := 0;
    ELSE
      NEW.demonstrated_mastery := OLD.demonstrated_mastery;
    END IF;
  END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.guard_demonstrated_mastery_write() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER skills_00_guard_demonstrated_mastery
  BEFORE INSERT OR UPDATE ON public.skills
  FOR EACH ROW EXECUTE FUNCTION public.guard_demonstrated_mastery_write();

-- Each unique verified completion adds one bounded step to the linked skill.
CREATE FUNCTION public.record_demonstrated_skill_mastery() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF NEW.verification NOT IN ('automatic', 'ai_evaluated') THEN RETURN NEW; END IF;
  IF NEW.verification = 'ai_evaluated' AND (
    NEW.evidence_id IS NULL OR NOT EXISTS (
      SELECT 1 FROM public.mission_evaluations AS e
      WHERE e.evidence_id = NEW.evidence_id AND e.quest_id = NEW.quest_id
        AND e.user_id = NEW.user_id AND e.passed
    )
  ) THEN RETURN NEW; END IF;

  UPDATE public.skills AS s
  SET demonstrated_mastery = LEAST(100, s.demonstrated_mastery + 25), updated_at = now()
  FROM public.quests AS q
  WHERE q.id = NEW.quest_id AND q.user_id = NEW.user_id
    AND q.skill_id = s.id AND s.user_id = NEW.user_id;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.record_demonstrated_skill_mastery() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER quest_completion_demonstrated_mastery
  AFTER INSERT ON public.quest_completions
  FOR EACH ROW EXECUTE FUNCTION public.record_demonstrated_skill_mastery();

-- An already unlocked skill stays unlocked; all future gates use verified mastery.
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
  SELECT COALESCE(sum(amount), 0)::int INTO v_xp
  FROM public.xp_transactions WHERE user_id = p_user;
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
          AND (parent.unlocked_at IS NULL OR parent.demonstrated_mastery < v_skill.prerequisite_mastery)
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

CREATE FUNCTION public.guard_quest_skill_link_write() RETURNS trigger
LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
  IF current_user IN ('authenticated', 'anon') THEN
    IF TG_OP = 'UPDATE' AND OLD.source <> 'player' THEN
      NEW.skill_id := OLD.skill_id;
    ELSIF NEW.skill_id IS NOT NULL AND NOT EXISTS (
      SELECT 1 FROM public.skills WHERE id = NEW.skill_id AND user_id = auth.uid()
    ) THEN
      RAISE EXCEPTION 'Habilidad de misión no válida';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.guard_quest_skill_link_write() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER quests_00_guard_skill_link
  BEFORE INSERT OR UPDATE ON public.quests
  FOR EACH ROW EXECUTE FUNCTION public.guard_quest_skill_link_write();

NOTIFY pgrst, 'reload schema';