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
import { Zap, Flame, Target, Clock, TrendingUp, AlertTriangle } from "lucide-react";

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
    <div className="space-y-5">
      {/* Player card */}
      <Panel strong className="p-5 relative overflow-hidden">
        <div className="absolute inset-0 grid-bg opacity-40 pointer-events-none" />
        <div
          className="absolute inset-y-0 right-0 w-1/3 pointer-events-none opacity-35"
          style={{
            backgroundImage:
              "linear-gradient(135deg, transparent 0 46%, rgba(190,170,111,0.12) 46.2%, transparent 46.7%), linear-gradient(45deg, transparent 0 72%, rgba(96,190,151,0.1) 72.2%, transparent 72.7%)",
          }}
        />
        <div className="relative flex items-center gap-4">
          <div className="flex flex-col items-center gap-2">
            <RankBadge rank={rank.rank} size="lg" />
            <span className="hud-label">Rango</span>
          </div>
          <div className="flex-1 min-w-0">
            <p className="hud-label">Jugador</p>
            <h1 className="font-display text-2xl font-bold text-slate-100 truncate">
              {profile?.display_name ?? "Jugador"}
            </h1>
            <p className="font-display text-cyan-300 text-sm tracking-widest uppercase">
              {profile?.title ?? "Despierto"}
            </p>
            <div className="flex items-center gap-2 mt-2 flex-wrap">
              <StatusPill tone="cyan">Nivel {prog.level}</StatusPill>
              <StatusPill tone="emerald">
                <Flame size={11} /> {state.metrics["streak"] ?? 0} días de racha
              </StatusPill>
              <StatusPill tone="amber">
                <Zap size={11} /> {totalXp} XP total
              </StatusPill>
            </div>
          </div>
        </div>
        <div className="relative mt-4">
          <div className="flex justify-between font-mono text-[11px] text-slate-400 mb-1">
            <span>Nivel {prog.level}</span>
            <span>
              {prog.current} / {prog.needed} XP
            </span>
            <span>Nivel {prog.level + 1}</span>
          </div>
          <ProgressBar pct={prog.pct} height="h-2.5" />
        </div>
      </Panel>

      {/* Daily overview */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <Panel className="p-4">
          <div className="flex items-center gap-2 text-cyan-300">
            <Target size={16} />
            <span className="hud-label">Diarias hoy</span>
          </div>
          <p className="font-display text-2xl font-bold text-slate-100 mt-2">
            {dailyDone}
            <span className="text-slate-500 text-base">/{dailyQuests.length}</span>
          </p>
          <ProgressBar
            pct={dailyQuests.length ? (dailyDone / dailyQuests.length) * 100 : 0}
            className="mt-2"
            height="h-1.5"
          />
        </Panel>
        <Panel className="p-4">
          <div className="flex items-center gap-2 text-emerald-300">
            <TrendingUp size={16} />
            <span className="hud-label">XP 7 días</span>
          </div>
          <p className="font-display text-2xl font-bold text-slate-100 mt-2">{weekXp}</p>
          <p className="text-[11px] text-slate-500 mt-1">esfuerzo acumulado</p>
        </Panel>
        <Panel className="p-4">
          <div className="flex items-center gap-2 text-amber-300">
            <Clock size={16} />
            <span className="hud-label">Disponibilidad</span>
          </div>
          <p className="font-display text-2xl font-bold text-slate-100 mt-2">
            {profile?.availability_hours_week ?? 10}
            <span className="text-slate-500 text-base"> h/sem</span>
          </p>
          <p className="text-[11px] text-slate-500 mt-1">capacidad declarada</p>
        </Panel>
        <Panel className="p-4">
          <div className="flex items-center gap-2 text-rose-300">
            <AlertTriangle size={16} />
            <span className="hud-label">En decadencia</span>
          </div>
          <p className="font-display text-2xl font-bold text-slate-100 mt-2">
            {decayedSkills.length}
          </p>
          <p className="text-[11px] text-slate-500 mt-1">habilidades que pierden filo</p>
        </Panel>
      </div>

      {/* Attributes + next action */}
      <div className="grid lg:grid-cols-2 gap-5">
        <Panel className="p-5">
          <SectionTitle>Atributos</SectionTitle>
          <div className="grid grid-cols-2 gap-x-6 gap-y-3">
            {ATTRIBUTES.map((a) => {
              const value = attrs ? (attrs[a.key as keyof PlayerAttributes] as number) : 10;
              return (
                <div key={a.key}>
                  <div className="flex justify-between items-baseline mb-1">
                    <span className="font-display text-sm text-slate-300">{a.label}</span>
                    <span className="font-mono text-xs" style={{ color: a.color }}>
                      {value}
                    </span>
                  </div>
                  <div className="h-1.5 rounded-full bg-slate-800/70 overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-700"
                      style={{
                        width: `${Math.min(100, (value / 50) * 100)}%`,
                        background: a.color,
                        boxShadow: `0 0 8px ${a.color}66`,
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </Panel>

        <div className="space-y-5">
          <Panel className="p-5">
            <SectionTitle>Siguiente movimiento</SectionTitle>
            {nextQuest ? (
              <Link to="/misiones" className="block w-full text-left group">
                <div
                  className={`rounded-lg border p-4 transition-all ${QUEST_TYPE_META[nextQuest.quest_type]?.border} bg-void-soft/50 group-hover:bg-cyan-400/5`}
                >
                  <div className="flex items-center justify-between mb-1">
                    <StatusPill tone="cyan">
                      {QUEST_TYPE_META[nextQuest.quest_type]?.label}
                    </StatusPill>
                    <span className="font-mono text-xs text-cyan-300">
                      +{nextQuest.xp_reward} XP
                    </span>
                  </div>
                  <p className="font-display font-semibold text-slate-100 mt-2">{nextQuest.name}</p>
                  <p className="text-xs text-slate-400 mt-1">{nextQuest.description}</p>
                  <p className="font-mono text-[10px] text-slate-500 mt-2 uppercase tracking-wider">
                    Dificultad {nextQuest.difficulty} · {nextQuest.duration_minutes} min
                  </p>
                </div>
              </Link>
            ) : (
              <p className="text-sm text-slate-400">
                Todas las misiones diarias completadas. Excelente trabajo, jugador.
              </p>
            )}
          </Panel>

          {decayedSkills.length > 0 && (
            <Panel className="p-5 border-amber-400/20">
              <SectionTitle>Alerta de decadencia</SectionTitle>
              <div className="space-y-2">
                {decayedSkills.map((s) => (
                  <Link
                    key={s.id}
                    to="/habilidades"
                    search={{ id: s.id }}
                    className="w-full flex items-center justify-between px-3 py-2 rounded-lg bg-void-soft/60 border border-slate-600/30 hover:border-amber-400/40 transition-colors"
                  >
                    <span className="text-sm text-slate-200">{s.name}</span>
                    <span className="font-mono text-xs text-amber-300">listo {s.readiness}%</span>
                  </Link>
                ))}
              </div>
            </Panel>
          )}
        </div>
      </div>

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
