import { useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Trash2 } from "lucide-react";
import type { Skill } from "@/lib/types";
import type { SkillProgression } from "@/lib/skill-progression";
import { deleteSkill, getAssessments, logAssessment, upgradeSkill } from "@/lib/queries";
import { readiness, readinessLabel } from "@/lib/progression";
import { useProgressReport } from "./ProgressFeedback";
import { ErrorText, Field, ProgressBar, SelectField, StatusPill } from "./ui";

export function SkillDetail({
  skill,
  progression,
  requires,
  availableXp,
  onDeleted,
  onUpgraded,
}: {
  skill: Skill;
  progression: SkillProgression;
  requires: string[];
  availableXp: number;
  onDeleted: () => Promise<void>;
  onUpgraded: () => Promise<void>;
}) {
  const historyKey = ["assessments", skill.id];
  const history = useQuery({ queryKey: historyKey, queryFn: () => getAssessments(skill.id) });
  const [mastery, setMastery] = useState(skill.mastery);
  const [confidence, setConfidence] = useState<string>(skill.confidence);
  const [evidence, setEvidence] = useState("");
  const report = useProgressReport();
  const save = useMutation({
    mutationFn: () => logAssessment(skill.id, mastery, confidence, evidence.trim() || null),
    onSuccess: async (result) => {
      setEvidence("");
      await report(result);
    },
  });
  const remove = useMutation({ mutationFn: () => deleteSkill(skill.id), onSuccess: onDeleted });
  const upgrade = useMutation({ mutationFn: () => upgradeSkill(skill.id), onSuccess: onUpgraded });
  const ready = readiness(skill);
  const status = readinessLabel(ready);
  const recordedNotes =
    history.data?.filter((assessment) => Boolean(assessment.evidence?.trim())).length ?? 0;
  const recordedNotesLabel = history.isPending
    ? "cargando..."
    : history.isError
      ? "no disponible"
      : `${recordedNotes} notas de práctica`;
  const progressionStatus = {
    blocked: "Bloqueada",
    available: "Disponible",
    unlocked: "En desarrollo",
    maximized: "Dominada",
  }[progression.status];

  return (
    <div className="space-y-5">
      <div className="space-y-3">
        <StatusPill>{skill.domain}</StatusPill>
        <p
          className={`font-display text-sm font-semibold ${progression.status === "blocked" ? "text-slate-400" : progression.status === "maximized" ? "text-amber-200" : "text-emerald-300"}`}
        >
          {progressionStatus}
        </p>
        {skill.description && <p className="text-sm text-slate-300">{skill.description}</p>}
        <p className="font-mono text-xs text-amber-200">
          Nivel {skill.skill_level} / {skill.max_level}
        </p>
        <div className="grid grid-cols-2 gap-3 border-y border-amber-100/10 py-3 text-xs">
          <p className="text-slate-400">
            Nivel requerido <span className="text-slate-100">{progression.requiredLevel}</span>
          </p>
          <p className="text-slate-400">
            XP acumulada <span className="text-slate-100">{progression.requiredXp}</span>
          </p>
          <p className="text-slate-400">
            {progression.attributeLabel}{" "}
            <span className="text-slate-100">{progression.requiredAttribute}</span>
          </p>
          <p className="text-slate-400">
            Actual <span className="text-slate-100">{progression.currentAttribute}</span>
          </p>
        </div>
        {progression.missing.length > 0 && (
          <div className="space-y-1 text-xs text-amber-200">
            <p className="hud-label">Pendiente para desbloquear</p>
            {progression.missing.map((requirement) => (
              <p key={requirement}>· {requirement}</p>
            ))}
          </div>
        )}
        <div className="space-y-3 border-y border-amber-100/10 py-3">
          <div>
            <div className="mb-1 flex justify-between gap-3 text-sm">
              <span className="text-slate-400">Autoevaluación</span>
              <span className="font-mono text-cyan-200">{skill.mastery}%</span>
            </div>
            <ProgressBar pct={skill.mastery} />
            <p className={`mt-1 text-right text-xs ${status.color}`}>
              Preparación actual · {ready}% ({status.label})
            </p>
          </div>
          <div>
            <div className="mb-1 flex justify-between gap-3 text-sm">
              <span className="text-slate-400">Dominio demostrado</span>
              <span className="font-mono text-emerald-200">{skill.demonstrated_mastery}%</span>
            </div>
            <ProgressBar pct={skill.demonstrated_mastery} />
            <p className="mt-1 text-xs text-slate-500">
              Avanza con misiones asociadas y verificadas; la autoevaluación no abre requisitos.
            </p>
          </div>
          <p className="text-xs text-slate-400">
            Evidencia registrada: {recordedNotesLabel}
            {" · "}las notas personales no están verificadas.
          </p>
        </div>
        {requires.length > 0 && (
          <p className="text-sm text-slate-400">Requiere: {requires.join(", ")}</p>
        )}
        {skill.next_action && (
          <p className="text-sm text-cyan-200">Siguiente acción: {skill.next_action}</p>
        )}
        {skill.effects.length > 0 && (
          <div className="space-y-1 text-xs text-slate-300">
            <p className="hud-label">Efectos de nivel</p>
            {skill.effects.map((effect) => (
              <p key={`${effect.level}-${effect.description}`}>
                Nv. {effect.level}: {effect.description}
              </p>
            ))}
          </div>
        )}
      </div>

      {skill.skill_level < skill.max_level && (
        <section className="space-y-2 border-t border-amber-100/10 pt-4">
          <div className="flex items-baseline justify-between gap-3 text-sm">
            <h3 className="font-display font-semibold text-slate-100">Mejora de habilidad</h3>
            <span className="font-mono text-xs text-amber-200">{skill.upgrade_xp_cost} XP</span>
          </div>
          <p className="text-xs text-slate-400">XP disponible: {availableXp}</p>
          {upgrade.isError && (
            <ErrorText>No se pudo adquirir la mejora o falta XP disponible.</ErrorText>
          )}
          <button
            className="btn-primary w-full py-2.5"
            disabled={upgrade.isPending || availableXp < skill.upgrade_xp_cost}
            onClick={() => upgrade.mutate()}
          >
            {upgrade.isPending ? "Aplicando mejora..." : `Mejorar a nivel ${skill.skill_level + 1}`}
          </button>
        </section>
      )}

      {progression.status === "blocked" && (
        <p className="border-l-2 border-slate-500/50 pl-3 text-xs text-slate-400">
          Completa misiones y desarrolla las habilidades previas para abrir este camino.
        </p>
      )}
      <form
        className="space-y-4 border-t border-cyan-400/15 pt-5"
        onSubmit={(e) => {
          e.preventDefault();
          save.mutate();
        }}
      >
        <fieldset
          disabled={progression.status === "blocked" || progression.status === "maximized"}
          className="space-y-4 disabled:opacity-50"
        >
          <Field label={`Nueva evaluación: ${mastery}%`}>
            {(id) => (
              <input
                id={id}
                type="range"
                min={0}
                max={100}
                step={5}
                value={mastery}
                onChange={(e) => setMastery(Number(e.target.value))}
                className="w-full accent-cyan-400"
              />
            )}
          </Field>
          <SelectField
            label="Confianza"
            value={confidence}
            onChange={setConfidence}
            options={[
              { value: "baja", label: "Baja" },
              { value: "media", label: "Media" },
              { value: "alta", label: "Alta" },
            ]}
          />
          <Field label="Nota de práctica (opcional)">
            {(id) => (
              <input
                id={id}
                className="input-system"
                value={evidence}
                onChange={(e) => setEvidence(e.target.value)}
              />
            )}
          </Field>
          {save.isError && (
            <ErrorText>No se pudo guardar la evaluación. Inténtalo de nuevo.</ErrorText>
          )}
          <button className="btn-primary w-full py-3" disabled={save.isPending}>
            {save.isPending ? "Guardando..." : "Registrar práctica"}
          </button>
        </fieldset>
      </form>

      <section className="border-t border-cyan-400/15 pt-4">
        <h3 className="hud-label mb-2">Historial</h3>
        {history.isError && <ErrorText>No se pudo cargar el historial.</ErrorText>}
        {history.data?.length === 0 && (
          <p className="text-sm text-slate-400">Aún no hay evaluaciones.</p>
        )}
        <ul className="space-y-2">
          {history.data?.map((a) => (
            <li key={a.id} className="flex justify-between gap-3 text-sm">
              <span className="min-w-0 text-slate-300">
                {new Date(a.created_at).toLocaleDateString("es")}
                {a.evidence && ` · ${a.evidence}`}
              </span>
              <span className="shrink-0 font-mono text-cyan-300">{a.mastery}%</span>
            </li>
          ))}
        </ul>
      </section>

      {skill.is_custom && (
        <div>
          {remove.isError && <ErrorText>No se pudo eliminar la habilidad.</ErrorText>}
          <button
            className="inline-flex items-center gap-2 text-sm text-slate-400 hover:text-rose-300"
            disabled={remove.isPending}
            onClick={() => {
              if (window.confirm(`¿Eliminar "${skill.name}" y su historial?`)) remove.mutate();
            }}
          >
            <Trash2 size={15} /> Eliminar habilidad
          </button>
        </div>
      )}
    </div>
  );
}
