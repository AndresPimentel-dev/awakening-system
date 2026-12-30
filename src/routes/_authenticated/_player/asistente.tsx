import { useEffect, useRef, useState, type FormEvent } from "react";
import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { Bot, FileText, Send, Sparkles } from "lucide-react";
import type { AiRecommendation } from "@/lib/types";
import { recommendationsQuery, resolveRecommendation } from "@/lib/queries";
import { chatQuery, reportsQuery } from "@/lib/game-master.queries";
import {
  requestEvolutionReport,
  requestMissionProposals,
  sendGameMasterMessage,
} from "@/lib/game-master.functions";
import { pageHead } from "@/lib/page-head";
import { PageHeader } from "@/components/player/shell";
import { EmptyState, ErrorText, Panel, StatusPill } from "@/components/player/ui";

export const Route = createFileRoute("/_authenticated/_player/asistente")({
  head: () =>
    pageHead("Game Master", "Conversa con el Sistema y recibe misiones e informes a tu medida."),
  loader: ({ context }) =>
    Promise.all([
      context.queryClient.ensureQueryData(recommendationsQuery),
      context.queryClient.ensureQueryData(chatQuery),
      context.queryClient.ensureQueryData(reportsQuery),
    ]),
  component: AssistantPage,
});

const TYPE_LABELS: Record<AiRecommendation["rec_type"], string> = {
  mission: "Misión",
  skill: "Habilidad",
  warning: "Aviso",
  report: "Informe",
  discovery: "Descubrimiento",
};

const TABS = [
  { id: "chat", label: "Conversación" },
  { id: "recs", label: "Recomendaciones" },
  { id: "reports", label: "Informes" },
] as const;
type Tab = (typeof TABS)[number]["id"];

function strings(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((v): v is string => typeof v === "string") : [];
}

function str(value: unknown): string | null {
  return typeof value === "string" && value ? value : null;
}

function AssistantPage() {
  const [tab, setTab] = useState<Tab>("chat");
  const { data: recs } = useSuspenseQuery(recommendationsQuery);

  return (
    <>
      <PageHeader
        title="Game Master"
        subtitle="Inteligencia de campaña · analiza tu progreso y recomienda el siguiente paso."
      />
      <div className="mb-5 flex gap-1 overflow-x-auto border-b border-amber-100/15">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            aria-pressed={tab === t.id}
            onClick={() => setTab(t.id)}
            className={`min-w-max border-b-2 px-4 py-3 font-display text-xs font-semibold uppercase tracking-wider transition-all sm:text-sm ${
              tab === t.id
                ? "border-amber-200 text-amber-100"
                : "border-transparent text-slate-500 hover:text-emerald-100"
            }`}
          >
            {t.label}
            {t.id === "recs" && recs.length > 0 ? ` (${recs.length})` : ""}
          </button>
        ))}
      </div>
      {tab === "chat" && <ChatTab />}
      {tab === "recs" && <RecommendationsTab />}
      {tab === "reports" && <ReportsTab />}
    </>
  );
}

