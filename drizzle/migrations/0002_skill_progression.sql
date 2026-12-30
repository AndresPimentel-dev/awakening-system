-- Persisted skill progression. Existing skills remain unlocked and retain their current mastery.
ALTER TABLE public.skills
  ADD COLUMN origin text NOT NULL DEFAULT 'ai' CHECK (origin IN ('system', 'player', 'ai')),
  ADD COLUMN unlocked_at timestamptz,
  ADD COLUMN unlock_level int NOT NULL DEFAULT 2 CHECK (unlock_level BETWEEN 1 AND 50),
  ADD COLUMN unlock_xp int NOT NULL DEFAULT 100 CHECK (unlock_xp BETWEEN 0 AND 1000000),
  ADD COLUMN unlock_attribute text CHECK (unlock_attribute IN ('strength', 'intellect', 'discipline', 'vitality', 'social', 'creativity')),
  ADD COLUMN unlock_attribute_value int NOT NULL DEFAULT 11 CHECK (unlock_attribute_value BETWEEN 0 AND 1000),
  ADD COLUMN prerequisite_mastery int NOT NULL DEFAULT 40 CHECK (prerequisite_mastery BETWEEN 0 AND 100),
  ADD COLUMN specialization text,
  ADD COLUMN skill_level int NOT NULL DEFAULT 1 CHECK (skill_level BETWEEN 1 AND 5),
  ADD COLUMN max_level int NOT NULL DEFAULT 1 CHECK (max_level BETWEEN 1 AND 5),
  ADD COLUMN upgrade_xp_cost int NOT NULL DEFAULT 0 CHECK (upgrade_xp_cost BETWEEN 0 AND 10000),
  ADD COLUMN effects jsonb NOT NULL DEFAULT '[]'::jsonb
    CHECK (jsonb_typeof(effects) = 'array' AND jsonb_array_length(effects) <= 6);

UPDATE public.skills
SET origin = CASE WHEN is_custom THEN 'player' ELSE 'system' END,
    unlocked_at = COALESCE(unlocked_at, created_at),
    unlock_level = 1,
    unlock_xp = 0,
    unlock_attribute = CASE domain
      WHEN 'Carrera e Inteligencia' THEN 'intellect'
      WHEN 'Evolucion Fisica' THEN 'strength'
      WHEN 'Conocimiento y Aprendizaje' THEN 'intellect'
      WHEN 'Inteligencia Social' THEN 'social'
      WHEN 'Creatividad y Artes' THEN 'creativity'
      WHEN 'Pensamiento Estrategico' THEN 'discipline'
      ELSE 'vitality' END,
    unlock_attribute_value = 0,
    specialization = domain,
    skill_level = 1,
    max_level = 1,
    upgrade_xp_cost = 0,
    effects = '[]'::jsonb;

CREATE TABLE public.skill_upgrade_purchases (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(user_id) ON DELETE CASCADE,
  skill_id uuid NOT NULL REFERENCES public.skills(id) ON DELETE RESTRICT,
  skill_level int NOT NULL CHECK (skill_level BETWEEN 2 AND 5),
  xp_cost int NOT NULL CHECK (xp_cost BETWEEN 1 AND 10000),
  effect jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (skill_id, skill_level)
);
CREATE INDEX skill_upgrade_user_idx ON public.skill_upgrade_purchases(user_id, created_at DESC);
ALTER TABLE public.skill_upgrade_purchases ENABLE ROW LEVEL SECURITY;
GRANT SELECT ON public.skill_upgrade_purchases TO authenticated;
GRANT ALL ON public.skill_upgrade_purchases TO service_role;
CREATE POLICY skill_upgrade_select_own ON public.skill_upgrade_purchases FOR SELECT TO authenticated
  USING ((select auth.uid()) = user_id);

