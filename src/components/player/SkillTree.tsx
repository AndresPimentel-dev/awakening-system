import { useEffect, useState } from "react";
import {
  Background,
  BackgroundVariant,
  Controls,
  Handle,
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

type SkillNodeType = Node<{
  name: string;
  mastery: number;
  skillLevel: number;
  maxLevel: number;
  color: string;
  status: SkillNodeStatus;
  requirement: string;
}, "skill">;

const nodeTypes = { skill: SkillNode };

const STATUS_META: Record<SkillNodeStatus, { label: string; icon: typeof LockKeyhole; tint: string }> = {
  blocked: { label: "Bloqueada", icon: LockKeyhole, tint: "#94a3b8" },
  available: { label: "Disponible", icon: Sparkles, tint: "#fbbf24" },
  unlocked: { label: "Desbloqueada", icon: CircleDot, tint: "#34d399" },
  maximized: { label: "Dominada", icon: Check, tint: "#fcd34d" },
};

function SkillNode({ data }: NodeProps<SkillNodeType>) {
  const status = STATUS_META[data.status];
  const Icon = status.icon;
  const color = data.status === "blocked" ? status.tint : data.status === "maximized" ? status.tint : data.color;
  return (
    <div
      className={`w-32 rounded-lg border bg-void-panel px-2.5 py-2 text-left transition-all duration-200 ${data.status === "blocked" ? "opacity-75 saturate-50" : "hover:-translate-y-0.5"}`}
      style={{ borderColor: `${color}99`, boxShadow: `0 6px 20px ${color}1f, inset 0 1px ${color}26` }}
      title={data.requirement || status.label}
    >
      <Handle type="target" position={Position.Top} className="opacity-0" />
      <div className="mb-1.5 flex items-center justify-between gap-2">
        <span className="font-mono text-[9px] uppercase tracking-wider" style={{ color: status.tint }}>{status.label}</span>
        <Icon size={12} style={{ color: status.tint }} aria-hidden />
      </div>
      <p className="truncate font-display text-sm font-semibold leading-tight text-slate-100">{data.name}</p>
      <div className="mt-2 h-1 overflow-hidden rounded-full bg-slate-800">
        <div className="h-full rounded-full transition-[width] duration-500" style={{ width: `${data.mastery}%`, background: color }} />
      </div>
      <p className="mt-1 font-mono text-[9px]" style={{ color }}>
        NIVEL {data.skillLevel}/{data.maxLevel} · {data.mastery}%
      </p>
      {data.requirement && <p className="mt-1 truncate text-[9px] text-slate-500">{data.requirement}</p>}
      <Handle type="source" position={Position.Bottom} className="opacity-0" />
    </div>
  );
}

function toNodes(skills: Skill[], progressions: Map<string, SkillProgression>): SkillNodeType[] {
  return skills.map((s) => ({
    id: s.id,
    type: "skill",
    position: { x: s.position_x, y: s.position_y },
    ariaLabel: `${s.name}, ${STATUS_META[progressions.get(s.id)?.status ?? "blocked"].label}, ${s.mastery}%`,
    data: {
      name: s.name,
      mastery: s.mastery,
      skillLevel: s.skill_level,
      maxLevel: s.max_level,
      color: DOMAIN_META[s.domain]?.hex ?? "#22d3ee",
      status: progressions.get(s.id)?.status ?? "blocked",
      requirement: progressions.get(s.id)?.missing[0] ?? "Requisitos actuales cumplidos",
    },
  }));
}

export function SkillTree({
  skills,
  prereqs,
  progressions,
  onSelect,
  onMoved,
}: {
  skills: Skill[];
  prereqs: SkillPrereq[];
  progressions: Map<string, SkillProgression>;
  onSelect: (id: string) => void;
  onMoved: () => Promise<void>;
}) {
  const [nodes, setNodes, onNodesChange] = useNodesState<SkillNodeType>(toNodes(skills, progressions));
  const [failed, setFailed] = useState(false);

  useEffect(() => setNodes(toNodes(skills, progressions)), [skills, progressions, setNodes]);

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
          type: "straight",
          animated: ["available", "unlocked", "maximized"].includes(progressions.get(p.skill_id)?.status ?? "blocked"),
          style: {
            stroke: progressions.get(p.skill_id)?.status === "blocked" ? "rgba(148,163,184,0.22)" : "rgba(251,191,36,0.5)",
            strokeWidth: 1.6,
          },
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
        minZoom={0.3}
        fitView
        style={{ background: "transparent", colorScheme: "dark" }}
      >
        <Background variant={BackgroundVariant.Dots} bgColor="transparent" gap={24} size={1} color="rgba(203,213,225,0.16)" />
        <Controls showInteractive={false} />
      </ReactFlow>
    </div>
  );
}
