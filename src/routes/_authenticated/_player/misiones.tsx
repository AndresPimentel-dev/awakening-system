import { useState, type FormEvent } from "react";
import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { Check, Pause, Play, Plus, Swords, Trash2 } from "lucide-react";
import type { MissionEvaluation, ProgressResult, Quest } from "@/lib/types";
import { DIFFICULTY_META, periodKeyFor, QUEST_TYPE_META, REQUIREMENT_META } from "@/lib/constants";
import { questReward } from "@/lib/progression";
import {
  acceptQuest,
  addQuest,
  completeQuest,
  deleteQuest,
  missionVerificationQuery,
  playerQuery,
  setQuestObjective,
  updateQuest,
} from "@/lib/queries";
import { pageHead } from "@/lib/page-head";
import { submitMissionEvidence } from "@/lib/game-master.functions";
import { useProgressReport } from "@/components/player/ProgressFeedback";
import { PageHeader } from "@/components/player/shell";
import {
  EmptyState,
  ErrorText,
  Field,
  Modal,
  Panel,
  SelectField,
  StatusPill,
} from "@/components/player/ui";

export const Route = createFileRoute("/_authenticated/_player/misiones")({
  validateSearch: (search: Record<string, unknown>): { tipo?: string } => {
    const tipo = search["tipo"];
    return typeof tipo === "string" ? { tipo } : {};
  },
  head: () => pageHead("Misiones", "Completa misiones diarias, semanales y principales."),
  component: QuestsPage,
});

const TYPE_OPTIONS = Object.entries(QUEST_TYPE_META).map(([value, meta]) => ({
  value,
  label: meta.label,
}));