CREATE OR REPLACE FUNCTION public.guard_skill_write() RETURNS trigger
LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
  IF current_user IN ('authenticated', 'anon') THEN
    IF TG_OP = 'INSERT' THEN
      IF (SELECT count(*) FROM public.skills WHERE user_id = auth.uid()) >= 40 THEN
        RAISE EXCEPTION 'Límite de habilidades alcanzado';
      END IF;
      NEW.user_id := auth.uid();
      NEW.origin := 'player';
      NEW.is_custom := true;
      NEW.mastery := 0;
      NEW.confidence := 'baja';
      NEW.last_practice_date := NULL;
      NEW.unlocked_at := now();
      NEW.unlock_level := 1;
      NEW.unlock_xp := 0;
      NEW.unlock_attribute := CASE NEW.domain
        WHEN 'Carrera e Inteligencia' THEN 'intellect'
        WHEN 'Evolucion Fisica' THEN 'strength'
        WHEN 'Conocimiento y Aprendizaje' THEN 'intellect'
        WHEN 'Inteligencia Social' THEN 'social'
        WHEN 'Creatividad y Artes' THEN 'creativity'
        WHEN 'Pensamiento Estrategico' THEN 'discipline'
        ELSE 'vitality' END;
      NEW.unlock_attribute_value := 0;
      NEW.prerequisite_mastery := 40;
      NEW.specialization := left(NEW.domain, 80);
      NEW.skill_level := 1;
      NEW.max_level := 1;
      NEW.upgrade_xp_cost := 0;
      NEW.effects := '[]'::jsonb;
    ELSE
      NEW.user_id := OLD.user_id;
      NEW.origin := OLD.origin;
      NEW.is_custom := OLD.is_custom;
      NEW.mastery := OLD.mastery;
      NEW.confidence := OLD.confidence;
      NEW.last_practice_date := OLD.last_practice_date;
      NEW.unlocked_at := OLD.unlocked_at;
      NEW.unlock_level := OLD.unlock_level;
      NEW.unlock_xp := OLD.unlock_xp;
      NEW.unlock_attribute := OLD.unlock_attribute;
      NEW.unlock_attribute_value := OLD.unlock_attribute_value;
      NEW.prerequisite_mastery := OLD.prerequisite_mastery;
      NEW.specialization := OLD.specialization;
      NEW.skill_level := OLD.skill_level;
      NEW.max_level := OLD.max_level;
      NEW.upgrade_xp_cost := OLD.upgrade_xp_cost;
      NEW.effects := OLD.effects;
      IF OLD.origin <> 'player' THEN
        NEW.name := OLD.name;
        NEW.domain := OLD.domain;
        NEW.description := OLD.description;
        NEW.next_action := OLD.next_action;
      END IF;
      NEW.updated_at := now();
    END IF;
  ELSIF TG_OP = 'INSERT' AND NOT NEW.is_custom THEN
    NEW.origin := 'system';
    NEW.unlocked_at := COALESCE(NEW.unlocked_at, now());
    NEW.unlock_level := 1;
    NEW.unlock_xp := 0;
    NEW.unlock_attribute_value := 0;
    NEW.skill_level := 1;
    NEW.max_level := 1;
    NEW.upgrade_xp_cost := 0;
    NEW.effects := '[]'::jsonb;
    NEW.unlock_attribute := CASE NEW.domain
      WHEN 'Carrera e Inteligencia' THEN 'intellect'
      WHEN 'Evolucion Fisica' THEN 'strength'
      WHEN 'Conocimiento y Aprendizaje' THEN 'intellect'
      WHEN 'Inteligencia Social' THEN 'social'
      WHEN 'Creatividad y Artes' THEN 'creativity'
      WHEN 'Pensamiento Estrategico' THEN 'discipline'
      ELSE 'vitality' END;
    NEW.specialization := COALESCE(NEW.specialization, left(NEW.domain, 80));
  ELSIF TG_OP = 'INSERT' AND NEW.origin = 'ai' THEN
    IF (SELECT count(*) FROM public.skills WHERE user_id = NEW.user_id) >= 40 THEN
      RAISE EXCEPTION 'Límite de habilidades alcanzado';
    END IF;
    IF NEW.unlock_attribute IS NULL THEN
      NEW.unlock_attribute := CASE NEW.domain
        WHEN 'Carrera e Inteligencia' THEN 'intellect'
        WHEN 'Evolucion Fisica' THEN 'strength'
        WHEN 'Conocimiento y Aprendizaje' THEN 'intellect'
        WHEN 'Inteligencia Social' THEN 'social'
        WHEN 'Creatividad y Artes' THEN 'creativity'
        WHEN 'Pensamiento Estrategico' THEN 'discipline'
        ELSE 'vitality' END;
    END IF;
    NEW.unlocked_at := NULL;
    NEW.specialization := COALESCE(NEW.specialization, left(NEW.domain, 80));
  ELSIF NEW.unlock_attribute IS NULL THEN
    NEW.unlock_attribute := CASE NEW.domain
      WHEN 'Carrera e Inteligencia' THEN 'intellect'
      WHEN 'Evolucion Fisica' THEN 'strength'
      WHEN 'Conocimiento y Aprendizaje' THEN 'intellect'
      WHEN 'Inteligencia Social' THEN 'social'
      WHEN 'Creatividad y Artes' THEN 'creativity'
      WHEN 'Pensamiento Estrategico' THEN 'discipline'
      ELSE 'vitality' END;
    NEW.specialization := COALESCE(NEW.specialization, left(NEW.domain, 80));
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER skills_guard_progression BEFORE INSERT OR UPDATE ON public.skills
  FOR EACH ROW EXECUTE FUNCTION public.guard_skill_write();

