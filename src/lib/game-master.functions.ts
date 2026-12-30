import { createServerFn } from "@tanstack/react-start";
import z from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import {
  chatWithGameMaster,
  generateEvolutionReport,
  generateMissionProposals,
  submitAndEvaluateMissionEvidence,
} from "./game-master.server";

export const sendGameMasterMessage = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((d) => z.object({ message: z.string().trim().min(1).max(4000) }).parse(d))
  .handler(async ({ data, context }) =>
    chatWithGameMaster(context.supabase, context.userId, data.message),
  );

export const requestMissionProposals = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => generateMissionProposals(context.supabase, context.userId));

export const submitMissionEvidence = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((d) =>
    z
      .object({
        questId: z.string().uuid(),
        content: z.string().trim().min(20).max(6000),
      })
      .parse(d),
  )
  .handler(async ({ data, context }) =>
    submitAndEvaluateMissionEvidence(context.supabase, context.userId, data.questId, data.content),
  );

export const requestEvolutionReport = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => generateEvolutionReport(context.supabase, context.userId));
