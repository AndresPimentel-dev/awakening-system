import postgres from "postgres";

const connectionString = process.env["DATABASE_URL"];
if (!connectionString) throw new Error("DATABASE_URL is required for the evidence-race test.");

const sql = postgres(connectionString, { max: 4 });
const userId = "10000000-0000-4000-8000-000000000006";
const originalContent = "Original evidence captured by Gemini before the concurrent replacement.";
const replacementContent =
  "Replacement evidence committed while Gemini still evaluates the prior version.";
let releaseQuestLock = () => {};
let signalQuestLocked = () => {};
const questLocked = new Promise<void>((resolve) => {
  signalQuestLocked = resolve;
});
const finishQuestTransaction = new Promise<void>((resolve) => {
  releaseQuestLock = resolve;
});

try {
  await sql`INSERT INTO public.profiles (user_id, display_name)
    VALUES (${userId}, 'Evidence race test') ON CONFLICT (user_id) DO NOTHING`;
  await sql`INSERT INTO public.player_attributes (user_id) VALUES (${userId}) ON CONFLICT (user_id) DO NOTHING`;
  const [{ id: questId }] = await sql<{ id: string }[]>`
    INSERT INTO public.quests (user_id, name, quest_type, difficulty, category, xp_reward, objectives,
      accepted_at, source, verification_method, success_criteria, evidence_required)
    VALUES (${userId}, 'Concurrent evidence mission', 'side', 'D', 'general', 50, '[]'::jsonb,
      now(), 'ai', 'ai_evaluated', '["Evidence matches evaluated text"]'::jsonb, 'Evidence text')
    RETURNING id`;
  const [{ id: evidenceId }] = await sql<{ id: string }[]>`
    INSERT INTO public.mission_evidence (user_id, quest_id, period_key, attempt, content)
    VALUES (${userId}, ${questId}, 'once', 1, ${originalContent}) RETURNING id`;

  const submitter = sql.begin(async (transaction) => {
    await transaction`SELECT id FROM public.quests WHERE id = ${questId} FOR UPDATE`;
    signalQuestLocked();
    await finishQuestTransaction;
    await transaction`UPDATE public.mission_evidence SET content = ${replacementContent} WHERE id = ${evidenceId}`;
  });
  await questLocked;

  let evaluationRejected: Error | null = null;
  let waitingOnLock = false;
  const evaluator = sql
    .begin(async (transaction) => {
      const [{ pid }] = await transaction<{ pid: number }[]>`SELECT pg_backend_pid() AS pid`;
      await transaction`SET LOCAL ROLE service_role`;
      const evaluation = (async () => {
        await transaction`
        SELECT public.record_mission_evaluation(
        ${evidenceId}, ${userId}, ${originalContent}, true, 95, 'Pass', '[]'::jsonb,
        '[]'::jsonb, '[]'::jsonb, '[]'::jsonb, 'test-model'
        )`;
      })();
      const deadline = Date.now() + 5000;
      while (Date.now() < deadline) {
        const [activity] = await sql<{ wait_event_type: string | null }[]>`
        SELECT wait_event_type FROM pg_stat_activity WHERE pid = ${pid}`;
        if (activity?.wait_event_type === "Lock") {
          waitingOnLock = true;
          break;
        }
        await new Promise((resolve) => setTimeout(resolve, 20));
      }
      releaseQuestLock();
      await evaluation;
    })
    .catch((error: unknown) => {
      evaluationRejected = error instanceof Error ? error : new Error(String(error));
    });

  await Promise.all([submitter, evaluator]);
  if (!waitingOnLock) throw new Error("Evaluation did not wait for the held mission row lock.");
  if (!evaluationRejected?.message.includes("La evidencia cambió durante la evaluación")) {
    throw new Error(
      `Stale Gemini evaluation was not rejected as expected: ${evaluationRejected?.message ?? "no error"}`,
    );
  }
  const [{ status, content }] = await sql<{ status: string; content: string }[]>`
    SELECT status, content FROM public.mission_evidence WHERE id = ${evidenceId}`;
  if (status !== "pending" || content !== replacementContent) {
    throw new Error(
      "Evidence replacement did not remain pending after stale evaluation rejection.",
    );
  }
  const [{ evaluations, completions, xp }] = await sql<
    { evaluations: number; completions: number; xp: number }[]
  >`
    SELECT
      (SELECT count(*)::int FROM public.mission_evaluations WHERE evidence_id = ${evidenceId}) AS evaluations,
      (SELECT count(*)::int FROM public.quest_completions WHERE quest_id = ${questId}) AS completions,
      (SELECT count(*)::int FROM public.xp_transactions WHERE user_id = ${userId} AND source = 'mision') AS xp`;
  if (evaluations !== 0 || completions !== 0 || xp !== 0) {
    throw new Error("A stale evaluation recorded feedback or granted XP.");
  }
  console.info(
    "PostgreSQL evidence race check passed (replacement retained, no evaluation or XP).",
  );
} finally {
  releaseQuestLock();
  await sql.end();
}