function ChatTab() {
  const { data: messages } = useSuspenseQuery(chatQuery);
  const queryClient = useQueryClient();
  const send = useServerFn(sendGameMasterMessage);
  const [draft, setDraft] = useState("");
  const [pending, setPending] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const endRef = useRef<HTMLDivElement>(null);

  const mutation = useMutation({
    mutationFn: (message: string) => send({ data: { message } }),
    onSuccess: async (result, message) => {
      await queryClient.invalidateQueries();
      setPending(null);
      if (!result.ok) {
        setError(result.error);
        setDraft(message);
        return;
      }
      const saved = [
        result.recommendations > 0 ? `${result.recommendations} recomendación(es) nueva(s)` : null,
        result.memories > 0 ? `${result.memories} recuerdo(s) guardado(s)` : null,
      ].filter(Boolean);
      setNotice(saved.length > 0 ? `El Sistema registró: ${saved.join(" y ")}.` : null);
    },
    onError: (_error, message) => {
      setPending(null);
      setError("No se pudo contactar con el Sistema. Revisa tu conexión.");
      setDraft(message);
    },
  });

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: "end" });
  }, [messages.length, pending]);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const message = draft.trim();
    if (!message || mutation.isPending) return;
    setError(null);
    setNotice(null);
    setPending(message);
    setDraft("");
    mutation.mutate(message);
  };

  return (
    <Panel strong className="flex h-[70vh] min-h-[420px] flex-col overflow-hidden p-0">
      <div className="flex items-center justify-between border-b border-amber-100/10 px-4 py-3">
        <div>
          <p className="hud-label text-emerald-200/70">Conexión establecida</p>
          <p className="font-display text-sm text-slate-200">Canal de campaña</p>
        </div>
        <span className="size-2 rounded-full bg-emerald-300 shadow-[0_0_12px_rgba(96,190,151,.65)]" />
      </div>
      <div className="flex-1 space-y-3 overflow-y-auto p-4 sm:p-6" aria-live="polite">
        {messages.length === 0 && !pending && (
          <EmptyState
            icon={<Bot size={32} />}
            title="Cuéntale al Sistema en qué punto estás: qué estudias, qué te frena, qué quieres lograr."
          />
        )}
        {messages.map((m) => (
          <Bubble key={m.id} role={m.role} text={m.text} />
        ))}
        {pending && <Bubble role="user" text={pending} />}
        {mutation.isPending && (
          <p className="hud-label animate-pulse">El Sistema analiza tus datos…</p>
        )}
        <div ref={endRef} />
      </div>
      <div className="space-y-2 border-t border-amber-100/15 bg-black/15 p-3 sm:p-4">
        {error && <ErrorText>{error}</ErrorText>}
        {notice && <p className="text-xs text-emerald-200">{notice}</p>}
        <form onSubmit={submit} className="grid grid-cols-[minmax(0,1fr)_auto] gap-2">
          <label className="sr-only" htmlFor="gm-message">
            Mensaje para el Sistema
          </label>
          <textarea
            id="gm-message"
            rows={2}
            maxLength={4000}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                e.currentTarget.form?.requestSubmit();
              }
            }}
            placeholder="Escribe al Sistema…"
            className="min-w-0 resize-none rounded-lg border border-emerald-200/15 bg-void-soft/80 px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:border-amber-200/50 focus:outline-hidden"
          />
          <button
            type="submit"
            disabled={mutation.isPending || !draft.trim()}
            className="btn-primary flex items-center gap-2 px-4 py-2 text-sm disabled:opacity-50"
          >
            <Send size={16} aria-hidden />
            Enviar
          </button>
        </form>
      </div>
    </Panel>
  );
}

function Bubble({ role, text }: { role: "user" | "assistant"; text: string }) {
  const mine = role === "user";
  return (
    <div className={`flex ${mine ? "justify-end" : "justify-start"}`}>
      <div
        className={`max-w-[85%] whitespace-pre-wrap rounded-xl border px-4 py-3 text-sm leading-relaxed ${
          mine
            ? "border-emerald-200/25 bg-emerald-900/25 text-emerald-50"
            : "border-amber-100/15 bg-black/25 text-slate-200"
        }`}
      >
        {!mine && <p className="hud-label mb-1">Sistema</p>}
        {text}
      </div>
    </div>
  );
}