CREATE OR REPLACE FUNCTION public.guard_player_attribute_write() RETURNS trigger
LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
  IF current_user NOT IN ('authenticated', 'anon') THEN RETURN NEW; END IF;
  IF TG_OP = 'INSERT' THEN
    NEW.user_id := auth.uid();
    NEW.strength := 10;
    NEW.intellect := 10;
    NEW.discipline := 10;
    NEW.vitality := 10;
    NEW.social := 10;
    NEW.creativity := 10;
    NEW.streak_days := 0;
    NEW.last_activity_date := NULL;
  ELSE
    NEW.user_id := OLD.user_id;
    NEW.strength := OLD.strength;
    NEW.intellect := OLD.intellect;
    NEW.discipline := OLD.discipline;
    NEW.vitality := OLD.vitality;
    NEW.creativity := OLD.creativity;
    NEW.social := OLD.social;
    NEW.streak_days := OLD.streak_days;
    NEW.last_activity_date := OLD.last_activity_date;
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER player_attributes_guard_progression BEFORE INSERT OR UPDATE ON public.player_attributes
  FOR EACH ROW EXECUTE FUNCTION public.guard_player_attribute_write();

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
      IF NOT FOUND OR v_target.skill_level >= v_target.max_level OR v_target.origin NOT IN ('ai', 'system') THEN
        RAISE EXCEPTION 'La propuesta no creó una mejora de habilidad válida';
      END IF;
    ELSE
      RAISE EXCEPTION 'Tipo de recomendación de habilidad no válido';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER ai_recommendations_payload_guard BEFORE UPDATE ON public.ai_recommendations
  FOR EACH ROW EXECUTE FUNCTION public.guard_ai_recommendation_write();

CREATE OR REPLACE FUNCTION public.guard_skill_prerequisite_write() RETURNS trigger
LANGUAGE plpgsql SET search_path = '' AS $$
DECLARE v_child public.skills;
BEGIN
  IF current_user NOT IN ('authenticated', 'anon') THEN
    IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
    RETURN NEW;
  END IF;
  SELECT * INTO v_child FROM public.skills WHERE id = COALESCE(NEW.skill_id, OLD.skill_id)
    AND user_id = auth.uid();
  IF NOT FOUND THEN RAISE EXCEPTION 'Habilidad no encontrada'; END IF;
  IF v_child.origin <> 'player' THEN RAISE EXCEPTION 'Los requisitos de esta habilidad no se pueden cambiar'; END IF;
  IF TG_OP = 'INSERT' AND NOT EXISTS (
    SELECT 1 FROM public.skills WHERE id = NEW.prerequisite_id AND user_id = auth.uid()
  ) THEN RAISE EXCEPTION 'Requisito no válido'; END IF;
  IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER skill_prerequisites_guard_progression BEFORE INSERT OR DELETE ON public.skill_prerequisites
  FOR EACH ROW EXECUTE FUNCTION public.guard_skill_prerequisite_write();