function QuestsPage() {
  const { data } = useSuspenseQuery(playerQuery);
  const { data: verification } = useSuspenseQuery(missionVerificationQuery);
  const { tipo } = Route.useSearch();
  const type = tipo && tipo in QUEST_TYPE_META ? tipo : "daily";
  const queryClient = useQueryClient();
  const refresh = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: playerQuery.queryKey }),
      queryClient.invalidateQueries({ queryKey: missionVerificationQuery.queryKey }),
    ]);
  };
  const [active, setActive] = useState<Quest | null>(null);
  const [creating, setCreating] = useState(false);
  const report = useProgressReport();

  const change = useMutation({
    mutationFn: async ({
      quest,
      action,
    }: {
      quest: Quest;
      action: "toggle" | "delete" | "accept";
    }) => {
      if (action === "delete") await deleteQuest(quest.id);
      else if (action === "accept") await acceptQuest(quest.id);
      else await updateQuest(quest.id, { active: !quest.active });
    },
    onSuccess: refresh,
  });

  const done = new Set(
    data.completions
      .filter((c) => c.period_key === periodKeyFor(type, data.state))
      .map((c) => c.quest_id),
  );
  const quests = data.quests.filter((q) => q.quest_type === type);
  const completedCount = quests.filter((quest) => done.has(quest.id)).length;
  const activeCount = quests.filter((quest) => quest.active).length;
  const waitingCount = Math.max(0, activeCount - completedCount);
  const verificationLabels = {
    automatic: "Verificación automática",
    ai_evaluated: "Evaluación de evidencia por IA",
    self_reported: "Autodeclarada",
  } as const;

  return (
    <>
      <PageHeader
        title="Misiones"
        subtitle="Órdenes, expediciones y pruebas para avanzar tu personaje."
        right={
          <button className="btn-primary px-4 py-2.5" onClick={() => setCreating(true)}>
            <Plus size={16} /> Nueva misión
          </button>
        }
      />

      <section className="mb-5 grid gap-4 rounded-xl border border-amber-200/15 bg-[linear-gradient(120deg,rgba(174,147,77,.1),rgba(10,17,13,.5)_48%)] p-4 sm:grid-cols-[1fr_auto] sm:items-center sm:p-5">
        <div>
          <p className="hud-label text-amber-200/70">Registro de campaña</p>
          <p className="mt-1 font-display text-lg font-semibold text-slate-100">
            {QUEST_TYPE_META[type]?.label ?? "Misiones"}
          </p>
        </div>
        <dl className="grid grid-cols-3 divide-x divide-amber-100/10 text-center sm:min-w-[330px]">
          <div className="px-3">
            <dt className="hud-label">En curso</dt>
            <dd className="mt-1 font-mono text-lg text-emerald-200">{waitingCount}</dd>
          </div>
          <div className="px-3">
            <dt className="hud-label">Completadas</dt>
            <dd className="mt-1 font-mono text-lg text-amber-100">{completedCount}</dd>
          </div>
          <div className="px-3">
            <dt className="hud-label">Total</dt>
            <dd className="mt-1 font-mono text-lg text-slate-100">{quests.length}</dd>
          </div>
        </dl>
      </section>

      <nav
        aria-label="Tipo de misión"
        className="mb-5 flex gap-1 overflow-x-auto border-b border-amber-100/15 pb-1"
      >
        {TYPE_OPTIONS.map((option) => (
          <Link
            key={option.value}
            from={Route.fullPath}
            search={{ tipo: option.value }}
            aria-current={option.value === type ? "true" : undefined}
            className={`shrink-0 border-b-2 px-3 py-2.5 font-display text-sm font-semibold transition-colors ${
              option.value === type
                ? "border-amber-200 text-amber-100"
                : "border-transparent text-slate-500 hover:text-slate-200"
            }`}
          >
            {option.label}
          </Link>
        ))}
      </nav>

      {change.isError && <ErrorText>No se pudo cambiar la misión. Inténtalo de nuevo.</ErrorText>}
      {quests.length === 0 ? (
        <EmptyState
          icon={<Swords size={32} />}
          title="No hay misiones de este tipo"
          hint="Crea una para añadirla a tu registro."
        />
      ) : (
        <div className="grid md:grid-cols-2 gap-4">
          {quests.map((quest, index) => {
            const isDone = done.has(quest.id);
            const railTone = isDone
              ? "bg-emerald-300"
              : quest.verification_method === "ai_evaluated"
                ? "bg-amber-200"
                : quest.verification_method === "automatic"
                  ? "bg-teal-300"
                  : "bg-slate-600";
            const criteria =
              quest.success_criteria.length > 0
                ? quest.success_criteria
                : quest.objectives.map((objective) => objective.label);
            return (
              <Panel
                key={quest.id}
                className={`overflow-hidden rounded-xl p-0 transition-all duration-200 hover:border-amber-100/25 ${quest.active ? "" : "opacity-55"}`}
              >
                <div className="flex min-h-full">
                  <span aria-hidden className={`w-1 shrink-0 ${railTone}`} />
                  <div className="flex min-w-0 flex-1 flex-col gap-3 p-4 sm:p-5">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex min-w-0 items-start gap-3">
                        <span className="mt-0.5 font-mono text-[10px] text-slate-600">
                          {String(index + 1).padStart(2, "0")}
                        </span>
                        <h2 className="min-w-0 font-display text-lg font-semibold text-slate-100">
                          {quest.name}
                        </h2>
                      </div>
                      <span
                        className={`shrink-0 rounded border px-2 font-display font-bold ${DIFFICULTY_META[quest.difficulty] ?? ""}`}
                        title={`Dificultad ${quest.difficulty}`}
                      >
                        {quest.difficulty}
                      </span>
                    </div>
                    {quest.description && (
                      <p className="text-sm text-slate-400">{quest.description}</p>
                    )}
                    <p
                      className={
                        quest.verification_method === "ai_evaluated"
                          ? "text-xs text-amber-200"
                          : "text-xs text-emerald-200"
                      }
                    >
                      {verificationLabels[quest.verification_method]}
                    </p>
                    {criteria.length > 0 && (
                      <div className="space-y-1 text-xs text-slate-400">
                        <p className="hud-label">Criterios de éxito</p>
                        {criteria.map((criterion) => (
                          <p key={criterion}>· {criterion}</p>
                        ))}
                      </div>
                    )}
                    <ul className="space-y-1 text-sm text-slate-300">
                      {quest.objectives.map((o) => (
                        <li key={o.label}>· {o.label}</li>
                      ))}
                    </ul>
                    {quest.requirement?.metric && !isDone && (
                      <p className="text-xs text-emerald-200">
                        El Sistema lo verifica: {data.state.metrics[quest.requirement.metric] ?? 0}{" "}
                        de {quest.requirement.target}{" "}
                        {REQUIREMENT_META[quest.requirement.metric]?.label}
                      </p>
                    )}
                    {verification.evaluations.find(
                      (evaluation) => evaluation.quest_id === quest.id,
                    ) &&
                      (() => {
                        const evaluation = verification.evaluations.find(
                          (item) => item.quest_id === quest.id,
                        )!;
                        return (
                          <div className="space-y-2 border-l-2 border-amber-200/30 pl-3 text-xs text-slate-300">
                            <p
                              className={evaluation.passed ? "text-emerald-300" : "text-amber-200"}
                            >
                              Intento evaluado · {evaluation.score}/100 ·{" "}
                              {evaluation.passed ? "Aprobado" : "Necesita mejoras"}
                            </p>
                            <p>{evaluation.summary}</p>
                            {evaluation.criteria.map((item) => (
                              <p key={item.criterion}>
                                {item.met ? "Cumplido" : "Pendiente"}: {item.criterion} ·{" "}
                                {item.explanation}
                              </p>
                            ))}
                            {!evaluation.passed &&
                              evaluation.improvements.map((item) => (
                                <p key={item}>Siguiente paso: {item}</p>
                              ))}
                          </div>
                        );
                      })()}
                    <div className="mt-auto flex items-center justify-between gap-3 pt-2">
                      <span className="font-mono text-xs text-amber-200">
                        +{quest.xp_reward} XP
                        {quest.duration_minutes > 0 && ` · ${quest.duration_minutes} min`}
                      </span>
                      <div className="flex items-center gap-1">
                        <button
                          className="p-2 text-slate-400 hover:text-emerald-200"
                          aria-label={`${quest.active ? "Pausar" : "Reanudar"} ${quest.name}`}
                          disabled={change.isPending}
                          onClick={() => change.mutate({ quest, action: "toggle" })}
                        >
                          {quest.active ? <Pause size={16} /> : <Play size={16} />}
                        </button>
                        {!quest.is_system && (
                          <button
                            className="p-2 text-slate-400 hover:text-rose-300"
                            aria-label={`Eliminar ${quest.name}`}
                            disabled={change.isPending}
                            onClick={() => {
                              if (window.confirm(`¿Eliminar la misión "${quest.name}"?`))
                                change.mutate({ quest, action: "delete" });
                            }}
                          >
                            <Trash2 size={16} />
                          </button>
                        )}
                        {isDone ? (
                          <StatusPill tone="emerald">
                            <Check size={12} /> Completada
                          </StatusPill>
                        ) : quest.active && !quest.accepted_at ? (
                          <button
                            className="btn-system px-3 py-1.5 text-sm"
                            disabled={change.isPending}
                            onClick={() => change.mutate({ quest, action: "accept" })}
                          >
                            {quest.requirement?.reveal ? "Revelar" : "Aceptar"}
                          </button>
                        ) : quest.active ? (
                          <button
                            className="btn-system px-3 py-1.5 text-sm"
                            onClick={() => setActive(quest)}
                          >
                            Completar
                          </button>
                        ) : (
                          <StatusPill tone="slate">En pausa</StatusPill>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              </Panel>
            );
          })}
        </div>
      )}

      <Modal
        open={active !== null}
        onClose={() => setActive(null)}
        title={active?.name ?? "Completar misión"}
      >
        {active &&
          (active.verification_method === "ai_evaluated" ? (
            <EvidenceSubmissionForm
              quest={active}
              pendingEvidence={
                verification.evidence.find(
                  (item) => item.quest_id === active.id && item.status === "pending",
                )?.content ?? ""
              }
              savedEvaluation={
                verification.evaluations.find((item) => item.quest_id === active.id) ?? null
              }
              onDone={async (result) => {
                await refresh();
                setActive(null);
                await report(result);
              }}
              onProgress={refresh}
            />
          ) : (
            <CompleteForm
              quest={active}
              period={periodKeyFor(active.quest_type, data.state)}
              onDone={async (result) => {
                await refresh();
                setActive(null);
                await report(result);
              }}
              onProgress={refresh}
            />
          ))}
      </Modal>
      <Modal open={creating} onClose={() => setCreating(false)} title="Nueva misión" wide>
        <QuestForm
          initialType={type}
          onDone={async () => {
            setCreating(false);
            await refresh();
          }}
        />
      </Modal>
    </>
  );
}

function EvidenceSubmissionForm({
  quest,
  pendingEvidence,
  savedEvaluation,
  onDone,
  onProgress,
}: {
  quest: Quest;
  pendingEvidence: string;
  savedEvaluation: MissionEvaluation | null;
  onDone: (result: ProgressResult) => Promise<void>;
  onProgress: () => Promise<void>;
}) {
  const evaluate = useServerFn(submitMissionEvidence);
  const [evidence, setEvidence] = useState(pendingEvidence);
  const [feedback, setFeedback] = useState<{
    passed: boolean;
    score: number;
    summary: string;
    criteria: MissionEvaluation["criteria"];
    correct: string[];
    incorrect: string[];
    improvements: string[];
  } | null>(null);
  const mutation = useMutation({
    mutationFn: (content: string) => evaluate({ data: { questId: quest.id, content } }),
    onSuccess: async (result) => {
      if (!result.ok) return;
      const next = {
        passed: result.evaluation.passed,
        score: result.evaluation.score,
        summary: result.evaluation.summary,
        criteria: result.evaluation.criteria_results,
        correct: result.evaluation.correct,
        incorrect: result.evaluation.incorrect,
        improvements: result.evaluation.improvements,
      };
      setFeedback(next);
      await onProgress();
      if (next.passed && result.progress)
        await onDone(result.progress as unknown as ProgressResult);
    },
  });
  const criteria =
    quest.success_criteria.length > 0
      ? quest.success_criteria
      : quest.objectives.map((objective) => objective.label);
  const displayed =
    feedback ??
    (savedEvaluation
      ? {
          passed: savedEvaluation.passed,
          score: savedEvaluation.score,
          summary: savedEvaluation.summary,
          criteria: savedEvaluation.criteria,
          correct: savedEvaluation.correct,
          incorrect: savedEvaluation.incorrect,
          improvements: savedEvaluation.improvements,
        }
      : null);

  return (
    <form
      className="space-y-4"
      onSubmit={(event) => {
        event.preventDefault();
        mutation.mutate(evidence.trim());
      }}
    >
      <p className="text-sm text-slate-300">
        {quest.evidence_required ?? "Describe con detalle qué hiciste y qué resultado obtuviste."}
      </p>
      <ul className="space-y-1 text-sm text-slate-300">
        {criteria.map((criterion) => (
          <li key={criterion}>· {criterion}</li>
        ))}
      </ul>
      <Field label="Tu evidencia">
        {(id) => (
          <textarea
            id={id}
            className="input-system min-h-32"
            minLength={20}
            maxLength={6000}
            required
            value={evidence}
            onChange={(event) => setEvidence(event.target.value)}
          />
        )}
      </Field>
      {mutation.isError && (
        <ErrorText>No se pudo enviar la evidencia. Inténtalo de nuevo.</ErrorText>
      )}
      {mutation.data && !mutation.data.ok && <ErrorText>{mutation.data.error}</ErrorText>}
      {displayed && (
        <div className="space-y-2 border-t border-amber-100/20 pt-4 text-sm">
          <p className={displayed.passed ? "text-emerald-300" : "text-amber-200"}>
            {displayed.passed ? "Misión aprobada" : "La evidencia necesita mejoras"} ·{" "}
            {displayed.score}/100
          </p>
          <p className="text-slate-300">{displayed.summary}</p>
          {displayed.criteria.map((item) => (
            <p key={item.criterion} className="text-slate-300">
              {item.met ? "Cumplido" : "Pendiente"}: {item.criterion} · {item.explanation}
            </p>
          ))}
          {displayed.correct.map((item) => (
            <p key={item} className="text-emerald-200">
              Acierto: {item}
            </p>
          ))}
          {displayed.incorrect.map((item) => (
            <p key={item} className="text-rose-200">
              Por corregir: {item}
            </p>
          ))}
          {displayed.improvements.map((item) => (
            <p key={item} className="text-emerald-100">
              Siguiente paso: {item}
            </p>
          ))}
        </div>
      )}
      {!displayed?.passed && (
        <button
          className="btn-primary w-full py-3"
          disabled={mutation.isPending || evidence.trim().length < 20}
        >
          {mutation.isPending ? "Evaluando evidencia…" : "Enviar evidencia"}
        </button>
      )}
    </form>
  );
}

function CompleteForm({
  quest,
  period,
  onDone,
  onProgress,
}: {
  quest: Quest;
  period: string;
  onDone: (result: ProgressResult) => Promise<void>;
  onProgress: () => Promise<void>;
}) {
  const [checked, setChecked] = useState<number[]>(
    quest.progress.period === period ? (quest.progress.done ?? []) : [],
  );
  const tick = useMutation({
    mutationFn: ({ index, done }: { index: number; done: boolean }) =>
      setQuestObjective(quest.id, index, done),
    onSuccess: async (_data, { index, done }) => {
      setChecked((prev) => (done ? [...prev, index] : prev.filter((i) => i !== index)));
      await onProgress();
    },
  });
  const [evidence, setEvidence] = useState("");
  const complete = useMutation({
    mutationFn: () => completeQuest(quest.id, evidence.trim() || null),
    onSuccess: onDone,
  });
  const ready = quest.objectives.every((_o, i) => checked.includes(i));

  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        complete.mutate();
      }}
    >
      <fieldset className="space-y-2">
        <legend className="hud-label mb-2">Objetivos</legend>
        {quest.objectives.map((o, i) => (
          <label key={o.label} className="flex items-center gap-3 text-sm text-slate-200">
            <input
              type="checkbox"
              className="size-4 shrink-0 accent-cyan-400"
              checked={checked.includes(i)}
              disabled={tick.isPending}
              onChange={(e) => tick.mutate({ index: i, done: e.target.checked })}
            />
            {o.label}
          </label>
        ))}
      </fieldset>
      <Field
        label={
          quest.evidence_required ? `Evidencia: ${quest.evidence_required}` : "Nota (opcional)"
        }
      >
        {(id) => (
          <textarea
            id={id}
            className="input-system min-h-24"
            required={quest.evidence_required !== null}
            value={evidence}
            onChange={(e) => setEvidence(e.target.value)}
          />
        )}
      </Field>
      {tick.isError && <ErrorText>No se pudo guardar el objetivo. Inténtalo de nuevo.</ErrorText>}
      {complete.isError && (
        <ErrorText>
          {complete.error.message.includes("ya completada")
            ? "Ya completaste esta misión en este periodo."
            : complete.error.message.includes("Requisito")
              ? "El Sistema aún no encuentra los registros que pide esta misión."
              : "No se pudo completar la misión. Inténtalo de nuevo."}
        </ErrorText>
      )}
      <button className="btn-primary w-full py-3" disabled={!ready || complete.isPending}>
        {complete.isPending ? "Registrando..." : `Reclamar ${quest.xp_reward} XP`}
      </button>
    </form>
  );
}