function RecommendationsTab() {
  const { data } = useSuspenseQuery(recommendationsQuery);
  const queryClient = useQueryClient();
  const generate = useServerFn(requestMissionProposals);
  const [error, setError] = useState<string | null>(null);

  const update = useMutation({
    mutationFn: ({ id, action }: { id: string; action: "accept" | "dismiss" | "postpone" }) =>
      resolveRecommendation(id, action),
    onSuccess: () => queryClient.invalidateQueries(),
  });
  const create = useMutation({
    mutationFn: () => generate(),
    onSuccess: async (result) => {
      setError(result.ok ? null : result.error);
      await queryClient.invalidateQueries();
    },
    onError: () => setError("No se pudo contactar con el Sistema."),
  });

  return (
    <div className="space-y-4">
      <button
        type="button"
        className="btn-primary flex items-center gap-2 px-4 py-2 text-sm disabled:opacity-50"
        disabled={create.isPending}
        onClick={() => create.mutate()}
      >
        <Sparkles size={16} aria-hidden />
        {create.isPending ? "Generando…" : "Generar misiones a mi medida"}
      </button>
      {error && <ErrorText>{error}</ErrorText>}
      {update.isError && <ErrorText>No se pudo guardar tu respuesta.</ErrorText>}
      {data.length === 0 ? (
        <EmptyState icon={<Bot size={32} />} title="No tienes recomendaciones pendientes" />
      ) : (
        data.map((r) => {
          const name = str(r.payload["name"]) ?? str(r.payload["title"]);
          const detail = str(r.payload["description"]) ?? str(r.payload["detail"]);
          const objectives = strings(r.payload["objectives"]);
          const evidence = str(r.payload["evidence_required"]);
          const criteria = strings(r.payload["success_criteria"]);
          const verification = str(r.payload["verification_method"]);
          const proposalType = str(r.payload["proposal_type"]);
          const skillEffects = strings(r.payload["effects"]);
          const branchSkills = Array.isArray(r.payload["skills"])
            ? r.payload["skills"].filter(
                (value): value is Record<string, unknown> =>
                  Boolean(value) && typeof value === "object" && !Array.isArray(value),
              )
            : [];
          return (
            <Panel key={r.id} className="space-y-3 p-5">
              <div className="flex flex-wrap items-center gap-2">
                <StatusPill tone={r.rec_type === "warning" ? "amber" : "cyan"}>
                  {TYPE_LABELS[r.rec_type]}
                </StatusPill>
                {str(r.payload["difficulty"]) && (
                  <StatusPill tone="slate">Rango {str(r.payload["difficulty"])}</StatusPill>
                )}
                {r.status === "pospuesto" && <StatusPill tone="slate">Pospuesta</StatusPill>}
              </div>
              {name && (
                <h2 className="font-display text-lg font-semibold text-slate-100">{name}</h2>
              )}
              {detail && <p className="text-sm text-slate-300">{detail}</p>}
              {objectives.length > 0 && (
                <ul className="list-disc space-y-1 pl-5 text-sm text-slate-300">
                  {objectives.map((o) => (
                    <li key={o}>{o}</li>
                  ))}
                </ul>
              )}
              {verification && (
                <p className="text-xs text-emerald-200">
                  Verificación:{" "}
                  {verification === "ai_evaluated"
                    ? "evidencia evaluada por IA"
                    : verification === "automatic"
                      ? "registro automático"
                      : "autodeclarada"}
                </p>
              )}
              {criteria.length > 0 && (
                <div className="space-y-1 text-xs text-slate-300">
                  <p className="hud-label">Criterios de éxito</p>
                  {criteria.map((criterion) => (
                    <p key={criterion}>· {criterion}</p>
                  ))}
                </div>
              )}
              {evidence && <p className="text-xs text-slate-400">Evidencia: {evidence}</p>}
              {r.rec_type === "skill" && proposalType === "new_skill" && (
                <div className="grid grid-cols-2 gap-2 border-y border-amber-100/10 py-3 text-xs text-slate-300">
                  <p>Rama: {str(r.payload["specialization"]) ?? str(r.payload["domain"])}</p>
                  <p>
                    Requisito: nivel {String(r.payload["unlock_level"] ?? "?")} ·{" "}
                    {String(r.payload["unlock_xp"] ?? "?")} XP
                  </p>
                  <p>Dominio: {str(r.payload["domain"])}</p>
                  <p>Maestría previa: {String(r.payload["prerequisite_mastery"] ?? "?")}%</p>
                  {str(r.payload["parent_skill"]) && (
                    <p>Conecta con: {str(r.payload["parent_skill"])}</p>
                  )}
                  <p>Mejora máxima: nivel {String(r.payload["max_level"] ?? 1)}</p>
                  {skillEffects.map((effect) => (
                    <p key={effect} className="col-span-2 text-emerald-200">
                      Efecto: {effect}
                    </p>
                  ))}
                </div>
              )}
              {r.rec_type === "skill" && proposalType === "upgrade" && (
                <div className="space-y-1 border-y border-amber-100/10 py-3 text-xs text-slate-300">
                  <p>Mejora para: {str(r.payload["target_skill"])}</p>
                  <p>Coste: {String(r.payload["upgrade_xp_cost"] ?? "?")} XP</p>
                  {skillEffects.map((effect) => (
                    <p key={effect} className="text-emerald-200">
                      Efecto: {effect}
                    </p>
                  ))}
                </div>
              )}
              {r.rec_type === "skill" && proposalType === "new_branch" && (
                <div className="space-y-3 border-y border-amber-100/10 py-3">
                  <div className="flex flex-wrap gap-x-4 gap-y-1 font-mono text-[10px] uppercase text-amber-100/80">
                    <span>Especialización · {str(r.payload["specialization"])}</span>
                    <span>Anclaje · {str(r.payload["parent_skill"])}</span>
                    <span>{branchSkills.length} nodos</span>
                  </div>
                  <ol className="space-y-2">
                    {branchSkills.map((skill, index) => (
                      <li
                        key={String(skill["name"])}
                        className="grid grid-cols-[22px_minmax(0,1fr)] gap-2 border-l border-emerald-200/25 pl-3"
                      >
                        <span className="font-mono text-[10px] text-slate-600">
                          {String(index + 1).padStart(2, "0")}
                        </span>
                        <div>
                          <p className="font-display text-sm font-semibold text-slate-100">
                            {String(skill["name"] ?? "Habilidad")}
                          </p>
                          <p className="text-xs text-slate-400">
                            {String(skill["description"] ?? "")}
                          </p>
                          <p className="mt-1 font-mono text-[9px] text-emerald-200/80">
                            Requiere {String(skill["parent_skill"] ?? r.payload["parent_skill"])} ·
                            Nivel {String(skill["unlock_level"] ?? "?")} ·{" "}
                            {String(skill["unlock_xp"] ?? "?")} XP
                          </p>
                        </div>
                      </li>
                    ))}
                  </ol>
                </div>
              )}
              {r.reason && <p className="text-sm text-amber-100/80">Por qué: {r.reason}</p>}
              <div className="flex flex-wrap gap-2">
                {r.rec_type !== "warning" && (
                  <button
                    className="btn-primary px-4 py-2 text-sm"
                    disabled={update.isPending}
                    onClick={() => update.mutate({ id: r.id, action: "accept" })}
                  >
                    {r.rec_type === "skill"
                      ? proposalType === "upgrade"
                        ? "Aceptar mejora"
                        : proposalType === "new_branch"
                          ? "Añadir especialización"
                          : "Añadir al árbol"
                      : "Aceptar"}
                  </button>
                )}
                {r.status !== "pospuesto" && (
                  <button
                    className="btn-system px-4 py-2 text-sm"
                    disabled={update.isPending}
                    onClick={() => update.mutate({ id: r.id, action: "postpone" })}
                  >
                    Posponer
                  </button>
                )}
                <button
                  className="btn-system px-4 py-2 text-sm"
                  disabled={update.isPending}
                  onClick={() => update.mutate({ id: r.id, action: "dismiss" })}
                >
                  {r.rec_type === "warning" ? "Entendido" : "Descartar"}
                </button>
              </div>
            </Panel>
          );
        })
      )}
    </div>
  );
}

