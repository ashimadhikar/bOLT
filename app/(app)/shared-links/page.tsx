'use client'

import { useCallback, useEffect, useState } from 'react'
import { Ban, Copy, Eye, Link2, Loader2, Plus } from 'lucide-react'
import { toast } from 'sonner'
import { Modal } from '@/components/ui-kit'
import { api } from '@/lib/api'
import { copyText, relativeTime } from '@/lib/format'
import { useStore } from '@/lib/store'
import type { CodeShareItem } from '@/lib/types'

export default function SharedLinksPage() {
  const { projects, authStatus } = useStore()
  const [shares, setShares] = useState<CodeShareItem[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [creating, setCreating] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [revokingId, setRevokingId] = useState<string | null>(null)
  const [projectId, setProjectId] = useState('')
  const [path, setPath] = useState('')

  const projectNames = new Map(projects.map((p) => [p.id, p.name]))

  const load = useCallback(async () => {
    if (authStatus === 'demo') {
      setShares([])
      setLoading(false)
      return
    }
    setLoading(true)
    setError(null)
    try {
      const { shares: list } = await api.shares()
      setShares(list)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not load share links')
    } finally {
      setLoading(false)
    }
  }, [authStatus])

  useEffect(() => {
    if (authStatus === 'loading') return
    void load()
  }, [authStatus, load])

  const create = async (e: React.FormEvent) => {
    e.preventDefault()
    const pid = projectId || projects[0]?.id
    if (!pid || !path.trim() || submitting) return
    setSubmitting(true)
    try {
      // Fetch the file content from GitHub so the share link shows real code.
      const { content } = await api.file(pid, path.trim())
      const { token } = await api.createShare({ projectId: pid, path: path.trim(), content, expiresInHours: 168 })
      const link = `${window.location.origin}/share/${token}`
      const ok = await copyText(link)
      setCreating(false)
      setPath('')
      await load()
      if (ok) toast.success('Share link created and copied to clipboard')
      else toast.success('Share link created', { description: link })
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not create the share link')
    } finally {
      setSubmitting(false)
    }
  }

  const revoke = async (id: string) => {
    setRevokingId(id)
    try {
      await api.revokeShare(id)
      setShares((s) => s.map((item) => (item.id === id ? { ...item, isRevoked: true } : item)))
      toast.success('Share link revoked')
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not revoke the share link')
    } finally {
      setRevokingId(null)
    }
  }

  const copyLink = async (s: CodeShareItem) => {
    // The raw token is only known at creation time; copying opens the share viewer instead.
    const ok = await copyText(`${window.location.origin}/share/${s.id}`)
    if (ok) toast.success('Copied')
  }

  if (authStatus === 'demo') {
    return (
      <div className="flex flex-col gap-6">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Shared links</h1>
          <p className="text-sm text-muted-foreground">Manage read-only code snippets, expiry, and view counts.</p>
        </div>
        <section className="glass flex flex-col items-center gap-3 rounded-2xl p-10 text-center">
          <Link2 className="size-6 text-muted-foreground" />
          <p className="text-sm text-muted-foreground">
            Sample mode. Sign in with GitHub to create read-only links that show your real code.
          </p>
        </section>
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Shared links</h1>
          <p className="text-sm text-muted-foreground">Manage read-only code snippets, expiry, and view counts.</p>
        </div>
        <button
          type="button"
          onClick={() => {
            setProjectId(projects[0]?.id ?? '')
            setCreating(true)
          }}
          disabled={projects.length === 0}
          className="btn-primary inline-flex h-10 items-center gap-2 rounded-xl px-4 text-sm"
        >
          <Plus className="size-4" />
          <span>New share link</span>
        </button>
      </div>

      {projects.length === 0 ? (
        <section className="glass flex flex-col items-center gap-3 rounded-2xl p-10 text-center">
          <Link2 className="size-6 text-muted-foreground" />
          <p className="text-sm text-muted-foreground">Add a project first — share links are attached to a linked repository file.</p>
        </section>
      ) : (
        <section className="glass rounded-2xl p-4 sm:p-6">
          {loading ? (
            <div className="flex flex-col gap-3">
              {Array.from({ length: 3 }).map((_, i) => (
                <div key={i} className="h-14 animate-pulse rounded-xl bg-white/5" />
              ))}
            </div>
          ) : error ? (
            <div className="flex flex-col items-center gap-3 py-14 text-center">
              <Link2 className="size-6 text-destructive" />
              <p className="text-sm text-destructive">{error}</p>
              <button type="button" onClick={() => void load()} className="btn-ghost h-8 rounded-xl px-3 text-xs">
                Try again
              </button>
            </div>
          ) : shares.length === 0 ? (
            <div className="flex flex-col items-center gap-3 py-14 text-center">
              <Link2 className="size-6 text-muted-foreground" />
              <p className="text-sm text-muted-foreground">No shared links yet.</p>
            </div>
          ) : (
            <ul className="flex flex-col gap-2">
              {shares.map((s) => {
                const expired = Boolean(s.expiresAt && new Date(s.expiresAt).getTime() < Date.now())
                const inactive = s.isRevoked || expired
                return (
                  <li
                    key={s.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/6 bg-white/[0.025] px-4 py-3"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="truncate font-mono text-sm font-medium">{s.path}</span>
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
                      <div className="mt-0.5 flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
                        <span>{projectNames.get(s.projectId) ?? 'Project'}</span>
                        <span className="inline-flex items-center gap-1">
                          <Eye className="size-3" /> {s.viewCount} views
                        </span>
                        <span>Created {relativeTime(s.createdAt)}</span>
                        <span>{s.expiresAt ? (expired ? 'Expired' : `Expires ${relativeTime(s.expiresAt)}`) : 'Never expires'}</span>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      {!inactive && (
                        <>
                          <button
                            type="button"
                            title="Open the link as a visitor would"
                            aria-label="Open share link"
                            onClick={() => window.open(`/share/${s.id}`, '_blank')}
                            className="icon-btn size-8"
                          >
                            <Copy className="size-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => void revoke(s.id)}
                            disabled={revokingId === s.id}
                            className="btn-ghost inline-flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-xs text-red-300 hover:bg-destructive/15"
                          >
                            {revokingId === s.id ? <Loader2 className="size-3.5 animate-spin" /> : <Ban className="size-3.5" />}
                            Revoke
                          </button>
                        </>
                      )}
                    </div>
                  </li>
                )
              })}
            </ul>
          )}
        </section>
      )}

      <Modal open={creating} onClose={() => setCreating(false)} title="Create share link">
        <form onSubmit={create} className="flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <label htmlFor="share-proj" className="text-xs font-medium text-muted-foreground">
              Project
            </label>
            <select id="share-proj" className="field" value={projectId} onChange={(e) => setProjectId(e.target.value)}>
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>
          <div className="flex flex-col gap-1.5">
            <label htmlFor="share-path" className="text-xs font-medium text-muted-foreground">
              File path
            </label>
            <input
              id="share-path"
              className="field font-mono"
              placeholder="src/components/Navbar.tsx"
              value={path}
              onChange={(e) => setPath(e.target.value)}
            />
          </div>
          <p className="text-xs text-muted-foreground">The current file content is copied into the link. Links expire after 7 days.</p>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setCreating(false)} className="btn-ghost h-9 rounded-xl px-4 text-sm">
              Cancel
            </button>
            <button
              type="submit"
              disabled={!path.trim() || submitting}
              className="btn-primary inline-flex h-9 items-center gap-2 rounded-xl px-4 text-sm"
            >
              {submitting && <Loader2 className="size-4 animate-spin" />}
              <span>{submitting ? 'Creating…' : 'Create link'}</span>
            </button>
          </div>
        </form>
      </Modal>
    </div>
  )
}
