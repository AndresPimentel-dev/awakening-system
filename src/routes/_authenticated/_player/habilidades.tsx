import { useMemo, useState, type FormEvent } from "react";
import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Bot, Plus } from "lucide-react";
import type { Skill } from "@/lib/types";
import { DOMAIN_META, DOMAINS } from "@/lib/constants";
import { calculateSkillProgression, type SkillNodeStatus } from "@/lib/skill-progression";
import { addPrereq, addSkill, playerQuery, skillUpgradePurchasesQuery } from "@/lib/queries";
import { pageHead } from "@/lib/page-head";
import { PageHeader } from "@/components/player/shell";
import { SkillDetail } from "@/components/player/SkillDetail";
import { SkillTree } from "@/components/player/SkillTree";
import { ErrorText, Field, Modal, Panel, SelectField } from "@/components/player/ui";

export const Route = createFileRoute("/_authenticated/_player/habilidades")({
  validateSearch: (search: Record<string, unknown>): { id?: string } => {
    const id = search["id"];
    return typeof id === "string" ? { id } : {};
  },
  head: () => pageHead("Árbol de habilidades", "Explora y evalúa tus habilidades."),
  component: SkillsPage,
});

function SkillsPage() {
  const { data } = useSuspenseQuery(playerQuery);
  const { data: skillPurchases } = useSuspenseQuery(skillUpgradePurchasesQuery);
  const { id } = Route.useSearch();
  const navigate = Route.useNavigate();
  const queryClient = useQueryClient();
  const refresh = () => queryClient.invalidateQueries({ queryKey: playerQuery.queryKey });
  const progressions = useMemo(
    () => calculateSkillProgression(data.skills, data.prereqs, data.totalXp, data.attrs),
    [data.skills, data.prereqs, data.totalXp, data.attrs],
  );
  const counts = useMemo(() => {
    const result: Record<SkillNodeStatus, number> = { blocked: 0, available: 0, unlocked: 0, maximized: 0 };
    for (const value of progressions.values()) result[value.status] += 1;
    return result;
  }, [progressions]);
  const skillXpAvailable = data.totalXp - skillPurchases.reduce((sum, purchase) => sum + purchase.xp_cost, 0);
  const [creating, setCreating] = useState(false);
  const selected = data.skills.find((s) => s.id === id);
  const close = () => void navigate({ search: {} });

  return (
    <>
      <PageHeader
        title="Árbol de habilidades"
        subtitle="Tu especialización crece con tu nivel, tus atributos y la práctica de tus habilidades."
        right={
          <>
            <Link to="/asistente" className="btn-system px-4 py-2.5">
              <Bot size={16} /> Game Master
            </Link>
            <button className="btn-primary px-4 py-2.5" onClick={() => setCreating(true)}>
              <Plus size={16} /> Nueva habilidad
            </button>
          </>
        }
      />
      <div className="mb-4 grid grid-cols-2 gap-px overflow-hidden rounded-lg border border-amber-200/15 bg-amber-100/10 sm:grid-cols-4">
        {([
          ["Disponibles", counts.available, "text-amber-300"],
          ["Desbloqueadas", counts.unlocked, "text-emerald-300"],
          ["Dominadas", counts.maximized, "text-yellow-200"],
          ["Bloqueadas", counts.blocked, "text-slate-400"],
        ] as const).map(([label, count, tone]) => (
          <div key={label} className="bg-void-panel/90 px-4 py-3">
            <p className="hud-label">{label}</p>
            <p className={`mt-1 font-display text-xl font-bold ${tone}`}>{count}</p>
          </div>
        ))}
      </div>
      <Panel strong className="h-[62svh] min-h-[420px] overflow-hidden sm:h-[68vh] lg:h-[72vh]">
        <SkillTree
          skills={data.skills}
          prereqs={data.prereqs}
          progressions={progressions}
          onSelect={(skillId) => void navigate({ search: { id: skillId } })}
          onMoved={refresh}
        />
      </Panel>
      <ul className="mt-4 flex flex-wrap gap-x-5 gap-y-2">
        {DOMAINS.map((domain) => (
          <li key={domain} className="flex items-center gap-2 text-xs text-slate-400">
            <span
              className="size-2.5 rounded-full"
              style={{ background: DOMAIN_META[domain]?.hex }}
            />
            {domain}
          </li>
        ))}
      </ul>

      <Modal open={selected !== undefined} onClose={close} title={selected?.name ?? "Habilidad"}>
        {selected && (
          <SkillDetail
            key={selected.id}
            skill={selected}
            progression={progressions.get(selected.id)!}
            availableXp={skillXpAvailable}
            requires={data.prereqs
              .filter((p) => p.skill_id === selected.id)
              .flatMap((p) => data.skills.find((s) => s.id === p.prerequisite_id)?.name ?? [])}
            onDeleted={async () => {
              close();
              await refresh();
            }}
            onUpgraded={async () => {
              await Promise.all([
                queryClient.invalidateQueries({ queryKey: playerQuery.queryKey }),
                queryClient.invalidateQueries({ queryKey: skillUpgradePurchasesQuery.queryKey }),
              ]);
            }}
          />
        )}
      </Modal>
      <Modal open={creating} onClose={() => setCreating(false)} title="Nueva habilidad">
        <SkillForm
          skills={data.skills}
          onDone={async () => {
            setCreating(false);
            await refresh();
          }}
        />
      </Modal>
    </>
  );
}