function ReportsTab() {
  const { data } = useSuspenseQuery(reportsQuery);
  const queryClient = useQueryClient();
  const generate = useServerFn(requestEvolutionReport);
  const [error, setError] = useState<string | null>(null);
  const create = useMutation({
    mutationFn: () => generate(),
    onSuccess: async (result) => {
      setError(result.ok ? null : result.error);
      await queryClient.invalidateQueries();
    },
    onError: () => setError("No se pudo contactar con el Sistema."),
  });

  return (
    <div className="space-y-4">
      <button
        type="button"
        className="btn-primary flex items-center gap-2 px-4 py-2 text-sm disabled:opacity-50"
        disabled={create.isPending}
        onClick={() => create.mutate()}
      >
        <FileText size={16} aria-hidden />
        {create.isPending ? "Analizando tu semana…" : "Generar informe semanal"}
      </button>
      {error && <ErrorText>{error}</ErrorText>}
      {data.length === 0 ? (
        <EmptyState icon={<FileText size={32} />} title="Aún no hay informes de evolución" />
      ) : (
        data.map((r) => {
          const stats = Array.isArray(r.payload["stats"])
            ? (r.payload["stats"] as Record<string, unknown>[])
            : [];
          const sections = [
            { title: "Hechos", items: strings(r.payload["facts"]) },
            { title: "Análisis del Sistema (estimación)", items: strings(r.payload["analysis"]) },
            { title: "Siguientes pasos", items: strings(r.payload["suggestions"]) },
          ];
          return (
            <Panel key={r.id} className="space-y-4 p-5">
              <p className="hud-label">
                {str(r.payload["period_start"])} → {str(r.payload["period_end"])}
              </p>
              <h2 className="font-display text-lg font-semibold text-slate-100">
                {str(r.payload["headline"])}
              </h2>
              {stats.length > 0 && (
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {stats.map((s) => (
                    <div
                      key={String(s["label"])}
                      className="rounded-lg border border-amber-100/15 bg-void-soft/60 p-3"
                    >
                      <p className="hud-label">{String(s["label"])}</p>
                      <p className="font-display text-xl font-bold text-amber-100">
                        {String(s["value"])}
                      </p>
                      <p className="text-xs text-slate-500">
                        Semana anterior: {String(s["previous"])}
                      </p>
                    </div>
                  ))}
                </div>
              )}
              {sections.map(
                (section) =>
                  section.items.length > 0 && (
                    <div key={section.title}>
                      <h3 className="hud-label mb-1">{section.title}</h3>
                      <ul className="list-disc space-y-1 pl-5 text-sm text-slate-300">
                        {section.items.map((item) => (
                          <li key={item}>{item}</li>
                        ))}
                      </ul>
                    </div>
                  ),
              )}
            </Panel>
          );
        })
      )}
    </div>
  );
}
