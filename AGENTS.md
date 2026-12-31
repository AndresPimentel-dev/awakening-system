<!--
# AWAKENING SYSTEM technical context

Product: personal-development RPG with missions, XP, attributes, skills,
training, learning sessions, player statistics and a Gemini Game Master.

## Application structure

- Runtime: Bun, TanStack Start, TanStack Router, React 19 and TypeScript.
- Signed-in player routes: src/routes/_authenticated/_player/.
- Shared player interface: src/components/player/.
- Browser data layer: src/lib/queries.ts, using the signed-in Supabase client
	and row-level security.
- Authentication: Lovable Auth integration in src/integrations/auth/.
- Supabase client/auth setup: src/integrations/supabase/.
- Game Master: src/lib/game-master.server.ts and game-master.functions.ts.
	Gemini requests and service-role operations stay on the server.
- Database schema and migration history: drizzle/schema.ts and
	drizzle/migrations/.
- Supabase local project configuration: supabase/config.toml. Its project_id
	identifies the existing Supabase backend, not a GitHub repository.
- Supabase TypeScript contract: src/integrations/supabase/types.ts.

## Progression and mission data

- Database functions own XP, mission completion, streaks, assessments and
	server-validated skill progression.
- Mission evidence and evaluation tables/functions are introduced by
	migration 0001_mission_verification.sql.
- Persisted skill unlocks, attributes, prerequisites, upgrades and AI skill
	proposal acceptance are introduced by 0002_skill_progression.sql.
	evidence evaluation and XP-triggered skill synchronization are introduced
	by 0003_phase2_integrity.sql.
 Self-assessed mastery is separate from demonstrated mastery; only passed,
 skill-linked verified missions advance prerequisites, via migration
 0004_demonstrated_mastery.sql. Existing unlocked skills remain unlocked.
	presentation is derived in src/lib/skill-progression.ts from database
	requirements and unlocked_at.
- AI skill recommendations are validated in src/lib/game-master.server.ts
	and incorporated after explicit acceptance through a Supabase RPC. Proposals
	can be single skills, small parent-first specialization branches, or upgrades;
	PostgreSQL enforces the node cap and persists each accepted branch atomically.
- Existing skill practice records assessments and practice XP through the
	log_skill_assessment database function.

## Gym scheduling and tempo

- Migration 0006 adds routine weekdays and per-exercise eccentric, pause and
	concentric durations to the existing owner-scoped gym tables.
- Recorded session sets persist their tempo string through the existing
	idempotent workout operation; the live tempo clock is independent from rest.

## Environment variables

- SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY: application backend and browser
	client configuration.
- VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY: optional Vite-side
	aliases for those public Supabase values.
- SUPABASE_SERVICE_ROLE_KEY: server-only privileged Supabase client.
- GEMINI_API_KEY: server-only Game Master access; GEMINI_MODEL is optional.
- GAME_MASTER_DAILY_LIMIT: optional daily chat limit, default 80.
- Mission proposals are limited to 3 per endpoint-specific 24-hour window and
	evolution reports to 1; PostgreSQL reserves each request atomically.
- LOVABLE_CRON_SECRET and LOVABLE_CRON_SECRET_PREVIOUS: optional cron request
	authentication secrets.
- LOVABLE_DB_MIGRATION_URL: Drizzle migration connection string.
- Safe variable names and placeholders are listed in .env.example.

## Developer entry points

- bun install
- bun run dev
- bun run lint
- bun run test
- bun run build

Vitest tests live in src/test/ and use src/test/setup.ts. Package scripts are
defined in package.json; bun.lock is the dependency lockfile.
PostgreSQL migration/invariant tests live in drizzle/tests/ and run in the CI
workflow with PostgreSQL 16.
-->
