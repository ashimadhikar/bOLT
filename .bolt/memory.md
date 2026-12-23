# Project memory

## Product intent & audience

- ORBIT: a workspace app for GitHub projects — manage repos, pull requests, shared code links, drafts, and commit/PR activity in one place.
- Stack (keep, never rewrite/convert): Next.js 16, React 19, Tailwind 4, Supabase.
- Single developer/user workflow; data must be real per signed-in user, with sample data only in an explicitly labelled "Preview with sample data" mode.
- See `.bolt/prompt` for the authoritative step plan, rules, and global instructions.

## Brand personality & voice

- Honesty-first product: never fake success, never invent numbers (no mock "accounts"/"credits"), say plainly when something can't work.
- Step-by-step collaboration: implement one step, stop, explain what changed and how to test, then wait for the user.

## Visual design & UX direction

- Keep the current look and UI as-is; do not redesign.
- Required UX patterns going forward: loading, empty, and error states on every page; confirmation dialogs for destructive actions (e.g., merging a PR); clear labelling of sample-data preview mode.
- Never show success feedback unless the server confirmed it.

## Decisions, constraints & rationale

- Schema changes only via new Supabase migration files; both original migrations applied in order (tables: profiles, projects, activity, drafts, snapshots, shares, sync history; RLS enabled throughout).
- GitHub OAuth sign-in works end-to-end: button → Supabase OAuth → `/auth/callback` → server encrypts token (AES-256-GCM) → stored in `github_accounts`. Dead `start-auth` API call was removed in favor of this existing flow.
- `.env.example` created with five values; the three non-public, secrets-related values must remain server-only (never in browser code).
- Keep as-is (deemed already good): RLS + migrations, token encryption, hashed share tokens, Zod validation, `/api/gh` actions, existing tests, current UI.
- Known remaining issues from the original audit: local sample-data adapter (`alex-rivera`) still used by Overview, Pull Requests, Shared Links pages and app header; `code_snapshots` read but never written; in-memory rate limiter/cache won't work on serverless; fake Lovable/Gmail credits on Overview still present.
- Verification loop: run `npx tsc --noEmit` and `npm test` after every step. Must read `README.md`, `SUPABASE_LATER.md`, `AGENTS.md` before editing.
- Progress: STEP 1 (connect Supabase, sign-in, .env.example) is complete and verified (type-check + 13 tests pass). Steps 2–5 pending: real data everywhere; honest accounts panel; serverless-safe rate limiting + cross-user security tests; global search, GitHub webhooks (with signature verification), weekly commits/PR dashboard.
- Never put service role keys or GitHub tokens in browser code; no mock data or fake buttons anywhere.

## Open questions & assumptions

- Assumed the user has completed GitHub OAuth App + Supabase provider setup (callback URL `https://<ref>.supabase.co/auth/v1/callback`, redirect `<app>/auth/callback`); not yet confirmed.
- Server-only secrets assumed provisioned at deploy time; only public Supabase values exist locally.
- Rate limiter target design (DB-backed) not yet chosen — which store/table is TBD in Step 4.
- Webhook secret handling and webhook event scope for Step 5 not yet defined.