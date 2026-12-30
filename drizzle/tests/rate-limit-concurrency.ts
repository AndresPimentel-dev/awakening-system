import postgres from "postgres";

const connectionString = process.env["DATABASE_URL"];
if (!connectionString)
  throw new Error("DATABASE_URL is required for the PostgreSQL concurrency test.");

const sql = postgres(connectionString, { max: 10 });
const userId = "10000000-0000-4000-8000-000000000005";

try {
  await sql`INSERT INTO public.profiles (user_id, display_name)
    VALUES (${userId}, 'Concurrent rate test') ON CONFLICT (user_id) DO NOTHING`;
  await sql`DELETE FROM public.game_master_rate_limits WHERE user_id = ${userId}`;

  const results = await Promise.all(
    Array.from({ length: 8 }, () =>
      sql.begin(async (transaction) => {
        await transaction`SET LOCAL ROLE authenticated`;
        await transaction`SELECT set_config('request.jwt.claim.sub', ${userId}, true)`;
        const [row] =
          await transaction`SELECT public.consume_game_master_rate_limit('mission_proposals') AS result`;
        return (row["result"] as { allowed: boolean }).allowed;
      }),
    ),
  );
  const allowed = results.filter(Boolean).length;
  if (allowed !== 3) {
    throw new Error(`Expected exactly 3 concurrent requests to pass; observed ${allowed}.`);
  }
  console.info("PostgreSQL rate-limit concurrency check passed (3 allowed, 5 denied).");
} finally {
  await sql.end();
}
