'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import { ExternalLink, GitPullRequest, Loader2, Plus } from 'lucide-react'
import { toast } from 'sonner'
import { Modal, Segmented } from '@/components/ui-kit'
import { ApiError, api } from '@/lib/api'
import { relativeTime } from '@/lib/format'
import { useStore } from '@/lib/store'
import type { GithubPull } from '@/lib/types'

type PrFilter = 'all' | 'open' | 'merged'

interface PrRow {
  projectId: string
  number: number
  title: string
  state: 'open' | 'closed' | 'merged'
  author: string
  head: string
  base: string
  url: string
  createdAt: string
  updatedAt: string
}

export default function PullRequestsPage() {
  const { projects, authStatus, logActivity, refreshGithubStatus } = useStore()
  const [prs, setPrs] = useState<PrRow[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [filter, setFilter] = useState<PrFilter>('all')
  const [creating, setCreating] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [mergeTarget, setMergeTarget] = useState<PrRow | null>(null)
  const [merging, setMerging] = useState(false)
  const [title, setTitle] = useState('')
  const [head, setHead] = useState('feat/update')
  const [base, setBase] = useState('main')
  const [projectId, setProjectId] = useState('')

  const projectNames = useMemo(() => new Map(projects.map((p) => [p.id, p.name])), [projects])

  const load = useCallback(async () => {
    if (authStatus === 'demo') {
      setPrs([])
      setLoading(false)
      return
    }
    setLoading(true)
    setError(null)
    if (projects.length === 0) {
      setPrs([])
      setLoading(false)
      return
    }
    try {
      const results = await Promise.all(
        projects.map(async (p) => {
          try {
            const { pulls } = await api.pulls(p.id, 'all')
            return pulls.map((pr) => ({ ...pr, projectId: p.id }))
          } catch (e) {
            // A single repo (e.g. empty or fork without pulls) should not fail the page.
            if (e instanceof ApiError && (e.status === 404 || e.status === 409)) return []
            throw e
          }
        }),
      )
      const all = results.flat().sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
      setPrs(all)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not load pull requests')
      setPrs([])
    } finally {
      setLoading(false)
    }
  }, [authStatus, projects])

  useEffect(() => {
    if (authStatus === 'loading') return
    void load()
  }, [authStatus, load])

  const filtered = useMemo(
    () =>
      prs.filter((p) => {
        if (filter === 'all') return true
        if (filter === 'open') return p.state === 'open'
        return p.state === 'merged'
      }),
    [prs, filter],
  )

  const submitPr = async (e: React.FormEvent) => {
    e.preventDefault()
    const pid = projectId || projects[0]?.id
    if (!pid || title.trim().length < 3 || submitting) return
    setSubmitting(true)
    try {
      const created = await api.pullRequest({ projectId: pid, head: head.trim() || 'feat/update', base: base.trim() || 'main', title: title.trim() })
      await logActivity(pid, `Opened PR #${created.number}: ${title.trim()}`, 'pull_request', created.htmlUrl)
      setCreating(false)
      setTitle('')
      toast.success(`Pull request #${created.number} created on GitHub`)
      void load()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not create the pull request')
    } finally {
      setSubmitting(false)
    }
  }

  const confirmMerge = async () => {
    if (!mergeTarget || merging) return
    setMerging(true)
    try {
      await api.mergePullRequest({ projectId: mergeTarget.projectId, number: mergeTarget.number })
      toast.success(`Merged PR #${mergeTarget.number}`)
      await logActivity(mergeTarget.projectId, `Merged PR #${mergeTarget.number}: ${mergeTarget.title}`, 'merge', mergeTarget.url)
      setMergeTarget(null)
      void load()
      void refreshGithubStatus()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Merge failed')
    } finally {
      setMerging(false)
    }
  }

  if (authStatus === 'demo') {
    return (
      <div className="flex flex-col gap-6">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Pull requests</h1>
          <p className="text-sm text-muted-foreground">Track open and merged pull requests across your workspace.</p>
        </div>
        <section className="glass flex flex-col items-center gap-3 rounded-2xl p-10 text-center">
          <GitPullRequest className="size-6 text-muted-foreground" />
          <p className="text-sm text-muted-foreground">
            Sample mode. Sign in with GitHub to list, create and merge pull requests from your real repositories.
          </p>
        </section>
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Pull requests</h1>
          <p className="text-sm text-muted-foreground">Track open and merged pull requests across your workspace.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Segmented
            label="Filter pull requests"
            value={filter}
            onChange={setFilter}
            options={[
              { value: 'all', label: `All ${prs.length}` },
              { value: 'open', label: `Open ${prs.filter((p) => p.state === 'open').length}` },
              { value: 'merged', label: `Merged ${prs.filter((p) => p.state === 'merged').length}` },
            ]}
          />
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
            <span>New pull request</span>
          </button>
        </div>
      </div>

      {projects.length === 0 ? (
        <section className="glass flex flex-col items-center gap-3 rounded-2xl p-10 text-center">
          <GitPullRequest className="size-6 text-muted-foreground" />
          <p className="text-sm text-muted-foreground">Add a project first — pull requests come from your linked GitHub repositories.</p>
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
              <GitPullRequest className="size-6 text-destructive" />
              <p className="text-sm text-destructive">{error}</p>
              <button type="button" onClick={() => void load()} className="btn-ghost h-8 rounded-xl px-3 text-xs">
                Try again
              </button>
            </div>
          ) : filtered.length === 0 ? (
            <div className="flex flex-col items-center gap-3 py-14 text-center">
              <GitPullRequest className="size-6 text-muted-foreground" />
              <p className="text-sm text-muted-foreground">No pull requests match this filter.</p>
            </div>
          ) : (
            <ul className="flex flex-col gap-2">
              {filtered.map((pr) => (
                <li
                  key={`${pr.projectId}-${pr.number}`}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/6 bg-white/[0.025] px-4 py-3"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <GitPullRequest className={`size-4 shrink-0 ${pr.state === 'open' ? 'text-success' : 'text-electric'}`} />
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="truncate text-sm font-medium">
                          #{pr.number} {pr.title}
                        </span>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-medium ${
                            pr.state === 'open' ? 'bg-emerald-500/15 text-emerald-300' : 'bg-indigo-500/20 text-indigo-200'
                          }`}
                        >
                          {pr.state}
                        </span>
                      </div>
                      <p className="text-xs text-muted-foreground">
                        {projectNames.get(pr.projectId) ?? 'Project'} · <span className="font-mono">{pr.head}</span> →{' '}
                        <span className="font-mono">{pr.base}</span> · by {pr.author} · {relativeTime(pr.updatedAt)}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    {pr.state === 'open' && (
                      <button
                        type="button"
                        onClick={() => setMergeTarget(pr)}
                        className="btn-primary inline-flex h-8 items-center rounded-lg px-2.5 text-xs"
                      >
                        Merge
                      </button>
                    )}
                    <a
                      href={pr.url}
                      target="_blank"
                      rel="noreferrer"
                      className="btn-ghost inline-flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-xs"
                    >
                      <span>GitHub</span>
                      <ExternalLink className="size-3" />
                    </a>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      <Modal open={creating} onClose={() => setCreating(false)} title="Create pull request">
        <form onSubmit={submitPr} className="flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <label htmlFor="pr-project" className="text-xs font-medium text-muted-foreground">
              Project
            </label>
            <select id="pr-project" className="field" value={projectId} onChange={(e) => setProjectId(e.target.value)}>
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>
          <div className="flex flex-col gap-1.5">
            <label htmlFor="pr-title" className="text-xs font-medium text-muted-foreground">
              Title
            </label>
            <input
              id="pr-title"
              className="field"
              placeholder="e.g. Improve glass depth and border light"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <label htmlFor="pr-head" className="text-xs font-medium text-muted-foreground">
                Head branch
              </label>
              <input id="pr-head" className="field font-mono" value={head} onChange={(e) => setHead(e.target.value)} />
            </div>
            <div className="flex flex-col gap-1.5">
              <label htmlFor="pr-base" className="text-xs font-medium text-muted-foreground">
                Base branch
              </label>
              <input id="pr-base" className="field font-mono" value={base} onChange={(e) => setBase(e.target.value)} />
            </div>
          </div>
          <p className="text-xs text-muted-foreground">The pull request is created as a draft on GitHub for the selected repository.</p>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setCreating(false)} className="btn-ghost h-9 rounded-xl px-4 text-sm">
              Cancel
            </button>
            <button
              type="submit"
              disabled={title.trim().length < 3 || submitting}
              className="btn-primary inline-flex h-9 items-center gap-2 rounded-xl px-4 text-sm"
            >
              {submitting && <Loader2 className="size-4 animate-spin" />}
              <span>{submitting ? 'Creating…' : 'Create PR'}</span>
            </button>
          </div>
        </form>
      </Modal>

      <Modal open={mergeTarget !== null} onClose={() => (merging ? undefined : setMergeTarget(null))} title={`Merge PR #${mergeTarget?.number ?? ''}`}>
        <div className="flex flex-col gap-4">
          <p className="text-sm leading-relaxed text-foreground/85">
            Merge <span className="font-medium">{mergeTarget?.title}</span> ({mergeTarget?.head} → {mergeTarget?.base}) into{' '}
            {mergeTarget ? projectNames.get(mergeTarget.projectId) : ''}? This cannot be undone from ORBIT.
          </p>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setMergeTarget(null)}
              disabled={merging}
              className="btn-ghost h-9 rounded-xl px-4 text-sm"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => void confirmMerge()}
              disabled={merging}
              className="btn-primary inline-flex h-9 items-center gap-2 rounded-xl px-4 text-sm"
            >
              {merging && <Loader2 className="size-4 animate-spin" />}
              <span>{merging ? 'Merging…' : 'Merge pull request'}</span>
            </button>
          </div>
        </div>
      </Modal>
    </div>
  )
}