function QuestForm({ initialType, onDone }: { initialType: string; onDone: () => Promise<void> }) {
  const [type, setType] = useState(initialType);
  const [difficulty, setDifficulty] = useState("D");
  const create = useMutation({ mutationFn: addQuest, onSuccess: onDone });

  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const text = (key: string) => String(form.get(key) ?? "").trim();
    const labels = new Set(
      text("objectives")
        .split("\n")
        .map((l) => l.trim())
        .filter(Boolean),
    );
    create.mutate({
      name: text("name"),
      description: text("description") || null,
      quest_type: type,
      difficulty,
      duration_minutes: Number(text("duration")),
      objectives: [...labels].map((label) => ({ label })),
      evidence_required: text("evidence") || null,
    });
  };

  return (
    <form className="grid sm:grid-cols-2 gap-4" onSubmit={submit}>
      <div className="sm:col-span-2">
        <Field label="Nombre">
          {(id) => <input id={id} name="name" required maxLength={120} className="input-system" />}
        </Field>
      </div>
      <div className="sm:col-span-2">
        <Field label="Descripción">
          {(id) => <input id={id} name="description" maxLength={300} className="input-system" />}
        </Field>
      </div>
      <SelectField label="Tipo" value={type} onChange={setType} options={TYPE_OPTIONS} />
      <SelectField
        label="Dificultad"
        value={difficulty}
        onChange={setDifficulty}
        options={Object.keys(DIFFICULTY_META).map((d) => ({ value: d, label: d }))}
      />
      <p className="self-end pb-2.5 font-mono text-sm text-amber-200">
        Recompensa: +{questReward(type, difficulty)} XP
      </p>
      <Field label="Duración (min)">
        {(id) => (
          <input
            id={id}
            name="duration"
            type="number"
            min={0}
            max={10000}
            defaultValue={30}
            required
            className="input-system"
          />
        )}
      </Field>
      <div className="sm:col-span-2">
        <Field label="Objetivos, uno por línea">
          {(id) => <textarea id={id} name="objectives" className="input-system min-h-20" />}
        </Field>
      </div>
      <div className="sm:col-span-2">
        <Field label="Evidencia requerida (opcional)">
          {(id) => <input id={id} name="evidence" maxLength={200} className="input-system" />}
        </Field>
      </div>
      <div className="sm:col-span-2">
        {create.isError && <ErrorText>No se pudo crear la misión. Inténtalo de nuevo.</ErrorText>}
        <button className="btn-primary w-full py-3 mt-2" disabled={create.isPending}>
          {create.isPending ? "Creando..." : "Crear misión"}
        </button>
      </div>
    </form>
  );
}
