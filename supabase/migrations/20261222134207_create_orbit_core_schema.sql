/*
# ORBIT core schema: profiles, projects, activity, code, sharing, sync

1. Plain-English summary
   ORBIT is a multi-user workspace where each user connects GitHub repositories
   and manages them as "projects". This migration creates all core tables with
   strict per-user ownership so no user can ever read or write another user's
   rows.

2. New Tables
   - `profiles`            — one row per signed-in user (display name, handle,
                             ui/accent preferences, sync settings). Mirrors auth.users.
   - `github_accounts`     — one row per user's GitHub OAuth grant. Stores the
                             GitHub token server-side. Never readable by the browser.
   - `projects`            — a GitHub repo linked into the workspace (display name,
                             description, repo full name, default branch, favorite,
                             archived, status, source, last sync time).
   - `project_activity`    — work-log entries: kind (commit/pull request/branch/import/
                             note/save/archive/sync), text, links, demo flag.
   - `code_drafts`         — per-project unsaved file edits, one row per (project, path).
   - `code_snapshots`      — local save points: label + full file map.
   - `code_shares`         — read-only share links. Stores a SHA-256 HASH of the token
                             (never the raw token), file path + optional snippet,
                             optional expiry, revocation flag, view counter.
   - `sync_history`        — one row per synchronization attempt with status, counts,
                             and error text.
   - `user_preferences`    — reserved key/value store for future per-user settings.

3. Security
   - RLS ENABLED on every table.
   - All policies scoped `TO authenticated` (the app requires sign-in) with
     ownership checks via auth.uid().
   - Child tables (activity, drafts, snapshots, shares, sync_history) are scoped
     through user_id with a DEFAULT auth.uid() owner column, so client inserts
     that omit user_id still pass the ownership WITH CHECK.
   - `github_accounts` has NO client policies at all: the browser can never read
     or write it; only server-side code (service_role) touches it.
   - Grants: authenticated gets minimal CRUD on user-facing tables; service_role
     gets grants for server-side sync/sharing code. github_accounts is granted
     to service_role ONLY.
   - profiles is auto-created for each new auth user by trigger
     `on_auth_user_created` (security definer, pinned search_path).

4. Important notes
   - No destructive operations; safe to re-run (IF NOT EXISTS / DROP POLICY IF EXISTS).
   - Foreign keys cascade from auth.users and projects so deleting a user or
     project removes dependent rows cleanly.
*/

