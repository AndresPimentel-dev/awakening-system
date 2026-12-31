# AWAKENING SYSTEM

AWAKENING SYSTEM is a personal-development RPG. Track missions, attributes, experience and skills in a signed-in player workspace.

## Requirements

- Bun, using the checked-in `bun.lock`
- A Supabase project configured for the current Lovable Auth integration
- A Gemini API key for Game Master chat and generated content

## Local development

```sh
bun install
cp .env.example .env
bun run dev
```

Set the required values in `.env` before opening the application:

| Variable                                              | Required for                                | Source / notes                                                                          |
| ----------------------------------------------------- | ------------------------------------------- | --------------------------------------------------------------------------------------- |
| `SUPABASE_URL`                                        | App server and browser fallback             | Supabase project URL.                                                                   |
| `SUPABASE_PUBLISHABLE_KEY`                            | App server and browser fallback             | Supabase publishable key; safe to expose to browsers.                                   |
| `SUPABASE_SERVICE_ROLE_KEY`                           | Privileged server operations                | Server-only Supabase service-role/secret key. Never use a `VITE_` prefix.               |
| `LOVABLE_AUTH_TENANT_ID`                              | Lovable Auth sign-in                        | Server-only tenant identifier from the provisioned Lovable Auth setup.                  |
| `LOVABLE_AUTH_CLIENT_ID`                              | Lovable Auth sign-in                        | Server-only OAuth client identifier.                                                    |
| `LOVABLE_AUTH_CLIENT_SECRET`                          | Lovable Auth sign-in                        | Server-only OAuth client secret.                                                        |
| `LOVABLE_AUTH_SECRET`                                 | Lovable Auth sessions                       | Server-only secret used to sign and encrypt auth sessions.                              |
| `GEMINI_API_KEY`                                      | Game Master and AI mission evaluation       | Google AI Studio / Gemini API key; server-only.                                         |
| `VITE_SUPABASE_URL`                                   | Optional browser override                   | Use the same backend as `SUPABASE_URL`.                                                 |
| `VITE_SUPABASE_PUBLISHABLE_KEY`                       | Optional browser override                   | Use the matching publishable key.                                                       |
| `GEMINI_MODEL`                                        | Optional                                    | Defaults to `gemini-2.5-flash`; the server can discover an available model after a 404. |
| `GAME_MASTER_DAILY_LIMIT`                             | Optional                                    | Daily chat limit; defaults to `80`.                                                     |
| `LOVABLE_CRON_SECRET`, `LOVABLE_CRON_SECRET_PREVIOUS` | Optional, if cron authentication is enabled | Current and rotation/overlap secrets; server-only.                                      |
| `LOVABLE_DB_MIGRATION_URL`                            | Optional, only for Drizzle tooling          | Dedicated database connection used by `drizzle.config.ts`; treat it as a secret.        |
| `DATABASE_URL`                                        | Optional, PostgreSQL integration tests      | Point only to a disposable local PostgreSQL 16 test database, never production.         |

The Supabase URL and publishable key are the only Supabase values intended for browser use. The browser client also accepts their `VITE_` aliases. Lovable Auth settings, service-role keys, Gemini keys, cron secrets and migration URLs are server-only. Do not commit `.env` or paste secret values into logs or issue reports.

## Project checks

```sh
bun run lint
bun run typecheck
bun run test
bun run build
```

## Database

PostgreSQL schema and migrations are in `drizzle/`, numbered `0000` through `0006`. For a new environment, provision the Supabase project and configure its Auth provider, allowed local/deployed redirect URLs, and application secrets first. Review and apply the SQL migrations in numeric order to that project's database before deploying application code. Migration `0004_demonstrated_mastery.sql` separates self-assessment from demonstrated mastery; only eligible verified, skill-linked completions advance prerequisites. Migration `0005_gym_training.sql` adds routines, measurements, recoverable training sessions, and idempotent workout operations. Migration `0006_gym_schedule_tempo.sql` adds weekday scheduling and per-exercise eccentric, pause, and concentric timings to existing routines.

Do not point test commands at a production database. The CI workflow creates an ephemeral PostgreSQL 16 service, bootstraps test roles, applies every numbered migration, and runs SQL integrity and concurrency checks. `drizzle/tests/phase2_invariants.sql`, `drizzle/tests/gym_invariants.sql`, `drizzle/tests/rate-limit-concurrency.ts` and `drizzle/tests/evidence-race.ts` require a disposable database supplied as `DATABASE_URL`. `LOVABLE_DB_MIGRATION_URL` is separate and is not needed to run the test suite. Prefer reviewed SQL migration files over schema-push commands against a deployed database.

## Manual checks with real services

The automated checks do not prove that credentials, Auth callbacks, network access, Gemini quotas, or a particular Supabase project are configured correctly. With a non-production test project and real credentials:

1. **Authentication:** start the app at `http://localhost:3000`; sign up/sign in through the configured Auth provider, verify its email/redirect callback returns to the local app, reload, and confirm the session persists. Sign out and confirm protected player routes require authentication.
2. **Mission persistence:** create a player mission, refresh, and confirm it remains. Complete a self-reported mission once; confirm a second completion for the same period is rejected and only one completion/reward is recorded.
3. **Gemini evaluation:** create or accept an AI-evaluated mission with explicit success criteria; submit evidence, confirm the UI shows the actual evaluation and its criteria, then retry with inadequate evidence. Confirm failed evaluation grants no XP; a passing evaluation records one result and completes the mission once.
4. **Rewards and progression:** after a pass, compare the completion, XP ledger, player total and displayed progress after a full refresh. Verify a failed or duplicate evaluation leaves rewards unchanged.
5. **Skill unlocks:** record a high self-assessment and confirm it does not satisfy a prerequisite. Complete enough passed, verified missions linked to the parent skill, refresh, and confirm demonstrated mastery and the child unlock update only when its saved XP/level/attribute/prerequisite requirements are met. Confirm rejected and self-reported missions do not count.
6. **Supabase persistence and access:** verify changes survive a new session and that one test player cannot read or modify another player's records. Inspect server logs for external-service errors without exposing API keys or service-role credentials.
7. **Gym persistence and recovery:** create a routine, assign weekdays, configure different eccentric/pause/concentric timings, and add exercises. Start a session, use both the tempo and rest timers, record sets, then reload and verify routine settings and recorded set tempo persist from Supabase. Reload and sign in from a second device to confirm the active session is restored. Finish once, verify the workout and XP persist exactly once, then retry a request and confirm no duplicate set or reward appears.
8. **Offline gym synchronization:** with a test account, disconnect after loading a workout, record a set and change the timer, then reconnect. Confirm the set syncs idempotently; if another device changed the session revision, confirm the app reports the conflict and requires an explicit resolution rather than silently overwriting state.

If a real service is unavailable, mark its manual checks blocked rather than treating mocks or local PostgreSQL tests as evidence that the remote integration works.

## Main technologies

- TanStack Start, TanStack Router, React and TypeScript
- Supabase PostgreSQL, RLS and RPC functions
- Lovable Auth integration
- Google Gemini for the Game Master
- Tailwind CSS and React Flow for the skill tree

Architecture notes and environment details for future maintainers are in [AGENTS.md](AGENTS.md).
