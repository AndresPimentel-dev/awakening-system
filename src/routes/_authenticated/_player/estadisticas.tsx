import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { DOMAIN_META, DOMAINS } from "@/lib/constants";
import { levelProgress, rankFromXp, RANKS } from "@/lib/progression";
import { playerQuery } from "@/lib/queries";
import { pageHead } from "@/lib/page-head";
import { PageHeader } from "@/components/player/shell";
import { Panel, RankBadge, SectionTitle } from "@/components/player/ui";

export const Route = createFileRoute("/_authenticated/_player/estadisticas")({
  head: () => pageHead("Estadísticas", "Tu XP, tu rango y tu dominio demostrado por rama."),
  component: StatsPage,
});

const DAYS = 14;

function StatsPage() {
  const { data } = useSuspenseQuery(playerQuery);
  const rank = rankFromXp(data.totalXp).rank;
  const days = Array.from({ length: DAYS }, (_, i) => {
    const date = new Date();
    date.setDate(date.getDate() - (DAYS - 1 - i));
    const key = date.toDateString();
    const xp = data.xp
      .filter((t) => new Date(t.created_at).toDateString() === key)
      .reduce((sum, t) => sum + t.amount, 0);
    return { label: date.toLocaleDateString("es", { day: "numeric", month: "short" }), xp };
  });
  const maxXp = Math.max(1, ...days.map((d) => d.xp));
  const totals = [
    { label: "XP total", value: data.totalXp },
    { label: "Nivel", value: levelProgress(data.totalXp).level },
    {
      label: "Misiones completadas",
      value: data.state.metrics["missions_total"] ?? data.completions.length,
    },
    { label: "Días de racha", value: data.state.metrics["streak"] ?? 0 },
  ];

  return (
    <>
      <PageHeader title="Estadísticas" subtitle="La huella de XP y maestría de tu campaña." />
      <div className="space-y-7">
        <dl className="grid grid-cols-2 divide-x divide-y divide-amber-100/10 border-y border-amber-100/10 sm:grid-cols-4 sm:divide-y-0">
          {totals.map((t) => (
            <div key={t.label} className="px-4 py-4 sm:px-5">
              <dt className="hud-label">{t.label}</dt>
              <dd className="mt-1 font-display text-3xl font-bold text-amber-100">{t.value}</dd>
            </div>
          ))}
        </dl>
        <section className="rounded-2xl border border-amber-100/15 bg-[linear-gradient(150deg,rgba(22,34,26,.82),rgba(8,14,11,.9))] p-5 sm:p-7">
          <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="hud-label text-emerald-200/70">Ritmo de avance</p>
              <h2 className="font-display text-xl font-semibold text-slate-100">
                XP · últimos {DAYS} días
              </h2>
            </div>
            <p className="font-mono text-xs text-amber-100">
              {days.reduce((sum, day) => sum + day.xp, 0).toLocaleString("es")} XP registrados
            </p>
          </div>
          <ul className="flex h-48 items-end gap-1 border-b border-amber-100/10 sm:gap-2">
            {days.map((d) => (
              <li
                key={d.label}
                aria-label={`${d.label}: ${d.xp} XP`}
                title={`${d.label}: ${d.xp} XP`}
                className="flex h-full min-w-0 flex-1 flex-col justify-end gap-1 text-center"
              >
                {d.xp > 0 && <span className="font-mono text-[10px] text-amber-100">{d.xp}</span>}
                <span
                  className="min-h-0.5 rounded-t-sm"
                  style={{
                    background: "linear-gradient(180deg,#d8bf79,#39866a)",
                    height: `${Math.max(2, (d.xp / maxXp) * 80)}%`,
                  }}
                />
              </li>
            ))}
          </ul>
          <div className="mt-2 flex justify-between font-mono text-[11px] text-slate-400">
            <span>{days[0]?.label}</span>
            <span>{days[days.length - 1]?.label}</span>
          </div>
        </section>
        <div className="grid lg:grid-cols-2 gap-5">
          <Panel className="p-5">
            <SectionTitle>Dominio demostrado por dominio</SectionTitle>
            <div className="space-y-3">
              {DOMAINS.map((domain) => {
                const skills = data.skills.filter((s) => s.domain === domain);
                if (skills.length === 0) return null;
                const avg = Math.round(
                  skills.reduce((sum, s) => sum + s.demonstrated_mastery, 0) / skills.length,
                );
                return (
                  <div key={domain}>
                    <div className="flex justify-between gap-3 text-sm mb-1">
                      <span className="text-slate-300">{domain}</span>
                      <span className="font-mono" style={{ color: DOMAIN_META[domain]?.hex }}>
                        {avg}%
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-slate-800/70 overflow-hidden">
                      <div
                        className="h-full rounded-full transition-[width] duration-700"
                        style={{
                          width: `${avg}%`,
                          background: DOMAIN_META[domain]?.hex,
                          boxShadow: `0 0 10px ${DOMAIN_META[domain]?.hex}55`,
                        }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </Panel>
          <Panel className="p-5">
            <SectionTitle>Rangos</SectionTitle>
            <ul className="space-y-2">
              {RANKS.map((r) => (
                <li
                  key={r.rank}
                  aria-current={r.rank === rank ? "true" : undefined}
                  className={`flex items-center gap-3 rounded-lg border px-3 py-2 ${
                    r.rank === rank ? "border-amber-200/35 bg-amber-100/5" : "border-transparent"
                  } ${data.totalXp >= r.minXp ? "" : "opacity-50"}`}
                >
                  <RankBadge rank={r.rank} size="sm" />
                  <span className="text-sm text-slate-300">Nivel {r.minLevel}</span>
                  <span className="ml-auto font-mono text-xs text-slate-400">{r.minXp} XP</span>
                </li>
              ))}
            </ul>
          </Panel>
        </div>
      </div>
    </>
  );
}
