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

Set the required values in `.env` before opening the application. The Supabase URL and publishable key can be provided as server variables; their `VITE_` equivalents are also supported by the browser client. Keep service-role keys, Gemini keys, cron secrets and migration URLs server-side.

## Project checks

```sh
bun run lint
bun run test
bun run build
```

## Database

PostgreSQL schema and migrations are in `drizzle/`. The current app uses Supabase RLS and database functions for player data, mission completion, experience and skill progression. Migration `0003_phase2_integrity.sql` enforces self-reported player-created missions, persistent Gemini generation quotas, evidence version checks and automatic skill-unlock synchronization on XP changes. The Game Master can propose validated single skills, small parent-first specialization branches and upgrades; the player must accept them before PostgreSQL persists them. Apply migrations to the intended Supabase database before deploying application code that depends on them.

The `main` branch and pull requests run lint, Vitest, build, all SQL migrations against PostgreSQL 16, SQL security/progression invariants and a concurrent quota check through GitHub Actions.

## Main technologies

- TanStack Start, TanStack Router, React and TypeScript
- Supabase PostgreSQL, RLS and RPC functions
- Lovable Auth integration
- Google Gemini for the Game Master
- Tailwind CSS and React Flow for the skill tree

Architecture notes and environment details for future maintainers are in [AGENTS.md](AGENTS.md).
