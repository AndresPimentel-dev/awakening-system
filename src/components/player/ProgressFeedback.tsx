import { createContext, useCallback, useContext, useState, type ReactNode } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import type { ProgressResult } from "@/lib/types";
import { levelFromXp, rankFromXp } from "@/lib/progression";
import { Modal, RankBadge, XpToast } from "./ui";

const ProgressContext = createContext<((result: ProgressResult) => Promise<void>) | null>(null);

/** Shows what a saved action earned, then reloads the player's data. */
export function ProgressProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const [award, setAward] = useState<{ amount: number; at: number } | null>(null);
  const [levelUp, setLevelUp] = useState<{ level: number; rank: string; ranked: boolean } | null>(
    null,
  );

  const report = useCallback(
    async (result: ProgressResult) => {
      if (result.xp_granted > 0) setAward({ amount: result.xp_granted, at: Date.now() });
      const level = levelFromXp(result.xp_total);
      const rank = rankFromXp(result.xp_total).rank;
      if (level > levelFromXp(result.xp_before))
        setLevelUp({ level, rank, ranked: rank !== rankFromXp(result.xp_before).rank });
      for (const a of result.achievements)
        toast(`Logro desbloqueado: ${a.name}`, {
          description: a.title ? `Nuevo título: ${a.title}` : "Lo tienes en tu inventario.",
          duration: 7000,
        });
      await queryClient.invalidateQueries({ predicate: (q) => q.queryKey[0] !== "chat" });
    },
    [queryClient],
  );

  return (
    <ProgressContext.Provider value={report}>
      {children}
      {award && <XpToast key={award.at} amount={award.amount} />}
      <Modal
        open={levelUp !== null}
        onClose={() => setLevelUp(null)}
        title={levelUp?.ranked ? "Ascenso de rango" : "Subida de nivel"}
      >
        {levelUp && (
          <div className="flex flex-col items-center gap-4 py-4 text-center">
            <div className="level-burst">
              <RankBadge rank={levelUp.rank} size="lg" />
            </div>
            <p className="font-display text-4xl font-bold text-slate-100">Nivel {levelUp.level}</p>
            <p className="text-sm text-slate-300">
              {levelUp.ranked
                ? `El Sistema te reconoce como cazador de rango ${levelUp.rank}.`
                : "Tu poder ha aumentado. El Sistema ajusta tus próximas metas."}
            </p>
            <button className="btn-primary px-6 py-2.5" onClick={() => setLevelUp(null)}>
              Continuar
            </button>
          </div>
        )}
      </Modal>
    </ProgressContext.Provider>
  );
}

export function useProgressReport() {
  const report = useContext(ProgressContext);
  if (!report) throw new Error("useProgressReport must be used within ProgressProvider");
  return report;
}
