import { useEffect, useRef, useState } from "react";
import {
  Background,
  BackgroundVariant,
  Controls,
  Handle,
  MiniMap,
  Position,
  ReactFlow,
  useNodesState,
  type Node,
  type NodeProps,
} from "@xyflow/react";
import { Check, CircleDot, LockKeyhole, Sparkles } from "lucide-react";
import type { Skill, SkillPrereq } from "@/lib/types";
import { DOMAIN_META } from "@/lib/constants";
import { updateSkill } from "@/lib/queries";
import type { SkillProgression, SkillNodeStatus } from "@/lib/skill-progression";
import { ErrorText } from "./ui";

type SkillNodeType = Node<
  {
    name: string;
    mastery: number;
    selfAssessment: number;
    skillLevel: number;
    maxLevel: number;
    specialization: string;
    color: string;
    status: SkillNodeStatus;
    requirement: string;
    unlockPulse: boolean;
  },
  "skill"
>;

const nodeTypes = { skill: SkillNode };

const STATUS_META: Record<
  SkillNodeStatus,
  { label: string; icon: typeof LockKeyhole; tint: string }
> = {
  blocked: { label: "Bloqueada", icon: LockKeyhole, tint: "#94a3b8" },
  available: { label: "Disponible", icon: Sparkles, tint: "#fbbf24" },
  unlocked: { label: "Desbloqueada", icon: CircleDot, tint: "#34d399" },
  maximized: { label: "Dominada", icon: Check, tint: "#fcd34d" },
};

function SkillNode({ data }: NodeProps<SkillNodeType>) {
  const status = STATUS_META[data.status];
  const Icon = status.icon;
  const color =
    data.status === "blocked"
      ? status.tint
      : data.status === "maximized"
        ? status.tint
        : data.color;
  return (
    <div
      className={`skill-node w-36 rounded-xl border bg-void-panel px-3 py-2.5 text-left transition-transform duration-200 ${data.status === "blocked" ? "opacity-70 saturate-50" : "hover:-translate-y-1"} ${data.unlockPulse ? "skill-node--unlock" : ""}`}
      style={{
        borderColor: `${color}99`,
        boxShadow: `0 6px 20px ${color}1f, inset 0 1px ${color}26`,
      }}
      title={data.requirement || status.label}
    >
      <Handle type="target" position={Position.Top} className="opacity-0" />
      <div className="mb-1.5 flex items-center justify-between gap-2">
        <span
          className="font-mono text-[9px] uppercase tracking-wider"
          style={{ color: status.tint }}
        >
          {status.label}
        </span>
        <Icon size={12} style={{ color: status.tint }} aria-hidden />
      </div>
      <p className="truncate font-display text-sm font-semibold leading-tight text-slate-100">
        {data.name}
      </p>
      <p className="mt-0.5 truncate font-mono text-[9px] text-slate-500">{data.specialization}</p>
      <div className="mt-2 h-1 overflow-hidden rounded-full bg-slate-800">
        <div
          className="h-full rounded-full transition-[width] duration-500"
          style={{ width: `${data.mastery}%`, background: color }}
        />
      </div>
      <p className="mt-1 font-mono text-[9px]" style={{ color }}>
        NIVEL {data.skillLevel}/{data.maxLevel} · DEM {data.mastery}% · AUTO {data.selfAssessment}%
      </p>
      {data.requirement && (
        <p className="mt-1 truncate text-[9px] text-slate-500">{data.requirement}</p>
      )}
      <Handle type="source" position={Position.Bottom} className="opacity-0" />
    </div>
  );
}

function toNodes(
  skills: Skill[],
  progressions: Map<string, SkillProgression>,
  visibleIds: Set<string>,
  recentUnlockIds: Set<string>,
): SkillNodeType[] {
  return skills.map((s) => ({
    id: s.id,
    type: "skill",
    position: { x: s.position_x, y: s.position_y },
    ariaLabel: `${s.name}, ${STATUS_META[progressions.get(s.id)?.status ?? "blocked"].label}, dominio demostrado ${s.demonstrated_mastery}%, autoevaluación ${s.mastery}%`,
    hidden: !visibleIds.has(s.id),
    data: {
      name: s.name,
      mastery: s.demonstrated_mastery,
      selfAssessment: s.mastery,
      skillLevel: s.skill_level,
      maxLevel: s.max_level,
      specialization: s.specialization ?? s.domain,
      color: DOMAIN_META[s.domain]?.hex ?? "#22d3ee",
      status: progressions.get(s.id)?.status ?? "blocked",
      requirement: progressions.get(s.id)?.missing[0] ?? "Requisitos actuales cumplidos",
      unlockPulse: recentUnlockIds.has(s.id),
    },
  }));
}

