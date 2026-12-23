import type { Activity, CodeShareItem, GithubBranch, GithubCommit, GithubFileEntry, GithubPull, GithubRepo, Project, SyncEntry } from '@/lib/types'
import { supabase } from '@/lib/supabase'

export class ApiError extends Error {
  status: number
  constructor(message: string, status = 500) {
    super(message)
    this.status = status
  }
}

async function call<T>(action: string, body?: Record<string, unknown>): Promise<T> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' }
  if (supabase) {
    const { data } = await supabase.auth.getSession()
    const token = data.session?.access_token
    if (token) {
      headers.Authorization = `Bearer ${token}`
    }
  }
  const res = await fetch(`/api/gh/${action}`, {
    method: 'POST',
    headers,
    body: JSON.stringify(body ?? {}),
  })
  let json: unknown = null
  try {
    json = await res.json()
  } catch {
    // Non-JSON response (proxy error page etc.)
  }
  if (!res.ok) {
    const message = json && typeof json === 'object' && 'error' in json ? String((json as { error: unknown }).error) : `Request failed (${res.status})`
    throw new ApiError(message, res.status)
  }
  return json as T
}

export const api = {
  status: () => call<{ connected: boolean; login: string | null; status: string }>('status'),
  disconnect: () => call<{ ok: true }>('disconnect'),
  repos: () => call<{ repos: GithubRepo[] }>('repos'),
  branches: (projectId: string) => call<{ branches: GithubBranch[] }>('branches', { projectId }),
  commits: (projectId: string, branch?: string) => call<{ commits: GithubCommit[] }>('commits', { projectId, branch }),
  pulls: (projectId: string, state?: 'open' | 'closed' | 'all') => call<{ pulls: GithubPull[] }>('pulls', { projectId, state }),
  syncActivity: (projectId?: string) => call<{ inserted: number }>('sync-activity', projectId ? { projectId } : {}),
  saveDraft: (input: { projectId: string; path: string; content: string; baseContent?: string; originalSha?: string | null }) =>
    call<{ ok: true }>('save-draft', input),
  shares: (projectId?: string) => call<{ shares: CodeShareItem[] }>('shares', projectId ? { projectId } : {}),
  revokeShare: (shareId: string) => call<{ ok: true }>('revoke-share', { shareId }),
  tree: (projectId: string, branch?: string, recursive?: boolean) =>
    call<{ entries: GithubFileEntry[]; truncated?: boolean }>('tree', { projectId, branch, recursive }),
  file: (projectId: string, path: string, branch?: string) =>
    call<{ content: string; sha: string; encoding: string }>('file', { projectId, path, branch }),
  createBranch: (projectId: string, name: string, fromBranch?: string) =>
    call<{ branch: GithubBranch }>('create-branch', { projectId, name, fromBranch }),
  commit: (input: { projectId: string; path: string; content: string; branch: string; originalSha?: string | null; message?: string }) =>
    call<{ commitSha: string; htmlUrl: string }>('commit', input),
  pullRequest: (input: { projectId: string; head: string; base: string; title: string; body?: string }) =>
    call<{ number: number; htmlUrl: string }>('pull-request', input),
  refreshProject: (projectId: string) => call<{ project: Project; activity: Activity[] }>('refresh-project', { projectId }),
  syncAll: () => call<{ synced: number; errors: number }>('sync-all'),
  history: () => call<{ entries: SyncEntry[] }>('history'),
  createShare: (input: { projectId: string; path: string; content: string; language?: string; expiresInHours?: number | null }) =>
    call<{ token: string }>('create-share', input),
  mergePullRequest: (input: { projectId: string; number: number }) =>
    call<{ merged: boolean; sha: string }>('merge-pull-request', input),
  rateLimit: () => call<{ remaining: number; limit: number; resetAt: string | null }>('rate-limit'),
  saveSnapshot: async (input: { projectId: string; label: string; files: Record<string, string> }) => {
    if (supabase) {
      const { data } = await supabase.auth.getSession()
      const token = data.session?.access_token
      if (token) {
        const res = await fetch('/api/gh/snapshots', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
          body: JSON.stringify(input),
        })
        const json = await res.json().catch(() => ({}))
        if (!res.ok) throw new ApiError(String((json as { error?: string }).error ?? `Request failed (${res.status})`), res.status)
        return json as { id: string; label: string; at: string; fileCount: number }
      }
    }
    throw new ApiError('Not signed in', 401)
  },
}
