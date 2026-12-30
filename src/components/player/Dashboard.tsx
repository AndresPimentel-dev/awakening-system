import { useMemo } from "react";
import { Link } from "@tanstack/react-router";
import type {
  Profile,
  PlayerAttributes,
  Quest,
  QuestCompletion,
  XpTransaction,
  Skill,
  PlayerState,
} from "@/lib/types";
import { levelProgress, rankFromXp, readiness } from "@/lib/progression";
import { ATTRIBUTES, QUEST_TYPE_META } from "@/lib/constants";
import { RankBadge, ProgressBar, Panel, SectionTitle, StatusPill } from "./ui";
import { Flame, Target, Clock, TrendingUp, AlertTriangle } from "lucide-react";

interface Props {
  profile: Profile | null;
  attrs: PlayerAttributes | null;
  skills: Skill[];
  quests: Quest[];
  completions: QuestCompletion[];
  xp: XpTransaction[];
  totalXp: number;
  state: PlayerState;
}

export function Dashboard({
  profile,
  attrs,
  skills,
  quests,
  completions,
  xp,
  totalXp,
  state,
}: Props) {
  const prog = levelProgress(totalXp);
  const rank = rankFromXp(totalXp);

  const todayDone = useMemo(() => {
    const done = new Set(
      completions.filter((c) => c.period_key === state.today).map((c) => c.quest_id),
    );
    return done;
  }, [completions, state.today]);

  const dailyQuests = useMemo(
    () => quests.filter((q) => q.quest_type === "daily" && q.active),
    [quests],
  );
  const dailyDone = dailyQuests.filter((q) => todayDone.has(q.id)).length;

  const weekXp = useMemo(() => {
    const weekAgo = Date.now() - 7 * 86_400_000;
    return xp
      .filter((t) => new Date(t.created_at).getTime() >= weekAgo)
      .reduce((a, t) => a + t.amount, 0);
  }, [xp]);

  const decayedSkills = useMemo(
    () =>
      skills
        .map((s) => ({ ...s, readiness: readiness(s) }))
        .filter((s) => s.readiness < 40)
        .sort((a, b) => a.readiness - b.readiness)
        .slice(0, 3),
    [skills],
  );

  const nextQuest = dailyQuests.find((q) => !todayDone.has(q.id));

  return (
    <div className="space-y-7 animate-fade-in">
      <section className="relative isolate overflow-hidden rounded-2xl border border-amber-200/20 bg-[linear-gradient(135deg,#18251d_0%,#0c1511_58%,#101510_100%)]">
        <div
          className="pointer-events-none absolute inset-0 opacity-35"
          style={{
            backgroundImage:
              "repeating-linear-gradient(135deg,transparent 0 38px,rgba(218,195,128,.08) 39px,transparent 40px 78px)",
          }}
        />
        <div className="relative grid gap-8 p-5 sm:p-7 lg:grid-cols-[1.1fr_.9fr] lg:items-end">
          <div className="flex min-w-0 items-center gap-5">
            <div className="relative grid size-20 shrink-0 place-items-center rounded-full border border-amber-200/40 bg-black/20 shadow-[inset_0_0_24px_rgba(201,170,94,.12)] sm:size-24">
              <span className="absolute inset-1 rounded-full border border-emerald-200/15" />
              <RankBadge rank={rank.rank} size="lg" />
            </div>
            <div className="min-w-0">
              <p className="hud-label text-amber-200/70">Registro de campaña · despertar activo</p>
              <h1 className="mt-1 truncate font-display text-3xl font-bold text-slate-50 sm:text-4xl">
                {profile?.display_name ?? "Jugador"}
              </h1>
              <p className="font-display text-sm uppercase text-emerald-200">
                {profile?.title ?? "Despierto"}
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                <StatusPill tone="emerald">Nivel {prog.level}</StatusPill>
                <StatusPill tone="amber">
                  <Flame size={11} /> {state.metrics["streak"] ?? 0} días
                </StatusPill>
              </div>
            </div>
          </div>
          <div className="border-t border-amber-100/15 pt-4 lg:border-l lg:border-t-0 lg:pl-7 lg:pt-0">
            <div className="mb-2 flex items-end justify-between gap-3">
              <div>
                <p className="hud-label">Siguiente umbral</p>
                <p className="font-display text-xl font-semibold text-amber-100">
                  Nivel {prog.level + 1}
                </p>
              </div>
              <p className="font-mono text-xs text-emerald-100">
                {prog.current} / {prog.needed} XP
              </p>
            </div>
            <ProgressBar pct={prog.pct} height="h-3" />
            <p className="mt-2 text-xs text-slate-400">
              {totalXp.toLocaleString("es")} XP acumulada · Rango {rank.rank}
            </p>
          </div>
        </div>
      </section>

      <dl className="grid grid-cols-2 divide-x divide-y divide-amber-100/10 border-y border-amber-100/10 sm:grid-cols-4 sm:divide-y-0">
        {[
          {
            label: "Misiones de hoy",
            value: `${dailyDone}/${dailyQuests.length}`,
            icon: Target,
            accent: "text-emerald-200",
          },
          {
            label: "XP · 7 días",
            value: weekXp.toLocaleString("es"),
            icon: TrendingUp,
            accent: "text-amber-200",
          },
          {
            label: "Horas · semana",
            value: `${profile?.availability_hours_week ?? 10} h`,
            icon: Clock,
            accent: "text-slate-200",
          },
          {
            label: "Habilidades por revisar",
            value: decayedSkills.length,
            icon: AlertTriangle,
            accent: "text-rose-200",
          },
        ].map((item) => (
          <div key={item.label} className="px-4 py-4 sm:px-5">
            <dt className="flex items-center gap-2 text-[11px] text-slate-500">
              <item.icon size={14} className={item.accent} />
              {item.label}
            </dt>
            <dd className={`mt-1 font-display text-2xl font-bold ${item.accent}`}>{item.value}</dd>
          </div>
        ))}
      </dl>

      <div className="grid overflow-hidden rounded-2xl border border-amber-100/15 bg-void-soft/75 lg:grid-cols-[1.15fr_.85fr]">
        <section className="p-5 sm:p-6">
          <div className="mb-5 flex items-end justify-between gap-3 border-b border-amber-100/10 pb-3">
            <div>
              <p className="hud-label text-emerald-200/70">Lectura del personaje</p>
              <h2 className="font-display text-xl font-semibold text-slate-100">Atributos</h2>
            </div>
            <span className="font-mono text-[10px] text-slate-500">
              BASE · {attrs?.last_activity_date ?? "SIN REGISTRO"}
            </span>
          </div>
          <div className="grid grid-cols-1 gap-x-7 gap-y-4 sm:grid-cols-2">
            {ATTRIBUTES.map((attribute, index) => {
              const value = attrs ? (attrs[attribute.key as keyof PlayerAttributes] as number) : 10;
              return (
                <div
                  key={attribute.key}
                  className="grid grid-cols-[22px_minmax(0,1fr)] items-center gap-2"
                >
                  <span className="font-mono text-[10px] text-slate-600">0{index + 1}</span>
                  <div>
                    <div className="mb-1 flex items-baseline justify-between">
                      <span className="font-display text-sm text-slate-300">{attribute.label}</span>
                      <span className="font-mono text-xs" style={{ color: attribute.color }}>
                        {value}
                      </span>
                    </div>
                    <div className="h-1.5 overflow-hidden rounded-sm bg-black/40">
                      <div
                        className="h-full rounded-sm transition-[width] duration-700"
                        style={{
                          width: `${Math.min(100, (value / 50) * 100)}%`,
                          background: attribute.color,
                          boxShadow: `0 0 10px ${attribute.color}55`,
                        }}
                      />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        <section className="relative overflow-hidden border-t border-amber-100/10 bg-[linear-gradient(145deg,rgba(174,147,77,.1),transparent_62%)] p-5 sm:p-6 lg:border-l lg:border-t-0">
          <div
            className="pointer-events-none absolute right-0 top-0 h-full w-2/5 opacity-30"
            style={{
              backgroundImage:
                "linear-gradient(135deg,transparent 49.5%,rgba(211,184,107,.22) 50%,transparent 50.5%)",
            }}
          />
          <div className="relative">
            <p className="hud-label text-amber-200/70">Orden del Sistema</p>
            <h2 className="mt-1 font-display text-xl font-semibold text-slate-100">
              Siguiente misión
            </h2>
            {nextQuest ? (
              <Link to="/misiones" className="group mt-5 block">
                <div className="border-l-2 border-amber-200/60 pl-4 transition-transform duration-200 group-hover:translate-x-1">
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                    <span className="font-mono text-[10px] uppercase tracking-wider text-emerald-200">
                      {QUEST_TYPE_META[nextQuest.quest_type]?.label}
                    </span>
                    <span className="font-mono text-[10px] text-amber-200">
                      +{nextQuest.xp_reward} XP
                    </span>
                  </div>
                  <p className="mt-2 font-display text-2xl font-semibold text-slate-50">
                    {nextQuest.name}
                  </p>
                  <p className="mt-1 max-w-md text-sm leading-relaxed text-slate-400">
                    {nextQuest.description}
                  </p>
                  <p className="mt-4 font-mono text-[10px] uppercase tracking-wider text-slate-500">
                    Dificultad {nextQuest.difficulty} · {nextQuest.duration_minutes} minutos
                  </p>
                </div>
              </Link>
            ) : (
              <p className="mt-5 text-sm text-slate-400">
                Todas las misiones diarias están completas.
              </p>
            )}
          </div>
        </section>
      </div>

      {decayedSkills.length > 0 && (
        <section className="border-t border-rose-200/15 pt-5">
          <div className="mb-3 flex items-center gap-2 text-rose-200">
            <AlertTriangle size={15} />
            <h2 className="font-display text-lg font-semibold">Habilidades que piden atención</h2>
          </div>
          <div className="grid gap-2 sm:grid-cols-3">
            {decayedSkills.map((skill) => (
              <Link
                key={skill.id}
                to="/habilidades"
                search={{ id: skill.id }}
                className="flex items-center justify-between gap-3 border-b border-slate-200/10 py-3 hover:border-amber-200/40"
              >
                <span className="min-w-0 truncate text-sm text-slate-200">{skill.name}</span>
                <span className="shrink-0 font-mono text-xs text-amber-200">
                  {skill.readiness}%
                </span>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* Goals preview */}
      {profile?.priorities && profile.priorities.length > 0 && (
        <Panel className="p-5">
          <SectionTitle>Prioridades activas</SectionTitle>
          <div className="flex flex-wrap gap-2">
            {profile.priorities.map((p) => (
              <StatusPill key={p} tone="cyan">
                {p}
              </StatusPill>
            ))}
          </div>
        </Panel>
      )}
    </div>
  );
}
