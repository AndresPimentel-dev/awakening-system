import { DOMAINS } from "./constants";
import type { Skill, SkillPrereq } from "./types";

export interface SkillTreePosition {
  x: number;
  y: number;
}

export function layoutSkillTree(
  skills: Skill[],
  prerequisites: SkillPrereq[],
): Map<string, SkillTreePosition> {
  const skillById = new Map(skills.map((skill) => [skill.id, skill]));
  const parentsById = new Map<string, string[]>();
  for (const edge of prerequisites) {
    const parents = parentsById.get(edge.skill_id) ?? [];
    parents.push(edge.prerequisite_id);
    parentsById.set(edge.skill_id, parents);
  }

  const depths = new Map<string, number>();
  const depthOf = (id: string, path = new Set<string>()): number => {
    const cached = depths.get(id);
    if (cached !== undefined) return cached;
    if (path.has(id)) return 0;
    const nextPath = new Set(path).add(id);
    const parents = (parentsById.get(id) ?? []).filter((parent) => skillById.has(parent));
    const depth =
      parents.length === 0
        ? 0
        : Math.min(12, Math.max(...parents.map((parent) => depthOf(parent, nextPath) + 1)));
    depths.set(id, depth);
    return depth;
  };

  const positions = new Map<string, SkillTreePosition>();
  const roots = skills
    .filter((skill) => (parentsById.get(skill.id) ?? []).length === 0)
    .sort((a, b) => a.name.localeCompare(b.name, "es"));
  roots.forEach((skill, index) => positions.set(skill.id, { x: 0, y: index * 150 }));

  const domains = [
    ...DOMAINS,
    ...new Set(
      skills.map((skill) => skill.domain).filter((domain) => !DOMAINS.includes(domain as never)),
    ),
  ];
  for (const [domainIndex, domain] of domains.entries()) {
    const branchSkills = skills.filter(
      (skill) => skill.domain === domain && (parentsById.get(skill.id) ?? []).length > 0,
    );
    const specializations = [
      ...new Set(branchSkills.map((skill) => skill.specialization ?? domain)),
    ].sort((a, b) => a.localeCompare(b, "es"));
    let domainX = (domainIndex - (domains.length - 1) / 2) * 500;
    if (Math.abs(domainX) < 280) domainX += domainX < 0 ? -340 : 340;

    for (const [branchIndex, specialization] of specializations.entries()) {
      const branch = branchSkills
        .filter((skill) => (skill.specialization ?? domain) === specialization)
        .sort((a, b) => depthOf(a.id) - depthOf(b.id) || a.name.localeCompare(b.name, "es"));
      const branchX = domainX + (branchIndex - (specializations.length - 1) / 2) * 300;
      const rowsByDepth = new Map<number, Skill[]>();
      for (const skill of branch) {
        const depth = depthOf(skill.id);
        const row = rowsByDepth.get(depth) ?? [];
        row.push(skill);
        rowsByDepth.set(depth, row);
      }
      for (const [depth, row] of rowsByDepth) {
        row.forEach((skill, index) => {
          positions.set(skill.id, {
            x: branchX + (index - (row.length - 1) / 2) * 170,
            y: 180 + depth * 220,
          });
        });
      }
    }
  }

  return positions;
}
