'use client'

import Link from 'next/link'
import { useEffect, useMemo, useState } from 'react'
import {
  CheckCircle2,
  Code2,
  FolderGit2,
  GitBranch,
  GitPullRequest,
  RefreshCw,
  Zap,
} from 'lucide-react'
import { toast } from 'sonner'
import { GithubIcon } from '@/components/github-icon'
import { ApiError, api } from '@/lib/api'
import { relativeTime } from '@/lib/format'
import { useStore } from '@/lib/store'

export default function OverviewPage() {
  const { projects, authStatus, github, syncAll, syncing, logActivity, refreshGithubStatus, connectGithub } = useStore()
  const [openPrCount, setOpenPrCount] = useState<number | null>(null)
  const [prError, setPrError] = useState<string | null>(null)
  const [activeProjectId, setActiveProjectId] = useState<string | null>(null)
  const [rateLimit, setRateLimit] = useState<{ remaining: number; limit: number; resetAt: string | null } | null>(null)

  const activeProjects = useMemo(() => projects.filter((p) => !p.archived), [projects])
  const currentProject = useMemo(
    () => activeProjects.find((p) => p.id === activeProjectId) ?? activeProjects[0] ?? null,
    [activeProjects, activeProjectId],
  )

  // Real GitHub API rate limit from the connected account.
  useEffect(() => {
    if (authStatus !== 'signedIn' || !github.connected) return
    let cancelled = false
    api
      .rateLimit()
      .then((r) => {
        if (!cancelled) setRateLimit({ remaining: r.remaining, limit: r.limit, resetAt: r.resetAt })
      })
      .catch(() => {
        if (!cancelled) setRateLimit(null)
      })
    return () => {
      cancelled = true
    }
  }, [authStatus, github.connected])

  // Real open pull request count across linked projects.
  useEffect(() => {
    if (authStatus !== 'signedIn' || projects.length === 0) {
      setOpenPrCount(null)
      return
    }
    let cancelled = false
    ;(async () => {
      try {
        const results = await Promise.all(
          projects.map(async (p) => {
            try {
              const { pulls } = await api.pulls(p.id, 'open')
              return pulls.length
            } catch (e) {
              if (e instanceof ApiError && (e.status === 404 || e.status === 409)) return 0
              throw e
            }
          }),
        )
        if (!cancelled) {
          setOpenPrCount(results.reduce((s, n) => s + n, 0))
          setPrError(null)
        }
      } catch (e) {
        if (!cancelled) {
          setOpenPrCount(0)
          setPrError(e instanceof Error ? e.message : 'Could not load pull requests')
        }
      }
    })()
    return () => {
      cancelled = true
    }
  }, [authStatus, projects])

  const selectActiveProject = async (id: string) => {
    setActiveProjectId(id)
    const proj = projects.find((p) => p.id === id)
    if (proj) toast.success(`Active: ${proj.name}`)
  }

  const loading = authStatus === 'loading'
  const isDemo = authStatus === 'demo'

  return (
    <div className="flex flex-col gap-5">
      {/* Active Project Focus Bar */}
      <section className="glass orbit-border-light flex flex-wrap items-center justify-between gap-4 rounded-2xl p-4 sm:p-5">
        <div className="flex min-w-0 items-center gap-3.5">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-xl border border-cyan/30 bg-cyan/12">
            <FolderGit2 className="size-5 text-cyan" />
          </span>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="relative flex size-2">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
                <span className="relative inline-flex size-2 rounded-full bg-emerald-400" />
              </span>
              <span className="text-[11px] font-medium uppercase tracking-wider text-cyan">Working on</span>
            </div>
            {currentProject ? (
              <div className="flex flex-wrap items-center gap-2">
                <select
                  aria-label="Active project"
                  value={currentProject.id}
                  onChange={(e) => void selectActiveProject(e.target.value)}
                  className="bg-transparent text-lg font-semibold tracking-tight text-foreground focus:outline-none"
                >
                  {activeProjects.map((p) => (
                    <option key={p.id} value={p.id} className="bg-[#0d141b] text-foreground">
                      {p.name}
                    </option>
                  ))}
                </select>
                <span className="inline-flex items-center gap-1 rounded-full border border-white/10 bg-white/5 px-2 py-0.5 font-mono text-[11px] text-muted-foreground">
                  <GitBranch className="size-3" /> {currentProject.defaultBranch}
                </span>
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">No active project</p>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2">
          {currentProject && (
            <Link
              href={`/projects/${currentProject.id}/code`}
              className="btn-primary inline-flex h-9 items-center gap-1.5 rounded-xl px-3.5 text-xs font-semibold"
            >
              <Code2 className="size-3.5" />
              <span>Code</span>
            </Link>
          )}
          <button
            type="button"
            aria-label="Sync all projects"
            disabled={syncing}
            onClick={() =>
              void syncAll()
                .then(() => toast.success('Synced'))
                .catch((e: unknown) => toast.error(e instanceof Error ? e.message : 'Sync failed'))
            }
            className="btn-ghost inline-flex h-9 items-center gap-1.5 rounded-xl px-3 text-xs"
          >
            <RefreshCw className={`size-3.5 ${syncing ? 'animate-spin' : ''}`} />
            <span className="hidden sm:inline">Sync</span>
          </button>
        </div>
      </section>

      {/* Compact Icon Tiles */}
      {loading ? (
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="glass h-24 animate-pulse rounded-2xl" />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Link href="/projects" className="glass lit-card flex items-center justify-between rounded-2xl p-4">
            <div>
              <span className="text-xs text-muted-foreground">Projects</span>
              <p className="mt-1 text-2xl font-semibold">{activeProjects.length}</p>
            </div>
            <span className="flex size-10 items-center justify-center rounded-xl bg-cyan/12 text-cyan">
              <FolderGit2 className="size-5" />
            </span>
          </Link>

          <Link href="/pull-requests" className="glass lit-card flex items-center justify-between rounded-2xl p-4">
            <div>
              <span className="text-xs text-muted-foreground">Open PRs</span>
              <p className="mt-1 text-2xl font-semibold">
                {openPrCount ?? '—'}
              </p>
              {prError && <p className="mt-0.5 truncate text-[10px] text-destructive">{prError}</p>}
            </div>
            <span className="flex size-10 items-center justify-center rounded-xl bg-electric/15 text-indigo-300">
              <GitPullRequest className="size-5" />
            </span>
          </Link>

          <div className="glass lit-card flex items-center justify-between rounded-2xl p-4">
            <div>
              <span className="text-xs text-muted-foreground">GitHub API calls left</span>
              <p className="mt-1 text-2xl font-semibold">
                {isDemo ? '—' : rateLimit ? rateLimit.remaining : '—'}
              </p>
              {!isDemo && rateLimit?.resetAt && (
                <p className="mt-0.5 text-[10px] text-muted-foreground">resets {relativeTime(rateLimit.resetAt)}</p>
              )}
              {isDemo && <p className="mt-0.5 text-[10px] text-muted-foreground">sign in for live data</p>}
            </div>
            <span className="flex size-10 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-300">
              <Zap className="size-5" />
            </span>
          </div>

          <div className="glass lit-card flex items-center justify-between rounded-2xl p-4">
            <div>
              <span className="text-xs text-muted-foreground">GitHub</span>
              <p className="mt-1 text-sm font-semibold">
                {isDemo ? 'Not connected' : github.connected ? `@${github.login}` : 'Not connected'}
              </p>
              {!isDemo && !github.connected && (
                <button type="button" onClick={() => void connectGithub()} className="mt-1 text-xs text-cyan hover:underline">
                  Connect GitHub
                </button>
              )}
              {!isDemo && github.connected && (
                <p className="mt-0.5 text-[10px] text-muted-foreground">
                  {rateLimit ? `${rateLimit.remaining}/${rateLimit.limit} requests left` : 'Connected via OAuth'}
                </p>
              )}
            </div>
            <span className="flex size-10 items-center justify-center rounded-xl bg-white/5">
              <GithubIcon className="size-5" />
            </span>
          </div>
        </div>
      )}

      {/* Connection notice */}
      {!isDemo && !github.connected && authStatus === 'signedIn' && (
        <section className="glass flex flex-col items-start gap-3 rounded-2xl p-5">
          <div className="flex items-center gap-2">
            <GithubIcon className="size-4" />
            <h2 className="font-semibold">Connect your GitHub account</h2>
          </div>
          <p className="text-sm leading-relaxed text-muted-foreground">
            Your workspace is live, but repositories, pull requests and code syncing need a GitHub connection.
          </p>
          <div className="flex gap-2">
            <button type="button" onClick={() => void connectGithub()} className="btn-primary h-9 rounded-xl px-4 text-sm">
              Connect GitHub
            </button>
            <Link href="/settings" className="btn-ghost inline-flex h-9 items-center rounded-xl px-4 text-sm">
              Open Settings
            </Link>
          </div>
        </section>
      )}

      {/* Real activity feed */}
      {!isDemo && authStatus === 'signedIn' && <RealActivity currentProjectId={currentProject?.id ?? null} />}

      {isDemo && (
        <section className="glass flex flex-col items-center gap-3 rounded-2xl p-8 text-center">
          <CheckCircle2 className="size-5 text-cyan" />
          <p className="text-sm text-muted-foreground">
            Preview with sample data. Nothing here is saved to a server. Sign in with GitHub to work with your real repositories.
          </p>
        </section>
      )}
    </div>
  )
}

function RealActivity({ currentProjectId }: { currentProjectId: string | null }) {
  const { activities, projects } = useStore()
  const recent = useMemo(
    () => activities.filter((a) => (currentProjectId ? a.projectId === currentProjectId || a.projectId === currentProjectId : true)).slice(0, 6),
    [activities, currentProjectId],
  )
  const projectNames = new Map(projects.map((p) => [p.id, p.name]))

  return (
    <section className="glass flex flex-col gap-3.5 rounded-2xl p-5">
      <div className="flex items-center justify-between">
        <h2 className="font-semibold">Recent activity</h2>
        <Link href="/activity" className="text-xs text-cyan hover:underline">
          View all
        </Link>
      </div>
      {recent.length === 0 ? (
        <p className="py-6 text-center text-sm text-muted-foreground">No activity yet. Add a project and sync to see your GitHub history.</p>
      ) : (
        <ul className="flex flex-col gap-2.5">
          {recent.map((a) => (
            <li key={a.id} className="flex items-center justify-between gap-3 rounded-xl border border-white/7 bg-white/[0.025] px-3.5 py-3">
              <div className="min-w-0">
                <p className="truncate text-sm">{a.text}</p>
                <p className="text-[11px] text-muted-foreground">
                  {projectNames.get(a.projectId) ?? 'Project'} · {relativeTime(a.at)}
                </p>
              </div>
              {a.url && (
                <a href={a.url} target="_blank" rel="noreferrer" className="shrink-0 text-xs text-cyan hover:underline">
                  Open
                </a>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
