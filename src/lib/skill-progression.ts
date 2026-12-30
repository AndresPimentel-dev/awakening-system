import type { PlayerAttributes, Skill, SkillPrereq } from "./types";
import { levelFromXp } from "./progression";

export type SkillNodeStatus = "blocked" | "available" | "unlocked" | "maximized";
type AttributeKey = "strength" | "intellect" | "discipline" | "vitality" | "social" | "creativity";

const ATTRIBUTE_LABEL: Record<AttributeKey, string> = {
  strength: "Fuerza",
  intellect: "Intelecto",
  discipline: "Disciplina",
  vitality: "Vitalidad",
  social: "Social",
  creativity: "Creatividad",
};

export interface SkillProgression {
  status: SkillNodeStatus;
  depth: number;
  requiredLevel: number;
  requiredXp: number;
  attributeLabel: string;
  requiredAttribute: number;
  currentAttribute: number;
  missing: string[];
}

export function calculateSkillProgression(
  skills: Skill[],
  prerequisites: SkillPrereq[],
  totalXp: number,
  attributes: PlayerAttributes | null,
): Map<string, SkillProgression> {
  const skillById = new Map(skills.map((skill) => [skill.id, skill]));
  const parentsById = new Map<string, string[]>();
  for (const edge of prerequisites) {
    const parents = parentsById.get(edge.skill_id) ?? [];
    parents.push(edge.prerequisite_id);
    parentsById.set(edge.skill_id, parents);
  }

  const depths = new Map<string, number>();
  const getDepth = (id: string, path: Set<string> = new Set()): number => {
    const cached = depths.get(id);
    if (cached !== undefined) return cached;
    if (path.has(id)) return 1;
    const nextPath = new Set(path).add(id);
    const parents = parentsById.get(id) ?? [];
    const depth =
      parents.length === 0
        ? 1
        : Math.min(12, Math.max(...parents.map((parent) => getDepth(parent, nextPath) + 1)));
    depths.set(id, depth);
    return depth;
  };

  const playerLevel = levelFromXp(totalXp);
  const progressions = new Map<string, SkillProgression>();
  for (const skill of skills) {
    const depth = getDepth(skill.id);
    const requiredLevel = skill.unlock_level;
    const requiredXp = skill.unlock_xp;
    const attributeKey = skill.unlock_attribute;
    const attributeLabel = attributeKey ? ATTRIBUTE_LABEL[attributeKey] : "Atributo";
    const requiredAttribute = skill.unlock_attribute_value;
    const currentAttribute = attributeKey ? (attributes?.[attributeKey] ?? 10) : 0;
    const missing: string[] = [];

    if (skill.unlocked_at === null && playerLevel < requiredLevel)
      missing.push(`Nivel ${requiredLevel} (actual ${playerLevel})`);
    if (skill.unlocked_at === null && totalXp < requiredXp)
      missing.push(`${requiredXp} XP total (actual ${totalXp})`);
    if (skill.unlocked_at === null && attributeKey && currentAttribute < requiredAttribute)
      missing.push(`${attributeLabel} ${requiredAttribute} (actual ${currentAttribute})`);
    for (const parentId of parentsById.get(skill.id) ?? []) {
      const parent = skillById.get(parentId);
      if (
        skill.unlocked_at === null &&
        parent &&
        (parent.unlocked_at === null || parent.demonstrated_mastery < skill.prerequisite_mastery)
      ) {
        missing.push(
          `${parent.name} con dominio demostrado al ${skill.prerequisite_mastery}% (actual ${parent.demonstrated_mastery}%)`,
        );
      }
    }
    const availableForUnlock = skill.unlocked_at === null && missing.length === 0;
    if (availableForUnlock) missing.push("Desbloqueo pendiente de sincronización");

    const status: SkillNodeStatus = availableForUnlock
      ? "available"
      : skill.unlocked_at === null
        ? "blocked"
        : skill.demonstrated_mastery >= 100
          ? "maximized"
          : skill.demonstrated_mastery > 0
            ? "unlocked"
            : "available";
    progressions.set(skill.id, {
      status,
      depth,
      requiredLevel,
      requiredXp,
      attributeLabel,
      requiredAttribute,
      currentAttribute,
      missing,
    });
  }
  return progressions;
}