function SkillForm({ skills, onDone }: { skills: Skill[]; onDone: () => Promise<void> }) {
  const [domain, setDomain] = useState<string>(DOMAINS[0]);
  const [parentId, setParentId] = useState("none");
  const create = useMutation({
    mutationFn: async (input: { name: string; description: string; nextAction: string }) => {
      const parent = skills.find((s) => s.id === parentId);
      const skill = await addSkill({
        name: input.name,
        domain,
        description: input.description || null,
        next_action: input.nextAction || null,
        is_custom: true,
        position_x: parent ? parent.position_x + 60 : 0,
        position_y: parent
          ? parent.position_y + 90
          : Math.max(0, ...skills.map((s) => s.position_y)) + 110,
      });
      if (parent) await addPrereq(skill.id, parent.id);
    },
    onSuccess: onDone,
  });

  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const text = (key: string) => String(form.get(key) ?? "").trim();
    create.mutate({
      name: text("name"),
      description: text("description"),
      nextAction: text("next"),
    });
  };

  return (
    <form className="space-y-4" onSubmit={submit}>
      <Field label="Nombre">
        {(id) => <input id={id} name="name" required maxLength={60} className="input-system" />}
      </Field>
      <SelectField
        label="Dominio"
        value={domain}
        onChange={setDomain}
        options={DOMAINS.map((d) => ({ value: d, label: d }))}
      />
      <SelectField
        label="Requiere"
        value={parentId}
        onChange={setParentId}
        options={[
          { value: "none", label: "Ninguna" },
          ...skills.map((s) => ({ value: s.id, label: s.name })),
        ]}
      />
      <Field label="Descripción">
        {(id) => <input id={id} name="description" maxLength={300} className="input-system" />}
      </Field>
      <Field label="Siguiente acción">
        {(id) => <input id={id} name="next" maxLength={300} className="input-system" />}
      </Field>
      {create.isError && (
        <ErrorText>
          {create.error.message.includes("duplicate")
            ? "Ya tienes una habilidad con ese nombre."
            : "No se pudo crear la habilidad. Inténtalo de nuevo."}
        </ErrorText>
      )}
      <button className="btn-primary w-full py-3" disabled={create.isPending}>
        {create.isPending ? "Creando..." : "Añadir al árbol"}
      </button>
    </form>
  );
}
