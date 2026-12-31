import { describe, expect, it } from "vitest";
import { levelFromXp, questReward, rankFromXp } from "@/lib/progression";
import { calculateSkillProgression } from "@/lib/skill-progression";
import { layoutSkillTree } from "@/lib/skill-tree-layout";
import type { PlayerAttributes, Skill, SkillPrereq } from "@/lib/types";

function skill(id: string, domain: string, mastery = 0, overrides: Partial<Skill> = {}): Skill {
  const attributeByDomain: Record<string, Skill["unlock_attribute"]> = {
    "Carrera e Inteligencia": "intellect",
    "Evolucion Fisica": "strength",
    "Conocimiento y Aprendizaje": "intellect",
    "Inteligencia Social": "social",
    "Creatividad y Artes": "creativity",
    "Pensamiento Estrategico": "discipline",
    "Dominio de la Vida": "vitality",
  };
  const attribute = attributeByDomain[domain] ?? "discipline";
  return {
    id,
    user_id: "player",
    name: id,
    domain,
    description: null,
    mastery,
    demonstrated_mastery: 0,
    confidence: "media",
    last_practice_date: null,
    next_action: null,
    position_x: 0,
    position_y: 0,
    is_custom: false,
    origin: "system",
    unlocked_at: "2026-01-01T00:00:00Z",
    unlock_level: 1,
    unlock_xp: 0,
    unlock_attribute: attribute,
    unlock_attribute_value: 0,
    prerequisite_mastery: 40,
    specialization: domain,
    skill_level: 1,
    max_level: 1,
    upgrade_xp_cost: 0,
    effects: [],
    ...overrides,
  };
}

const baseAttributes: PlayerAttributes = {
  id: "attributes",
  user_id: "player",
  strength: 10,
  intellect: 10,
  discipline: 10,
  vitality: 10,
  social: 10,
  creativity: 10,
  streak_days: 0,
  last_activity_date: null,
};

describe("player progression", () => {
  it("lays out roots on a central trunk and descendants in stable domain branches", () => {
    const root = skill("Root", "Carrera e Inteligencia", 0, { specialization: "Core" });
    const career = skill("Career branch", "Carrera e Inteligencia", 0, {
      specialization: "Software",
      position_x: 900,
      position_y: -300,
    });
    const physical = skill("Physical branch", "Evolucion Fisica", 0, {
      specialization: "Strength",
    });
    const prerequisites: SkillPrereq[] = [
      { id: "career-edge", skill_id: career.id, prerequisite_id: root.id },
      { id: "physical-edge", skill_id: physical.id, prerequisite_id: root.id },
    ];

    const positions = layoutSkillTree([root, career, physical], prerequisites);
    const repeated = layoutSkillTree([root, career, physical], prerequisites);

    expect(positions.get(root.id)?.x).toBe(0);
    expect(positions.get(career.id)?.y).toBe(400);
    expect(positions.get(physical.id)?.y).toBe(400);
    expect(positions.get(career.id)?.x).not.toBe(positions.get(physical.id)?.x);
    expect(repeated).toEqual(positions);
  });

  it("keeps the levels and ranks defined in the Bolt project", () => {
    expect(levelFromXp(0)).toBe(1);
    expect(levelFromXp(99)).toBe(1);
    expect(levelFromXp(100)).toBe(2);
    expect(rankFromXp(1599).rank).toBe("E");
    expect(rankFromXp(1600).rank).toBe("D");
    expect(rankFromXp(152100).rank).toBe("S");
  });

  it("previews the reward the server will set", () => {
    expect(questReward("daily", "D")).toBe(50);
    expect(questReward("weekly", "C")).toBe(180);
    expect(questReward("side", "C")).toBe(135);
    expect(questReward("boss", "B")).toBe(480);
  });

  it("requires player level, matching attribute, and demonstrated prerequisite mastery", () => {
    const skills = [
      skill("Python", "Carrera e Inteligencia", 60, {
        unlocked_at: "2026-01-01T00:00:00Z",
        demonstrated_mastery: 60,
      }),
      skill("FastAPI", "Carrera e Inteligencia", 0, {
        unlocked_at: null,
        unlock_level: 3,
        unlock_xp: 400,
        unlock_attribute_value: 14,
      }),
    ];
    const prerequisites: SkillPrereq[] = [
      { id: "edge", skill_id: "FastAPI", prerequisite_id: "Python" },
    ];
    const blocked = calculateSkillProgression(skills, prerequisites, 0, baseAttributes).get(
      "FastAPI",
    );
    expect(blocked?.status).toBe("blocked");
    expect(blocked?.missing).toEqual([
      "Nivel 3 (actual 1)",
      "400 XP total (actual 0)",
      "Intelecto 14 (actual 10)",
    ]);

    const available = calculateSkillProgression(
      [skills[0]!, { ...skills[1]!, unlocked_at: "2026-01-02T00:00:00Z" }],
      prerequisites,
      400,
      { ...baseAttributes, intellect: 14 },
    ).get("FastAPI");
    expect(available?.status).toBe("available");
  });

  it("distinguishes available, unlocked, and maximized skills", () => {
    const requirements = calculateSkillProgression(
      [skill("Python", "Carrera e Inteligencia")],
      [],
      0,
      baseAttributes,
    );
    expect(requirements.get("Python")?.status).toBe("available");
    expect(
      calculateSkillProgression(
        [skill("Python", "Carrera e Inteligencia", 35, { demonstrated_mastery: 35 })],
        [],
        0,
        baseAttributes,
      ).get("Python")?.status,
    ).toBe("unlocked");
    expect(
      calculateSkillProgression(
        [skill("Python", "Carrera e Inteligencia", 100, { demonstrated_mastery: 100 })],
        [],
        0,
        baseAttributes,
      ).get("Python")?.status,
    ).toBe("maximized");
  });

  it("does not let self-assessment satisfy a prerequisite", () => {
    const skills = [
      skill("Python", "Carrera e Inteligencia", 100),
      skill("FastAPI", "Carrera e Inteligencia", 0, { unlocked_at: null }),
    ];
    const prerequisites: SkillPrereq[] = [
      { id: "edge", skill_id: "FastAPI", prerequisite_id: "Python" },
    ];
    const state = calculateSkillProgression(skills, prerequisites, 400, {
      ...baseAttributes,
      intellect: 14,
    });
    expect(state.get("FastAPI")?.status).toBe("blocked");
    expect(state.get("FastAPI")?.missing).toContain(
      "Python con dominio demostrado al 40% (actual 0%)",
    );
  });

  it("lets different attributes open different specialization branches", () => {
    const skills = [
      skill("Python", "Carrera e Inteligencia", 50, {
        unlocked_at: "2026-01-01T00:00:00Z",
        demonstrated_mastery: 50,
      }),
      skill("FastAPI", "Carrera e Inteligencia", 0, {
        unlocked_at: null,
        unlock_attribute_value: 14,
      }),
      skill("Networking", "Inteligencia Social", 0, {
        unlocked_at: null,
        unlock_attribute_value: 14,
      }),
    ];
    const prerequisites: SkillPrereq[] = [
      { id: "edge-1", skill_id: "FastAPI", prerequisite_id: "Python" },
      { id: "edge-2", skill_id: "Networking", prerequisite_id: "Python" },
    ];
    const state = calculateSkillProgression(skills, prerequisites, 400, {
      ...baseAttributes,
      intellect: 14,
    });
    expect(state.get("FastAPI")?.status).toBe("available");
    expect(state.get("Networking")?.status).toBe("blocked");
  });
});
