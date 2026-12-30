import { useState } from "react";
import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { Lock, Plus, Sparkles, Trophy } from "lucide-react";
import type { Discovery } from "@/lib/types";
import { RARITY_META } from "@/lib/constants";
import { achievementsQuery, addDiscovery, discoveriesQuery } from "@/lib/queries";
import { pageHead } from "@/lib/page-head";
import { PageHeader } from "@/components/player/shell";
import {
  EmptyState,
  ErrorText,
  Field,
  Modal,
  Panel,
  SectionTitle,
  SelectField,
  StatusPill,
} from "@/components/player/ui";

export const Route = createFileRoute("/_authenticated/_player/inventario")({
  head: () => pageHead("Inventario", "Tus descubrimientos y logros."),
  loader: ({ context }) =>
    Promise.all([
      context.queryClient.ensureQueryData(discoveriesQuery),
      context.queryClient.ensureQueryData(achievementsQuery),
    ]),
  component: InventoryPage,
});

function RarityPill({ rarity }: { rarity: string }) {
  const meta = RARITY_META[rarity];
  return <StatusPill tone={meta?.tone ?? "slate"}>{meta?.label ?? rarity}</StatusPill>;
}

function InventoryPage() {
  const { data: discoveries } = useSuspenseQuery(discoveriesQuery);
  const { data: achievements } = useSuspenseQuery(achievementsQuery);
  const queryClient = useQueryClient();
  const [creating, setCreating] = useState(false);

  return (
    <>
      <PageHeader
        title="Inventario"
        subtitle="Lo que has descubierto y conseguido."
        right={
          <button className="btn-primary px-4 py-2.5" onClick={() => setCreating(true)}>
            <Plus size={16} /> Nuevo descubrimiento
          </button>
        }
      />
      <div className="space-y-8">
        <section>
          <SectionTitle>Descubrimientos</SectionTitle>
          {discoveries.length === 0 ? (
            <EmptyState icon={<Sparkles size={32} />} title="Aún no hay descubrimientos" />
          ) : (
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {discoveries.map((d) => (
                <Panel key={d.id} className="p-5 space-y-2">
                  <RarityPill rarity={d.rarity} />
                  <h3 className="font-display text-lg font-semibold text-slate-100">{d.name}</h3>
                  {d.description && <p className="text-sm text-slate-400">{d.description}</p>}
                </Panel>
              ))}
            </div>
          )}
        </section>
        <section>
          <SectionTitle>Logros</SectionTitle>
          {achievements.catalog.length === 0 ? (
            <EmptyState
              icon={<Trophy size={32} />}
              title="Aún no hay logros definidos"
              hint="Aparecerán aquí cuando se añadan al Sistema."
            />
          ) : (
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {achievements.catalog.map((a) => {
                const unlocked = achievements.unlocked.some((p) => p.achievement_id === a.id);
                return (
                  <Panel key={a.id} className={`p-5 space-y-2 ${unlocked ? "" : "opacity-60"}`}>
                    <div className="flex items-center justify-between">
                      <RarityPill rarity={a.rarity} />
                      {unlocked ? (
                        <StatusPill tone="emerald">Conseguido</StatusPill>
                      ) : (
                        <Lock size={15} aria-label="Bloqueado" />
                      )}
                    </div>
                    <h3 className="font-display text-lg font-semibold text-slate-100">{a.name}</h3>
                    {a.description && <p className="text-sm text-slate-400">{a.description}</p>}
                    {a.title && <p className="text-sm text-cyan-200">Título: {a.title}</p>}
                  </Panel>
                );
              })}
            </div>
          )}
        </section>
      </div>
      <Modal open={creating} onClose={() => setCreating(false)} title="Nuevo descubrimiento">
        <DiscoveryForm
          onDone={async () => {
            await queryClient.invalidateQueries({ queryKey: discoveriesQuery.queryKey });
            setCreating(false);
          }}
        />
      </Modal>
    </>
  );
}

function DiscoveryForm({ onDone }: { onDone: () => Promise<void> }) {
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [rarity, setRarity] = useState("comun");
  const create = useMutation({
    mutationFn: () => addDiscovery(name.trim(), description.trim(), rarity as Discovery["rarity"]),
    onSuccess: onDone,
  });
  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        create.mutate();
      }}
    >
      <Field label="Nombre">
        {(id) => (
          <input
            id={id}
            required
            maxLength={80}
            className="input-system"
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
        )}
      </Field>
      <Field label="Descripción">
        {(id) => (
          <textarea
            id={id}
            className="input-system min-h-20"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
        )}
      </Field>
      <SelectField
        label="Rareza"
        value={rarity}
        onChange={setRarity}
        options={Object.entries(RARITY_META).map(([value, m]) => ({ value, label: m.label }))}
      />
      {create.isError && (
        <ErrorText>No se pudo guardar el descubrimiento. Inténtalo de nuevo.</ErrorText>
      )}
      <button className="btn-primary w-full py-3" disabled={create.isPending}>
        {create.isPending ? "Guardando..." : "Guardar descubrimiento"}
      </button>
    </form>
  );
}
