# Connecting Supabase Later

ORBIT currently runs in **local mode** using `localAdapter` in `lib/data-adapter.ts` so every page works offline with zero API keys.

When you are ready to connect Supabase and GitHub OAuth:

## 1. Environment Variables
Create `.env.local` from `.env.example` and fill in:
- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`
- `SUPABASE_SERVICE_ROLE_KEY` (server-only)
- `GITHUB_TOKEN_SECRET` (32-byte base64 key)
- `NEXT_PUBLIC_SITE_URL`

## 2. Database Migrations
Run the SQL files in `supabase/migrations/` in order in the Supabase SQL Editor:
1. `supabase/migrations/20261222134207_create_orbit_core_schema.sql`
2. `supabase/migrations/20261222154500_strengthen_rls_and_share_views.sql`

## 3. GitHub OAuth Provider
1. Create a GitHub OAuth App with callback URL `https://<your-project-ref>.supabase.co/auth/v1/callback`.
2. Enable GitHub in **Supabase → Authentication → Providers** and paste the Client ID & Secret.
3. Add `http://localhost:3000/auth/callback` (and your production callback URL) to **Redirect URLs**.

## 4. Enable `supabaseAdapter`
Implement the methods on `supabaseAdapter` in `lib/data-adapter.ts` (or route them through `/api/gh/*` and `supabase.from(...)`), and switch `getDataAdapter('supabase')` when `authStatus === 'signedIn'`.
