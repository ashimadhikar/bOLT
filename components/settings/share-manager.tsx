'use client'

import { useCallback, useEffect, useState } from 'react'
import { Ban, Eye, Link2, Loader2, RefreshCw } from 'lucide-react'
import { toast } from 'sonner'
import { api } from '@/lib/api'
import { relativeTime } from '@/lib/format'
import { useStore } from '@/lib/store'
import type { CodeShareItem } from '@/lib/types'

export function ShareManager() {
  const { authStatus, projects } = useStore()
  const [shares, setShares] = useState<CodeShareItem[]>([])
  const [loading, setLoading] = useState(false)
  const [revokingId, setRevokingId] = useState<string | null>(null)

  const projectNames = new Map(projects.map((p) => [p.id, p.name]))

  const loadShares = useCallback(async () => {
    if (authStatus !== 'signedIn') return
    setLoading(true)
    try {
      const { shares: list } = await api.shares()
      setShares(list)
    } catch {
      // Non-fatal if user has no shares or offline
    } finally {
      setLoading(false)
    }
  }, [authStatus])

  useEffect(() => {
    void loadShares()
  }, [loadShares])

  const revoke = async (id: string) => {
    setRevokingId(id)
    try {
      await api.revokeShare(id)
      setShares((s) => s.map((item) => (item.id === id ? { ...item, isRevoked: true } : item)))
      toast.success('Share link revoked')
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Could not revoke share link')
    } finally {
      setRevokingId(null)
    }
  }

  if (authStatus === 'demo') {
    return (
      <p className="text-xs leading-relaxed text-muted-foreground">
        Share links are available when signed in with Supabase and GitHub.
      </p>
    )
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-between">
        <span className="text-xs text-muted-foreground">
          {shares.length} share link{shares.length === 1 ? '' : 's'}
        </span>
        <button
          type="button"
          onClick={() => void loadShares()}
          disabled={loading}
          className="btn-ghost inline-flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-xs"
        >
          <RefreshCw className={`size-3.5 ${loading ? 'animate-spin' : ''}`} />
          Refresh
        </button>
      </div>

      {loading && shares.length === 0 ? (
        <div className="flex items-center gap-2 py-4 text-xs text-muted-foreground">
          <Loader2 className="size-3.5 animate-spin" /> Loading share links…
        </div>
      ) : shares.length === 0 ? (
        <div className="flex items-center gap-2 rounded-xl border border-white/6 bg-white/[0.02] px-3.5 py-4 text-xs text-muted-foreground">
          <Link2 className="size-4 shrink-0" />
          <span>No share links created yet. Use Share in the code editor to create one.</span>
        </div>
      ) : (
        <ul className="flex flex-col gap-2">
          {shares.map((s) => {
            const expired = Boolean(s.expiresAt && new Date(s.expiresAt).getTime() < Date.now())
            const inactive = s.isRevoked || expired
            return (
              <li
                key={s.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/7 bg-white/[0.025] px-3.5 py-2.5"
              >
                <div className="flex min-w-0 flex-col gap-0.5">
                  <div className="flex items-center gap-2">
                    <span className="truncate font-mono text-xs font-medium text-foreground">{s.path}</span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-medium ${
                        s.isRevoked
                          ? 'bg-destructive/15 text-red-300'
                          : expired
                            ? 'bg-amber-500/15 text-amber-200'
                            : 'bg-emerald-500/15 text-emerald-300'
                      }`}
                    >
                      {s.isRevoked ? 'Revoked' : expired ? 'Expired' : 'Active'}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-3 text-[11px] text-muted-foreground">
                    <span>{projectNames.get(s.projectId) ?? 'Project'}</span>
                    <span className="inline-flex items-center gap-1">
                      <Eye className="size-3" /> {s.viewCount} view{s.viewCount === 1 ? '' : 's'}
                    </span>
                    <span>Created {relativeTime(s.createdAt)}</span>
                    <span>{s.expiresAt ? (expired ? 'Expired' : `Expires ${relativeTime(s.expiresAt)}`) : 'Never expires'}</span>
                  </div>
                </div>
                {!inactive && (
                  <button
                    type="button"
                    disabled={revokingId === s.id}
                    onClick={() => void revoke(s.id)}
                    className="btn-ghost inline-flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-xs text-red-300 hover:bg-destructive/15"
                  >
                    {revokingId === s.id ? <Loader2 className="size-3.5 animate-spin" /> : <Ban className="size-3.5" />}
                    Revoke
                  </button>
                )}
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
