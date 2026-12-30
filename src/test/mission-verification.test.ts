import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";

const state = vi.hoisted(() => ({
  evidence: [] as Record<string, unknown>[],
  evaluations: [] as Record<string, unknown>[],
  recordArgs: [] as Record<string, unknown>[],
  questCompleted: false,
  sequence: 0,
  failRecord: false,
}));

vi.mock("@/integrations/supabase/client.server", () => ({
  supabaseAdmin: {
    from(table: string) {
      const filters = new Map<string, unknown>();
      const query: Record<string, (column?: string, value?: unknown) => unknown> = {};
      query["select"] = () => query;
      query["eq"] = (column, value) => {
        if (column) filters.set(column, value);
        return query;
      };
      query["maybeSingle"] = async () => {
        const matches = (row: Record<string, unknown>) =>
          [...filters].every(([column, value]) => row[column] === value);
        if (table === "quests") {
          const quest = {
            id: "quest-1",
            user_id: "user-1",
            name: "Informe",
            description: "Presentar un informe",
            objectives: [{ label: "Entregar el informe" }],
            success_criteria: ["Presentar un informe de al menos 500 palabras"],
            evidence_required: "Explica el informe y sus fuentes",
            verification_method: "ai_evaluated",
          };
          return { data: matches(quest) ? quest : null, error: null };
        }
        if (table === "mission_evidence") {
          const evidence = state.evidence.find(matches);
          return { data: evidence ? { ...evidence } : null, error: null };
        }
        if (table === "mission_evaluations") {
          return { data: state.evaluations.find(matches) ?? null, error: null };
        }
        return { data: null, error: null };
      };
      return query;
    },
    async rpc(name: string, args: Record<string, unknown>) {
      if (name !== "record_mission_evaluation")
        return { data: null, error: { message: "RPC inesperado" } };
      state.recordArgs.push(args);
      if (state.failRecord) return { data: null, error: { message: "Evidencia ya evaluada" } };
      const evaluation = {
        id: `evaluation-${state.evaluations.length + 1}`,
        user_id: args["p_user"],
        quest_id: "quest-1",
        evidence_id: args["p_evidence_id"],
        passed: args["p_passed"],
        score: args["p_score"],
        summary: args["p_summary"],
        criteria: args["p_criteria"],
        correct: args["p_correct"],
        incorrect: args["p_incorrect"],
        improvements: args["p_improvements"],
      };
      state.evaluations.push(evaluation);
      const evidence = state.evidence.find((item) => item["id"] === args["p_evidence_id"]);
      if (evidence) evidence["status"] = args["p_passed"] ? "passed" : "failed";
      state.questCompleted = state.questCompleted || args["p_passed"] === true;
      return {
        data: {
          xp_granted: args["p_passed"] ? 50 : 0,
          xp_before: 0,
          xp_total: args["p_passed"] ? 50 : 0,
          achievements: [],
        },
        error: null,
      };
    },
  },
}));

import {
  generateMissionProposals,
  submitAndEvaluateMissionEvidence,
} from "@/lib/game-master.server";

function geminiResponse(passed: boolean, score: number): Response {
  const body = {
    passed,
    score,
    summary: passed ? "El informe cumple el criterio." : "Falta detalle verificable.",
    criteria_results: [
      {
        criterion: "Presentar un informe de al menos 500 palabras",
        met: passed,
        explanation: "Se revisó la evidencia.",
      },
    ],
    correct: passed ? ["Incluye el informe"] : [],
    incorrect: passed ? [] : ["No se acredita la extensión"],
    improvements: passed ? [] : ["Indica la extensión y los apartados del informe"],
  };
  return new Response(
    JSON.stringify({ candidates: [{ content: { parts: [{ text: JSON.stringify(body) }] } }] }),
    { status: 200 },
  );
}

function authenticatedDb() {
  return {
    async rpc(name: string, args: Record<string, unknown>) {
      if (name !== "submit_mission_evidence")
        return { data: null, error: { message: "RPC inesperado" } };
      if (state.questCompleted) return { data: null, error: { message: "Mision ya completada" } };
      let evidence = state.evidence.find(
        (item) => item["quest_id"] === args["p_quest_id"] && item["status"] === "pending",
      );
      if (!evidence) {
        state.sequence += 1;
        evidence = {
          id: `evidence-${state.sequence}`,
          user_id: "user-1",
          quest_id: "quest-1",
          content: "",
          status: "pending",
        };
        state.evidence.push(evidence);
      }
      evidence["content"] = args["p_content"];
      return { data: { evidence_id: evidence["id"] }, error: null };
    },
  } as unknown as SupabaseClient<Database>;
}

