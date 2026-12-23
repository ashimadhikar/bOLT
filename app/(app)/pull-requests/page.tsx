'use client'

import { useEffect, useMemo, useState } from 'react'
import { ExternalLink, GitPullRequest, Plus } from 'lucide-react'
import { toast } from 'sonner'
import { Modal, Segmented } from '@/components/ui-kit'
import { localAdapter, type PullRequestItem } from '@/lib/data-adapter'
import { relativeTime } from '@/lib/format'
import { useStore } from '@/lib/store'

type PrFilter = 'all' | 'open' | 'merged'

export default function PullRequestsPage() {
  const { projects, logActivity } = useStore()
  const [prs, setPrs] = useState<PullRequestItem[]>([])
  const [loading, setLoading] = useState(true)
  const [filter, setFilter] = useState<PrFilter>('all')
  const [creating, setCreating] = useState(false)
  const [title, setTitle] = useState('')
  const [head, setHead] = useState('feat/update')
  const [base, setBase] = useState('main')
  const [projectId, setProjectId] = useState('')

  useEffect(() => {
    void localAdapter.listPullRequests().then((list) => {
      setPrs(list)
      setLoading(false)
    })
  }, [])

  const projectNames = useMemo(() => new Map(projects.map((p) => [p.id, p.name])), [projects])

  const filtered = useMemo(
    () => prs.filter((p) => (filter === 'all' ? true : p.state === filter)),
    [prs, filter],
  )

  const submitPr = async (e: React.FormEvent) => {
    e.preventDefault()
    const pid = projectId || projects[0]?.id
    if (!pid || title.trim().length < 3) return
    const created = await localAdapter.createPullRequest({
      projectId: pid,
      title: title.trim(),
      head: head.trim() || 'feat/update',
      base: base.trim() || 'main',
    })
    setPrs((s) => [created, ...s])
    await logActivity(pid, `Opened PR #${created.number}: ${created.title}`, 'pull_request')
    setCreating(false)
    setTitle('')
    toast.success(`Pull request #${created.number} created`)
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

      <section className="glass rounded-2xl p-4 sm:p-6">
        {loading ? (
          <div className="flex flex-col gap-3">
            {Array.from({ length: 3 }).map((_, i) => (
              <div key={i} className="h-14 animate-pulse rounded-xl bg-white/5" />
            ))}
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
                key={pr.id}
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
                      <span className="font-mono">{pr.base}</span> · {relativeTime(pr.updatedAt)}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  {pr.state === 'open' ? (
                    <button
                      type="button"
                      onClick={() => {
                        void localAdapter.updatePullRequestState(pr.id, 'merged').then(() => {
                          setPrs((s) => s.map((item) => (item.id === pr.id ? { ...item, state: 'merged' } : item)))
                          void logActivity(pr.projectId, `Merged PR #${pr.number}: ${pr.title}`, 'merge')
                          toast.success(`Merged #${pr.number}`)
                        })
                      }}
                      className="btn-primary inline-flex h-8 items-center rounded-lg px-2.5 text-xs"
                    >
                      Merge
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        void localAdapter.updatePullRequestState(pr.id, 'open').then(() => {
                          setPrs((s) => s.map((item) => (item.id === pr.id ? { ...item, state: 'open' } : item)))
                          toast(`Reopened #${pr.number}`)
                        })
                      }}
                      className="btn-ghost inline-flex h-8 items-center rounded-lg px-2.5 text-xs"
                    >
                      Reopen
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
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setCreating(false)} className="btn-ghost h-9 rounded-xl px-4 text-sm">
              Cancel
            </button>
            <button type="submit" disabled={title.trim().length < 3} className="btn-primary h-9 rounded-xl px-4 text-sm">
              Create PR
            </button>
          </div>
        </form>
      </Modal>
    </div>
  )
}
