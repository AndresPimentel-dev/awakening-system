# Project memory

## Product intent & audience

- App built with Vite + React; user works in Spanish (respond in Spanish).
- No product-specific features inferred yet beyond general web app scope.

## Brand personality & voice

- User prefers minimal intervention: asked to "just deploy" without changes; assistant guidance should be direct and step-based.

## Visual design & UX direction

- No design system, colors, typography, or layout details established yet.

## Decisions, constraints & rationale

- Deployment is via Bolt's built-in Publish flow; the assistant cannot publish directly and instead verifies build readiness (`vite build` passes, no pending server functions) and gives Publish/Update instructions.
- User intent is to deploy the existing repo as-is, without code modifications.

## Open questions & assumptions

- No published site URL known yet (deploy has not happened from the assistant's view).
- Assumed pure client-side app for now (no server functions pending); confirm if backend/serverless functions are added later.
- Purpose, audience, and domain of the app remain unknown.