beforeEach(() => {
  state.evidence = [];
  state.evaluations = [];
  state.recordArgs = [];
  state.questCompleted = false;
  state.sequence = 0;
  state.failRecord = false;
  vi.stubEnv("GEMINI_API_KEY", "test-key");
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => geminiResponse(true, 90)),
  );
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("Gemini verification safeguards", () => {
  it("uses the persistent PostgreSQL quota and stops before calling Gemini when denied", async () => {
    const rpc = vi.fn(async () => ({ data: { allowed: false }, error: null }));
    const db = { rpc } as unknown as SupabaseClient<Database>;
    const result = await generateMissionProposals(db, "user-1");

    expect(result.ok).toBe(false);
    expect(rpc).toHaveBeenCalledWith("consume_game_master_rate_limit", {
      p_endpoint: "mission_proposals",
    });
    expect(fetch).not.toHaveBeenCalled();
  });

  it("records XP only for an approved evaluation and rejects duplicate completion", async () => {
    const result = await submitAndEvaluateMissionEvidence(
      authenticatedDb(),
      "user-1",
      "quest-1",
      "Preparé un informe con fuentes y extensión comprobable.",
    );
    expect(result.ok).toBe(true);
    expect(state.recordArgs).toHaveLength(1);
    expect(state.recordArgs[0]?.["p_passed"]).toBe(true);
    expect(result.ok && result.progress).toMatchObject({ xp_granted: 50 });

    const duplicate = await submitAndEvaluateMissionEvidence(
      authenticatedDb(),
      "user-1",
      "quest-1",
      "Preparé un informe con fuentes y extensión comprobable.",
    );
    expect(duplicate.ok).toBe(false);
    expect(state.recordArgs).toHaveLength(1);
  });

  it("stores a failed evaluation without XP and permits a later retry", async () => {
    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockResolvedValueOnce(geminiResponse(false, 45))
        .mockResolvedValueOnce(geminiResponse(true, 88)),
    );
    const db = authenticatedDb();
    const first = await submitAndEvaluateMissionEvidence(
      db,
      "user-1",
      "quest-1",
      "Intento inicial sin extensión verificable.",
    );
    expect(first.ok && first.evaluation.passed).toBe(false);
    expect(first.ok && first.progress).toMatchObject({ xp_granted: 0 });

    const retry = await submitAndEvaluateMissionEvidence(
      db,
      "user-1",
      "quest-1",
      "Segundo informe, 600 palabras con fuentes citadas.",
    );
    expect(retry.ok && retry.evaluation.passed).toBe(true);
    expect(state.recordArgs.map((args) => args["p_passed"])).toEqual([false, true]);
    expect(state.evaluations).toHaveLength(2);
  });

  it("leaves evidence pending after Gemini errors so the player can retry", async () => {
    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockResolvedValueOnce(new Response("unavailable", { status: 503 }))
        .mockResolvedValueOnce(geminiResponse(true, 91)),
    );
    const db = authenticatedDb();
    const failedRequest = await submitAndEvaluateMissionEvidence(
      db,
      "user-1",
      "quest-1",
      "Informe completo con detalles que superan veinte caracteres.",
    );
    expect(failedRequest.ok).toBe(false);
    expect(state.recordArgs).toHaveLength(0);
    expect(state.evidence[0]?.["status"]).toBe("pending");

    const retry = await submitAndEvaluateMissionEvidence(
      db,
      "user-1",
      "quest-1",
      "Evidencia reintentada con más información útil.",
    );
    expect(retry.ok).toBe(true);
    expect(state.recordArgs).toHaveLength(1);
  });

  it("retries invalid Gemini output and records only a valid evaluation", async () => {
    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockResolvedValueOnce(
          new Response(
            JSON.stringify({
              candidates: [{ content: { parts: [{ text: '{"passed":"yes"}' }] } }],
            }),
            { status: 200 },
          ),
        )
        .mockResolvedValueOnce(geminiResponse(true, 91)),
    );
    const result = await submitAndEvaluateMissionEvidence(
      authenticatedDb(),
      "user-1",
      "quest-1",
      "Informe completo con detalles verificables.",
    );

    expect(result.ok).toBe(true);
    expect(fetch).toHaveBeenCalledTimes(2);
    expect(state.recordArgs).toHaveLength(1);
    expect(state.recordArgs[0]?.["p_passed"]).toBe(true);
  });

  it("does not call Gemini when Supabase cannot save the evidence", async () => {
    const rpc = vi.fn(async () => {
      throw new Error("database connection lost");
    });
    const db = { rpc } as unknown as SupabaseClient<Database>;
    const result = await submitAndEvaluateMissionEvidence(
      db,
      "user-1",
      "quest-1",
      "Informe completo con detalles verificables.",
    );

    expect(result.ok).toBe(false);
    expect(rpc).toHaveBeenCalledWith("submit_mission_evidence", {
      p_quest_id: "quest-1",
      p_content: "Informe completo con detalles verificables.",
    });
    expect(fetch).not.toHaveBeenCalled();
    expect(state.recordArgs).toHaveLength(0);
  });

  it("does not report rewards when Supabase rejects the evaluation write", async () => {
    state.failRecord = true;
    const result = await submitAndEvaluateMissionEvidence(
      authenticatedDb(),
      "user-1",
      "quest-1",
      "Informe completo con detalles verificables.",
    );

    expect(result.ok).toBe(false);
    expect(state.recordArgs).toHaveLength(1);
    expect(state.evaluations).toHaveLength(0);
    expect(state.evidence[0]?.["status"]).toBe("pending");
  });

  it("does not grant rewards after Gemini returns invalid output twice", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(
        async () =>
          new Response(
            JSON.stringify({
              candidates: [{ content: { parts: [{ text: "not valid JSON" }] } }],
            }),
            { status: 200 },
          ),
      ),
    );
    const result = await submitAndEvaluateMissionEvidence(
      authenticatedDb(),
      "user-1",
      "quest-1",
      "Informe completo con detalles verificables.",
    );

    expect(result.ok).toBe(false);
    expect(fetch).toHaveBeenCalledTimes(2);
    expect(state.recordArgs).toHaveLength(0);
    expect(state.evidence[0]?.["status"]).toBe("pending");
  });

  it("does not record an evaluation when Gemini cannot be reached", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        throw new Error("network unavailable");
      }),
    );
    const result = await submitAndEvaluateMissionEvidence(
      authenticatedDb(),
      "user-1",
      "quest-1",
      "Informe completo con detalles verificables.",
    );

    expect(result.ok).toBe(false);
    expect(state.recordArgs).toHaveLength(0);
    expect(state.evidence[0]?.["status"]).toBe("pending");
  });

  it("refuses to record a Gemini result if pending evidence changed during evaluation", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        if (state.evidence[0])
          state.evidence[0]["content"] = "Different evidence replaced the evaluated version.";
        return geminiResponse(true, 94);
      }),
    );
    const result = await submitAndEvaluateMissionEvidence(
      authenticatedDb(),
      "user-1",
      "quest-1",
      "Original evidence with sufficient length for evaluation.",
    );
    expect(result.ok).toBe(false);
    expect(state.recordArgs).toHaveLength(0);
    expect(state.evidence[0]?.["status"]).toBe("pending");
  });

  it("serializes concurrent submissions so a passing attempt grants once", async () => {
    const db = authenticatedDb();
    const results = await Promise.all([
      submitAndEvaluateMissionEvidence(
        db,
        "user-1",
        "quest-1",
        "Informe con fuentes, análisis y extensión superior a quinientas palabras.",
      ),
      submitAndEvaluateMissionEvidence(
        db,
        "user-1",
        "quest-1",
        "Informe con fuentes, análisis y extensión superior a quinientas palabras.",
      ),
    ]);
    expect(results.filter((result) => result.ok)).toHaveLength(1);
    expect(state.recordArgs).toHaveLength(1);
    expect(state.questCompleted).toBe(true);
  });
});