CREATE FUNCTION public.sync_skill_unlocks() RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE v_user uuid; v_before int; v_xp int; v_level int; v_attrs public.player_attributes; v_skill public.skills;
  v_unlocked jsonb := '[]'::jsonb; v_changed boolean;
BEGIN
  SELECT o_user, o_before INTO v_user, v_before FROM public.begin_progress();
  SELECT COALESCE(sum(amount), 0)::int INTO v_xp FROM public.xp_transactions WHERE user_id = v_user;
  v_level := public.xp_level(v_xp);
  SELECT * INTO v_attrs FROM public.player_attributes WHERE user_id = v_user;
  LOOP
    v_changed := false;
    FOR v_skill IN SELECT * FROM public.skills WHERE user_id = v_user AND unlocked_at IS NULL FOR UPDATE LOOP
      IF v_level < v_skill.unlock_level OR v_xp < v_skill.unlock_xp THEN CONTINUE; END IF;
      IF v_skill.unlock_attribute IS NOT NULL AND
        COALESCE((to_jsonb(v_attrs) ->> v_skill.unlock_attribute)::int, 0) < v_skill.unlock_attribute_value THEN CONTINUE; END IF;
      IF EXISTS (
        SELECT 1 FROM public.skill_prerequisites p JOIN public.skills parent ON parent.id = p.prerequisite_id
        WHERE p.skill_id = v_skill.id AND p.user_id = v_user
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
REVOKE ALL ON FUNCTION public.sync_skill_unlocks() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.sync_skill_unlocks() TO authenticated;

CREATE OR REPLACE FUNCTION public.upgrade_skill(p_skill_id uuid) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE v_user uuid; v_before int; v_skill public.skills; v_next int; v_earned int; v_spent int; v_effect jsonb;
BEGIN
  SELECT o_user, o_before INTO v_user, v_before FROM public.begin_progress();
  SELECT * INTO v_skill FROM public.skills WHERE id = p_skill_id AND user_id = v_user FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Habilidad no encontrada'; END IF;
  IF v_skill.unlocked_at IS NULL THEN RAISE EXCEPTION 'Habilidad bloqueada'; END IF;
  v_next := v_skill.skill_level + 1;
  IF v_next > v_skill.max_level THEN RAISE EXCEPTION 'No hay mejoras disponibles'; END IF;
  IF v_skill.upgrade_xp_cost <= 0 THEN RAISE EXCEPTION 'Esta habilidad no tiene un coste de mejora válido'; END IF;
  SELECT COALESCE(sum(amount), 0)::int INTO v_earned FROM public.xp_transactions WHERE user_id = v_user;
  SELECT COALESCE(sum(xp_cost), 0)::int INTO v_spent FROM public.skill_upgrade_purchases WHERE user_id = v_user;
  IF v_earned - v_spent < v_skill.upgrade_xp_cost THEN RAISE EXCEPTION 'XP insuficiente'; END IF;
  SELECT e.value INTO v_effect FROM jsonb_array_elements(v_skill.effects) AS e(value)
    WHERE COALESCE((e.value ->> 'level')::int, 0) = v_next LIMIT 1;
  INSERT INTO public.skill_upgrade_purchases (user_id, skill_id, skill_level, xp_cost, effect)
    VALUES (v_user, v_skill.id, v_next, v_skill.upgrade_xp_cost, COALESCE(v_effect, '{}'::jsonb));
  UPDATE public.skills SET skill_level = v_next, updated_at = now() WHERE id = v_skill.id;
  RETURN jsonb_build_object('skill_id', v_skill.id, 'skill_level', v_next,
    'xp_cost', v_skill.upgrade_xp_cost, 'xp_available', v_earned - v_spent - v_skill.upgrade_xp_cost,
    'effect', COALESCE(v_effect, '{}'::jsonb));
END;
$$;
REVOKE ALL ON FUNCTION public.upgrade_skill(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.upgrade_skill(uuid) TO authenticated;

CREATE FUNCTION public.accept_ai_skill_recommendation(p_id uuid) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE v_user uuid := auth.uid(); v_rec public.ai_recommendations; v_p jsonb; v_action text;
  v_name text; v_domain text; v_parent_id uuid; v_skill_id uuid; v_level int; v_xp int;
  v_attribute text; v_attribute_value int; v_mastery int; v_max int; v_cost int; v_effects jsonb;
  v_target public.skills; v_next int; v_effect text;
BEGIN
  IF v_user IS NULL THEN RAISE EXCEPTION 'No autenticado'; END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended(v_user::text, 0));
  SELECT * INTO v_rec FROM public.ai_recommendations WHERE id = p_id AND user_id = v_user FOR UPDATE;
  IF NOT FOUND OR v_rec.rec_type <> 'skill' THEN RAISE EXCEPTION 'Propuesta de habilidad no encontrada'; END IF;
  IF v_rec.status NOT IN ('nuevo', 'pospuesto') THEN RAISE EXCEPTION 'Recomendación ya resuelta'; END IF;
  v_p := v_rec.payload;
  v_action := COALESCE(v_p ->> 'proposal_type', 'new_skill');

  IF v_action = 'upgrade' THEN
    SELECT * INTO v_target FROM public.skills WHERE user_id = v_user
      AND lower(name) = lower(v_p ->> 'target_skill') FOR UPDATE;
    IF NOT FOUND OR v_target.unlocked_at IS NULL THEN RAISE EXCEPTION 'Habilidad objetivo no disponible'; END IF;
    v_next := v_target.skill_level + 1;
    IF v_next > 5 THEN RAISE EXCEPTION 'La habilidad alcanzó su límite de nivel'; END IF;
    IF v_next <= v_target.max_level THEN RAISE EXCEPTION 'La mejora ya está disponible'; END IF;
    IF COALESCE(jsonb_typeof(v_p -> 'effects'), '') <> 'array'
      OR COALESCE(jsonb_array_length(v_p -> 'effects'), 0) < 1 THEN
      RAISE EXCEPTION 'La mejora debe definir su efecto';
    END IF;
    IF COALESCE(v_p ->> 'upgrade_xp_cost', '') !~ '^[1-9][0-9]{0,4}$' THEN
      RAISE EXCEPTION 'Coste de mejora no válido';
    END IF;
    v_effect := left(v_p -> 'effects' ->> 0, 300);
    IF COALESCE(btrim(v_effect), '') = '' THEN RAISE EXCEPTION 'Efecto de mejora no válido'; END IF;
    UPDATE public.skills SET
      max_level = v_next,
      upgrade_xp_cost = (v_p ->> 'upgrade_xp_cost')::int,
      effects = effects || jsonb_build_array(jsonb_build_object('level', v_next, 'description', v_effect)),
      updated_at = now()
    WHERE id = v_target.id;
    v_skill_id := v_target.id;
  ELSIF v_action = 'new_skill' THEN
    v_name := left(btrim(COALESCE(v_p ->> 'name', '')), 60);
    v_domain := v_p ->> 'domain';
    IF char_length(v_name) < 2 OR v_domain NOT IN (
      'Carrera e Inteligencia', 'Evolucion Fisica', 'Conocimiento y Aprendizaje',
      'Inteligencia Social', 'Creatividad y Artes', 'Pensamiento Estrategico', 'Dominio de la Vida'
    ) THEN RAISE EXCEPTION 'Propuesta de habilidad no válida'; END IF;
    IF (SELECT count(*) FROM public.skills WHERE user_id = v_user) >= 40 THEN RAISE EXCEPTION 'Límite de habilidades alcanzado'; END IF;
    IF EXISTS (SELECT 1 FROM public.skills WHERE user_id = v_user AND lower(name) = lower(v_name)) THEN
      RAISE EXCEPTION 'Habilidad repetida';
    END IF;
    IF (v_p ? 'unlock_level' AND COALESCE(v_p ->> 'unlock_level', '') !~ '^[1-9][0-9]?$')
      OR (v_p ? 'unlock_xp' AND COALESCE(v_p ->> 'unlock_xp', '') !~ '^[0-9]{1,7}$')
      OR (v_p ? 'attribute_value' AND COALESCE(v_p ->> 'attribute_value', '') !~ '^[0-9]{1,3}$')
      OR (v_p ? 'prerequisite_mastery' AND COALESCE(v_p ->> 'prerequisite_mastery', '') !~ '^[0-9]{1,3}$')
      OR (v_p ? 'max_level' AND COALESCE(v_p ->> 'max_level', '') !~ '^[1-5]$') THEN
      RAISE EXCEPTION 'Requisitos de desbloqueo no válidos';
    END IF;
    v_level := COALESCE(NULLIF(v_p ->> 'unlock_level', '')::int, 2);
    v_xp := COALESCE(NULLIF(v_p ->> 'unlock_xp', '')::int, 100);
    v_attribute_value := COALESCE(NULLIF(v_p ->> 'attribute_value', '')::int, 11);
    v_mastery := COALESCE(NULLIF(v_p ->> 'prerequisite_mastery', '')::int, 40);
    v_max := COALESCE(NULLIF(v_p ->> 'max_level', '')::int, 1);
    v_cost := CASE WHEN COALESCE(v_p ->> 'upgrade_xp_cost', '') ~ '^[0-9]{1,5}$'
      THEN (v_p ->> 'upgrade_xp_cost')::int ELSE 0 END;
    IF v_level < 2 OR v_xp < 100 OR v_attribute_value < 11 OR v_mastery NOT BETWEEN 20 AND 80 THEN
      RAISE EXCEPTION 'La propuesta no respeta el mínimo de progresión';
    END IF;
    IF COALESCE(jsonb_typeof(v_p -> 'effects'), 'array') <> 'array'
      OR jsonb_array_length(COALESCE(v_p -> 'effects', '[]'::jsonb)) <> v_max - 1
      OR (v_max > 1 AND v_cost < 10) THEN
      RAISE EXCEPTION 'La propuesta de niveles requiere coste y efecto por nivel';
    END IF;
    IF EXISTS (
      SELECT 1 FROM jsonb_array_elements(COALESCE(v_p -> 'effects', '[]'::jsonb)) AS effect(value)
      WHERE COALESCE(jsonb_typeof(effect.value), 'null') <> 'string'
        OR COALESCE(char_length(btrim(effect.value #>> '{}')), 0) NOT BETWEEN 1 AND 300
    ) THEN RAISE EXCEPTION 'Efecto no válido'; END IF;
    v_attribute := CASE v_domain
      WHEN 'Carrera e Inteligencia' THEN 'intellect'
      WHEN 'Evolucion Fisica' THEN 'strength'
      WHEN 'Conocimiento y Aprendizaje' THEN 'intellect'
      WHEN 'Inteligencia Social' THEN 'social'
      WHEN 'Creatividad y Artes' THEN 'creativity'
      WHEN 'Pensamiento Estrategico' THEN 'discipline'
      ELSE 'vitality' END;
    SELECT id INTO v_parent_id FROM public.skills WHERE user_id = v_user
      AND lower(name) = lower(v_p ->> 'parent_skill') LIMIT 1;
    IF v_parent_id IS NULL THEN
      SELECT s.id INTO v_parent_id FROM public.skills s
      WHERE s.user_id = v_user AND s.unlocked_at IS NOT NULL
        AND NOT EXISTS (SELECT 1 FROM public.skill_prerequisites p WHERE p.skill_id = s.id)
      ORDER BY (s.domain = v_domain) DESC, s.mastery DESC, s.created_at
      LIMIT 1;
    END IF;
    IF v_parent_id IS NULL THEN RAISE EXCEPTION 'No existe una habilidad previa para conectar la propuesta'; END IF;
    INSERT INTO public.skills (user_id, name, domain, description, next_action, is_custom, origin, unlocked_at,
      unlock_level, unlock_xp, unlock_attribute, unlock_attribute_value, prerequisite_mastery, specialization,
      skill_level, max_level, upgrade_xp_cost, effects,
      position_x, position_y)
    VALUES (v_user, v_name, v_domain, left(v_p ->> 'description', 300), left(v_p ->> 'next_action', 300), true, 'ai', NULL,
      v_level, v_xp, v_attribute, v_attribute_value, v_mastery,
      left(COALESCE(NULLIF(v_p ->> 'specialization', ''), v_domain), 80),
      1, v_max, v_cost,
      (SELECT COALESCE(jsonb_agg(jsonb_build_object('level', ordinal + 1, 'description', left(effect, 300)) ORDER BY ordinal), '[]'::jsonb)
        FROM jsonb_array_elements_text(COALESCE(v_p -> 'effects', '[]'::jsonb)) WITH ORDINALITY AS e(effect, ordinal)),
      COALESCE((SELECT max(position_x) + 140 FROM public.skills WHERE user_id = v_user), 0),
      COALESCE((SELECT max(position_y) + 100 FROM public.skills WHERE user_id = v_user), 0))
    RETURNING id INTO v_skill_id;
    INSERT INTO public.skill_prerequisites (user_id, skill_id, prerequisite_id)
      VALUES (v_user, v_skill_id, v_parent_id);
  ELSE
    RAISE EXCEPTION 'Tipo de propuesta no válido';
  END IF;

  UPDATE public.ai_recommendations SET status = 'aceptado', snoozed_until = NULL WHERE id = p_id;
  RETURN jsonb_build_object('status', 'aceptado', 'kind', CASE WHEN v_action = 'upgrade' THEN 'skill_upgrade' ELSE 'skill' END,
    'created_id', v_skill_id);
END;
$$;
REVOKE ALL ON FUNCTION public.accept_ai_skill_recommendation(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.accept_ai_skill_recommendation(uuid) TO authenticated;

CREATE OR REPLACE FUNCTION public.log_skill_assessment(p_skill_id uuid, p_mastery int, p_confidence text, p_evidence text DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE v_user uuid; v_before int; v_skill public.skills; v_today date; v_fresh boolean;
BEGIN
  SELECT o_user, o_before INTO v_user, v_before FROM public.begin_progress();
  IF p_mastery IS NULL OR p_mastery < 0 OR p_mastery > 100 THEN RAISE EXCEPTION 'Maestria fuera de rango'; END IF;
  IF p_confidence NOT IN ('baja', 'media', 'alta') THEN RAISE EXCEPTION 'Confianza no válida'; END IF;
  SELECT * INTO v_skill FROM public.skills WHERE id = p_skill_id AND user_id = v_user FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Habilidad no encontrada'; END IF;
  IF v_skill.unlocked_at IS NULL THEN RAISE EXCEPTION 'Habilidad bloqueada'; END IF;
  v_today := public.player_today(v_user);
  v_fresh := NOT EXISTS (SELECT 1 FROM public.skill_assessments WHERE skill_id = p_skill_id
      AND (created_at AT TIME ZONE public.player_tz(v_user))::date = v_today)
    AND (SELECT entries FROM public.xp_from_source_today(v_user, 'practica')) < 3;
  UPDATE public.skills SET mastery = p_mastery, confidence = p_confidence,
    last_practice_date = v_today, updated_at = now() WHERE id = p_skill_id;
  INSERT INTO public.skill_assessments (user_id, skill_id, mastery, confidence, evidence)
    VALUES (v_user, p_skill_id, p_mastery, p_confidence, left(p_evidence, 1000));
  PERFORM public.grant_xp(v_user, CASE WHEN v_fresh THEN 15 ELSE 0 END, 'practica', v_skill.name,
    public.category_attribute(v_skill.domain));
  PERFORM public.sync_skill_unlocks();
  RETURN public.progress_result(v_user, v_before, jsonb_build_object('mastery', p_mastery, 'previous', v_skill.mastery));
END;
$$;
