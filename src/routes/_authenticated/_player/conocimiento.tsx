import { useState } from "react";
import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { BookOpen, Trash2 } from "lucide-react";
import { addJournalEntry, deleteJournalEntry, journalQuery, playerQuery } from "@/lib/queries";
import { pageHead } from "@/lib/page-head";
import { PageHeader } from "@/components/player/shell";
import {
  EmptyState,
  ErrorText,
  Field,
  Panel,
  ProgressBar,
  SectionTitle,
} from "@/components/player/ui";

export const Route = createFileRoute("/_authenticated/_player/conocimiento")({
  head: () => pageHead("Conocimiento", "Tu diario y tus habilidades de aprendizaje."),
  loader: ({ context }) => context.queryClient.ensureQueryData(journalQuery),
  component: KnowledgePage,
});

function KnowledgePage() {
  const { data: entries } = useSuspenseQuery(journalQuery);
  const { data: player } = useSuspenseQuery(playerQuery);
  const queryClient = useQueryClient();
  const refresh = () => queryClient.invalidateQueries({ queryKey: journalQuery.queryKey });
  const [content, setContent] = useState("");
  const [mood, setMood] = useState("");
  const add = useMutation({
    mutationFn: () => addJournalEntry(content.trim(), mood.trim() || null),
    onSuccess: async () => {
      setContent("");
      setMood("");
      await refresh();
    },
  });
  const remove = useMutation({ mutationFn: deleteJournalEntry, onSuccess: refresh });
  const skills = player.skills.filter((s) => s.domain === "Conocimiento y Aprendizaje");

  return (
    <>
      <PageHeader title="Conocimiento" subtitle="Anota lo que aprendes y cómo avanzas." />
      <div className="grid lg:grid-cols-[2fr_1fr] gap-5 items-start">
        <div className="space-y-5">
          <Panel className="p-5">
            <form
              className="space-y-4"
              onSubmit={(e) => {
                e.preventDefault();
                add.mutate();
              }}
            >
              <Field label="Entrada del diario">
                {(id) => (
                  <textarea
                    id={id}
                    required
                    className="input-system min-h-28"
                    value={content}
                    onChange={(e) => setContent(e.target.value)}
                  />
                )}
              </Field>
              <Field label="Ánimo (opcional)">
                {(id) => (
                  <input
                    id={id}
                    maxLength={40}
                    className="input-system"
                    value={mood}
                    onChange={(e) => setMood(e.target.value)}
                  />
                )}
              </Field>
              {add.isError && (
                <ErrorText>No se pudo guardar la entrada. Inténtalo de nuevo.</ErrorText>
              )}
              <button
                className="btn-primary px-5 py-2.5"
                disabled={add.isPending || !content.trim()}
              >
                {add.isPending ? "Guardando..." : "Guardar entrada"}
              </button>
            </form>
          </Panel>
          {remove.isError && <ErrorText>No se pudo eliminar la entrada.</ErrorText>}
          {entries.length === 0 ? (
            <EmptyState
              icon={<BookOpen size={32} />}
              title="Tu diario está vacío"
              hint="Escribe tu primera entrada arriba."
            />
          ) : (
            entries.map((entry) => (
              <Panel key={entry.id} className="p-5">
                <div className="flex items-start justify-between gap-3">
                  <p className="hud-label">
                    {new Date(entry.created_at).toLocaleDateString("es", { dateStyle: "long" })}
                    {entry.mood && ` · ${entry.mood}`}
                  </p>
                  <button
                    aria-label="Eliminar entrada"
                    className="shrink-0 text-slate-400 hover:text-rose-300"
                    disabled={remove.isPending}
                    onClick={() => {
                      if (window.confirm("¿Eliminar esta entrada?")) remove.mutate(entry.id);
                    }}
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
                <p className="mt-2 whitespace-pre-wrap break-words text-sm text-slate-200">
                  {entry.content}
                </p>
              </Panel>
            ))
          )}
        </div>
        <Panel className="p-5">
          <SectionTitle>Aprendizaje</SectionTitle>
          <div className="space-y-4">
            {skills.map((s) => (
              <Link key={s.id} to="/habilidades" search={{ id: s.id }} className="block group">
                <span className="mb-1 flex items-center justify-between gap-3 text-sm text-slate-300 group-hover:text-cyan-200">
                  <span className="min-w-0 truncate">{s.name}</span>
                  <span className="shrink-0 font-mono text-xs">DEM {s.demonstrated_mastery}%</span>
                </span>
                <p className="mb-1 text-xs text-slate-500">Autoevaluación {s.mastery}%</p>
                <ProgressBar pct={s.demonstrated_mastery} />
              </Link>
            ))}
          </div>
        </Panel>
      </div>
    </>
  );
}