export function SkillTree({
  skills,
  prereqs,
  progressions,
  visibleIds,
  onSelect,
  onMoved,
}: {
  skills: Skill[];
  prereqs: SkillPrereq[];
  progressions: Map<string, SkillProgression>;
  visibleIds: Set<string>;
  onSelect: (id: string) => void;
  onMoved: () => Promise<void>;
}) {
  const [recentUnlockIds, setRecentUnlockIds] = useState<Set<string>>(() => new Set());
  const previousStatuses = useRef(new Map<string, SkillNodeStatus>());
  const [nodes, setNodes, onNodesChange] = useNodesState<SkillNodeType>(
    toNodes(skills, progressions, visibleIds, recentUnlockIds),
  );
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const justUnlocked = skills
      .filter(
        (skill) =>
          previousStatuses.current.get(skill.id) === "blocked" &&
          progressions.get(skill.id)?.status !== "blocked",
      )
      .map((skill) => skill.id);
    previousStatuses.current = new Map(
      skills.map((skill) => [skill.id, progressions.get(skill.id)?.status ?? "blocked"]),
    );
    if (justUnlocked.length === 0) return;
    setRecentUnlockIds(new Set(justUnlocked));
    const timer = window.setTimeout(() => setRecentUnlockIds(new Set()), 1800);
    return () => window.clearTimeout(timer);
  }, [skills, progressions]);

  useEffect(() => {
    setNodes(toNodes(skills, progressions, visibleIds, recentUnlockIds));
  }, [skills, progressions, visibleIds, recentUnlockIds, setNodes]);

  const savePosition = async (node: SkillNodeType) => {
    try {
      setFailed(false);
      await updateSkill(node.id, { position_x: node.position.x, position_y: node.position.y });
      await onMoved();
    } catch {
      setFailed(true);
    }
  };

  return (
    <div className="relative h-full">
      {failed && (
        <div className="absolute left-4 top-2 z-10">
          <ErrorText>No se pudo guardar la posición.</ErrorText>
        </div>
      )}
      <ReactFlow
        nodes={nodes}
        edges={prereqs.map((p) => ({
          id: p.id,
          source: p.prerequisite_id,
          target: p.skill_id,
          type: "smoothstep",
          hidden: !visibleIds.has(p.prerequisite_id) || !visibleIds.has(p.skill_id),
          animated: ["available", "unlocked", "maximized"].includes(
            progressions.get(p.skill_id)?.status ?? "blocked",
          ),
          style: {
            stroke:
              progressions.get(p.skill_id)?.status === "blocked"
                ? "rgba(148,163,184,0.2)"
                : "rgba(93,205,153,0.64)",
            strokeWidth: 2,
          },
          label: progressions.get(p.skill_id)?.status === "blocked" ? "REQUISITO" : "DESBLOQUEADO",
          labelStyle: { fill: "#a6b5a8", fontSize: 8, fontFamily: "Share Tech Mono" },
          labelBgStyle: { fill: "#101914", fillOpacity: 0.9 },
        }))}
        nodeTypes={nodeTypes}
        onNodesChange={onNodesChange}
        onNodeClick={(_event, node) => onSelect(node.id)}
        onNodeDragStop={(_event, node) => void savePosition(node)}
        onKeyDown={(event) => {
          const id = (event.target as HTMLElement)
            .closest(".react-flow__node")
            ?.getAttribute("data-id");
          if (id && event.key === "Enter") onSelect(id);
        }}
        nodesConnectable={false}
        deleteKeyCode={null}
        minZoom={0.2}
        maxZoom={1.6}
        onlyRenderVisibleElements
        fitView
        style={{ background: "transparent", colorScheme: "dark" }}
      >
        <Background
          variant={BackgroundVariant.Dots}
          bgColor="transparent"
          gap={24}
          size={1}
          color="rgba(203,213,225,0.16)"
        />
        <MiniMap
          pannable
          zoomable
          nodeColor={(node) =>
            STATUS_META[(node.data as SkillNodeType["data"]).status]?.tint ?? "#64748b"
          }
          maskColor="rgba(4, 10, 7, 0.72)"
          className="!bottom-4 !right-4 !h-28 !w-40 !rounded-xl !border !border-amber-200/20 !bg-void-soft/90"
        />
        <Controls showInteractive={false} />
      </ReactFlow>
    </div>
  );
}