-- ============ 1. PROFILES ============
CREATE TABLE IF NOT EXISTS public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  display_name text NOT NULL DEFAULT '',
  handle text NOT NULL DEFAULT '',
  accent text NOT NULL DEFAULT 'teal' CHECK (accent IN ('teal','blue')),
  background_motion boolean NOT NULL DEFAULT true,
  interface_motion boolean NOT NULL DEFAULT true,
  reduced_motion boolean NOT NULL DEFAULT false,
  intensity numeric NOT NULL DEFAULT 0.85,
  auto_sync boolean NOT NULL DEFAULT true,
  sync_interval text NOT NULL DEFAULT '1h' CHECK (sync_interval IN ('15m','1h','6h')),
  view text NOT NULL DEFAULT 'grid' CHECK (view IN ('grid','list')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

GRANT SELECT ON public.profiles TO authenticated;
GRANT UPDATE (display_name, handle, accent, background_motion, interface_motion, reduced_motion, intensity, auto_sync, sync_interval, view, updated_at) ON public.profiles TO authenticated;

DROP POLICY IF EXISTS "Users can view own profile" ON public.profiles;
CREATE POLICY "Users can view own profile" ON public.profiles FOR SELECT TO authenticated USING (auth.uid() = id);

DROP POLICY IF EXISTS "Users can update own profile" ON public.profiles;
CREATE POLICY "Users can update own profile" ON public.profiles FOR UPDATE TO authenticated USING (auth.uid() = id) WITH CHECK (auth.uid() = id);

-- ============ 2. GITHUB ACCOUNTS (server-only, no client policies) ============
CREATE TABLE IF NOT EXISTS public.github_accounts (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  github_login text,
  github_id bigint,
  scopes text,
  token_encrypted text NOT NULL,
  token_fingerprint text,
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active','expired','revoked','error')),
  last_checked_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.github_accounts ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.github_accounts TO service_role;

-- ============ 3. PROJECTS ============
CREATE TABLE IF NOT EXISTS public.projects (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  github_repo_full_name text,
  github_repo_id bigint,
  github_url text,
  name text NOT NULL,
  description text NOT NULL DEFAULT '',
  default_branch text NOT NULL DEFAULT 'main',
  source text NOT NULL DEFAULT 'registered' CHECK (source IN ('imported','registered','sample')),
  status text NOT NULL DEFAULT 'Active' CHECK (status IN ('Active','Paused')),
  favorite boolean NOT NULL DEFAULT false,
  archived boolean NOT NULL DEFAULT false,
  is_demo boolean NOT NULL DEFAULT false,
  language text,
  last_synced_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_projects_user ON public.projects(user_id);
CREATE UNIQUE INDEX IF NOT EXISTS idx_projects_user_repo_unique ON public.projects(user_id, lower(github_repo_full_name)) WHERE github_repo_full_name IS NOT NULL;

ALTER TABLE public.projects ENABLE ROW LEVEL SECURITY;

GRANT SELECT ON public.projects TO authenticated;
GRANT INSERT ON public.projects TO authenticated;
GRANT UPDATE (name, description, status, favorite, archived, default_branch, language, last_synced_at, updated_at, github_repo_full_name, github_url) ON public.projects TO authenticated;
GRANT DELETE ON public.projects TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.projects TO service_role;

DROP POLICY IF EXISTS "Users can view own projects" ON public.projects;
CREATE POLICY "Users can view own projects" ON public.projects FOR SELECT TO authenticated USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can create own projects" ON public.projects;
CREATE POLICY "Users can create own projects" ON public.projects FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can update own projects" ON public.projects;
CREATE POLICY "Users can update own projects" ON public.projects FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can delete own projects" ON public.projects;
CREATE POLICY "Users can delete own projects" ON public.projects FOR DELETE TO authenticated USING (auth.uid() = user_id);

-- ============ 4. PROJECT ACTIVITY ============
CREATE TABLE IF NOT EXISTS public.project_activity (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  kind text NOT NULL CHECK (kind IN ('commit','pull_request','branch','import','save','note','archive','sync','fix','release','merge','create')),
  text text NOT NULL,
  url text,
  is_demo boolean NOT NULL DEFAULT false,
  github_event_id text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_activity_project ON public.project_activity(project_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_activity_user ON public.project_activity(user_id, created_at DESC);
CREATE UNIQUE INDEX IF NOT EXISTS idx_activity_dedupe ON public.project_activity(user_id, github_event_id) WHERE github_event_id IS NOT NULL;

ALTER TABLE public.project_activity ENABLE ROW LEVEL SECURITY;

GRANT SELECT ON public.project_activity TO authenticated;
GRANT INSERT (project_id, kind, text, url, is_demo, user_id) ON public.project_activity TO authenticated;
GRANT DELETE ON public.project_activity TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.project_activity TO service_role;

DROP POLICY IF EXISTS "Users can view own project activity" ON public.project_activity;
CREATE POLICY "Users can view own project activity" ON public.project_activity FOR SELECT TO authenticated USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can create own project activity" ON public.project_activity;
CREATE POLICY "Users can create own project activity" ON public.project_activity FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can delete own project activity" ON public.project_activity;
CREATE POLICY "Users can delete own project activity" ON public.project_activity FOR DELETE TO authenticated USING (auth.uid() = user_id);

-- ============ 5. CODE DRAFTS ============
CREATE TABLE IF NOT EXISTS public.code_drafts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  path text NOT NULL,
  content text NOT NULL DEFAULT '',
  original_sha text,
  base_content text NOT NULL DEFAULT '',
  updated_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (project_id, path)
);

CREATE INDEX IF NOT EXISTS idx_drafts_project ON public.code_drafts(project_id);

ALTER TABLE public.code_drafts ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.code_drafts TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.code_drafts TO service_role;

DROP POLICY IF EXISTS "Users can view own code drafts" ON public.code_drafts;
CREATE POLICY "Users can view own code drafts" ON public.code_drafts FOR SELECT TO authenticated USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can create own code drafts" ON public.code_drafts;
CREATE POLICY "Users can create own code drafts" ON public.code_drafts FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can update own code drafts" ON public.code_drafts;
CREATE POLICY "Users can update own code drafts" ON public.code_drafts FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can delete own code drafts" ON public.code_drafts;
CREATE POLICY "Users can delete own code drafts" ON public.code_drafts FOR DELETE TO authenticated USING (auth.uid() = user_id);

-- ============ 6. CODE SNAPSHOTS ============
CREATE TABLE IF NOT EXISTS public.code_snapshots (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  label text NOT NULL DEFAULT '',
  files jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_snapshots_project ON public.code_snapshots(project_id, created_at DESC);

ALTER TABLE public.code_snapshots ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, DELETE ON public.code_snapshots TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.code_snapshots TO service_role;

DROP POLICY IF EXISTS "Users can view own code snapshots" ON public.code_snapshots;
CREATE POLICY "Users can view own code snapshots" ON public.code_snapshots FOR SELECT TO authenticated USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can create own code snapshots" ON public.code_snapshots;
CREATE POLICY "Users can create own code snapshots" ON public.code_snapshots FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can delete own code snapshots" ON public.code_snapshots;
CREATE POLICY "Users can delete own code snapshots" ON public.code_snapshots FOR DELETE TO authenticated USING (auth.uid() = user_id);

-- ============ 7. CODE SHARES ============
CREATE TABLE IF NOT EXISTS public.code_shares (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  token_hash text NOT NULL UNIQUE,
  path text NOT NULL,
  snippet text,
  full_content text,
  language text,
  expires_at timestamptz,
  is_revoked boolean NOT NULL DEFAULT false,
  view_count integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_shares_project ON public.code_shares(project_id);
CREATE INDEX IF NOT EXISTS idx_shares_user ON public.code_shares(user_id);

ALTER TABLE public.code_shares ENABLE ROW LEVEL SECURITY;

GRANT SELECT ON public.code_shares TO authenticated;
GRANT INSERT ON public.code_shares TO authenticated;
GRANT UPDATE (is_revoked, expires_at) ON public.code_shares TO authenticated;
GRANT DELETE ON public.code_shares TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.code_shares TO service_role;

DROP POLICY IF EXISTS "Users can view own code shares" ON public.code_shares;
CREATE POLICY "Users can view own code shares" ON public.code_shares FOR SELECT TO authenticated USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can create own code shares" ON public.code_shares;
CREATE POLICY "Users can create own code shares" ON public.code_shares FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can update own code shares" ON public.code_shares;
CREATE POLICY "Users can update own code shares" ON public.code_shares FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can delete own code shares" ON public.code_shares;
CREATE POLICY "Users can delete own code shares" ON public.code_shares FOR DELETE TO authenticated USING (auth.uid() = user_id);

-- ============ 8. SYNC HISTORY ============
CREATE TABLE IF NOT EXISTS public.sync_history (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid REFERENCES public.projects(id) ON DELETE CASCADE,
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  status text NOT NULL CHECK (status IN ('success','partial','error')),
  message text NOT NULL DEFAULT '',
  error text,
  commits_synced integer NOT NULL DEFAULT 0,
  started_at timestamptz NOT NULL DEFAULT now(),
  finished_at timestamptz
);

CREATE INDEX IF NOT EXISTS idx_sync_history_user ON public.sync_history(user_id, started_at DESC);

ALTER TABLE public.sync_history ENABLE ROW LEVEL SECURITY;

GRANT SELECT ON public.sync_history TO authenticated;
GRANT INSERT ON public.sync_history TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.sync_history TO service_role;

DROP POLICY IF EXISTS "Users can view own sync history" ON public.sync_history;
CREATE POLICY "Users can view own sync history" ON public.sync_history FOR SELECT TO authenticated USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can create own sync history" ON public.sync_history;
CREATE POLICY "Users can create own sync history" ON public.sync_history FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);

-- ============ 9. USER PREFERENCES (reserved) ============
CREATE TABLE IF NOT EXISTS public.user_preferences (
  user_id uuid PRIMARY KEY DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  data jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.user_preferences ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.user_preferences TO authenticated;

DROP POLICY IF EXISTS "Users can select own preferences" ON public.user_preferences;
CREATE POLICY "Users can select own preferences" ON public.user_preferences FOR SELECT TO authenticated USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can insert own preferences" ON public.user_preferences;
CREATE POLICY "Users can insert own preferences" ON public.user_preferences FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can update own preferences" ON public.user_preferences;
CREATE POLICY "Users can update own preferences" ON public.user_preferences FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can delete own preferences" ON public.user_preferences;
CREATE POLICY "Users can delete own preferences" ON public.user_preferences FOR DELETE TO authenticated USING (auth.uid() = user_id);

-- ============ 10. PROFILE AUTO-CREATE TRIGGER ============
CREATE OR REPLACE FUNCTION public.handle_new_user() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  INSERT INTO public.profiles (id, display_name, handle)
  VALUES (NEW.id, COALESCE(NEW.raw_user_meta_data->>'full_name', COALESCE(NEW.raw_user_meta_data->>'name', '')), COALESCE(NEW.raw_user_meta_data->>'user_name', ''))
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created AFTER INSERT ON auth.users
FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();
