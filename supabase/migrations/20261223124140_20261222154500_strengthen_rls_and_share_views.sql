/*
# Strengthen RLS ownership checks and add atomic share view counter

1. Ownership checks on child tables:
   - project_activity (INSERT)
   - code_drafts (INSERT, UPDATE)
   - code_snapshots (INSERT)
   - code_shares (INSERT, UPDATE)
   - sync_history (INSERT)
   Each policy now verifies both `auth.uid() = user_id` AND that the referenced
   `project_id` belongs to `auth.uid()`.

2. Atomic share view counter:
   - `public.increment_share_view(p_token_hash text)` atomically increments
     `view_count` for a non-revoked, non-expired share and returns its fields.
*/

-- ============ 1. PROJECT ACTIVITY ============
DROP POLICY IF EXISTS "Users can create own project activity" ON public.project_activity;
CREATE POLICY "Users can create own project activity" ON public.project_activity
  FOR INSERT TO authenticated
  WITH CHECK (
    auth.uid() = user_id
    AND EXISTS (
      SELECT 1 FROM public.projects p
      WHERE p.id = project_id AND p.user_id = auth.uid()
    )
  );

-- ============ 2. CODE DRAFTS ============
DROP POLICY IF EXISTS "Users can create own code drafts" ON public.code_drafts;
CREATE POLICY "Users can create own code drafts" ON public.code_drafts
  FOR INSERT TO authenticated
  WITH CHECK (
    auth.uid() = user_id
    AND EXISTS (
      SELECT 1 FROM public.projects p
      WHERE p.id = project_id AND p.user_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "Users can update own code drafts" ON public.code_drafts;
CREATE POLICY "Users can update own code drafts" ON public.code_drafts
  FOR UPDATE TO authenticated
  USING (
    auth.uid() = user_id
    AND EXISTS (
      SELECT 1 FROM public.projects p
      WHERE p.id = project_id AND p.user_id = auth.uid()
    )
  )
  WITH CHECK (
    auth.uid() = user_id
    AND EXISTS (
      SELECT 1 FROM public.projects p
      WHERE p.id = project_id AND p.user_id = auth.uid()
    )
  );

-- ============ 3. CODE SNAPSHOTS ============
DROP POLICY IF EXISTS "Users can create own code snapshots" ON public.code_snapshots;
CREATE POLICY "Users can create own code snapshots" ON public.code_snapshots
  FOR INSERT TO authenticated
  WITH CHECK (
    auth.uid() = user_id
    AND EXISTS (
      SELECT 1 FROM public.projects p
      WHERE p.id = project_id AND p.user_id = auth.uid()
    )
  );

-- ============ 4. CODE SHARES ============
DROP POLICY IF EXISTS "Users can create own code shares" ON public.code_shares;
CREATE POLICY "Users can create own code shares" ON public.code_shares
  FOR INSERT TO authenticated
  WITH CHECK (
    auth.uid() = user_id
    AND EXISTS (
      SELECT 1 FROM public.projects p
      WHERE p.id = project_id AND p.user_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "Users can update own code shares" ON public.code_shares;
CREATE POLICY "Users can update own code shares" ON public.code_shares
  FOR UPDATE TO authenticated
  USING (
    auth.uid() = user_id
    AND EXISTS (
      SELECT 1 FROM public.projects p
      WHERE p.id = project_id AND p.user_id = auth.uid()
    )
  )
  WITH CHECK (
    auth.uid() = user_id
    AND EXISTS (
      SELECT 1 FROM public.projects p
      WHERE p.id = project_id AND p.user_id = auth.uid()
    )
  );

-- ============ 5. SYNC HISTORY ============
DROP POLICY IF EXISTS "Users can create own sync history" ON public.sync_history;
CREATE POLICY "Users can create own sync history" ON public.sync_history
  FOR INSERT TO authenticated
  WITH CHECK (
    auth.uid() = user_id
    AND (
      project_id IS NULL
      OR EXISTS (
        SELECT 1 FROM public.projects p
        WHERE p.id = project_id AND p.user_id = auth.uid()
      )
    )
  );

-- ============ 6. ATOMIC SHARE VIEW COUNTER ============
CREATE OR REPLACE FUNCTION public.increment_share_view(p_token_hash text)
RETURNS TABLE (
  path text,
  snippet text,
  language text,
  created_at timestamptz,
  expires_at timestamptz,
  view_count integer
)
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  UPDATE public.code_shares
  SET view_count = public.code_shares.view_count + 1
  WHERE token_hash = p_token_hash
    AND is_revoked = false
    AND (expires_at IS NULL OR expires_at > now())
  RETURNING
    public.code_shares.path,
    public.code_shares.snippet,
    public.code_shares.language,
    public.code_shares.created_at,
    public.code_shares.expires_at,
    public.code_shares.view_count;
$$;

REVOKE ALL ON FUNCTION public.increment_share_view(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.increment_share_view(text) TO service_role;
