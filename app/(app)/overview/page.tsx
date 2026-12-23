'use client'

import Link from 'next/link'
import { useEffect, useMemo, useState } from 'react'
import {
  CheckCircle2,
  Clock,
  Code2,
  FolderGit2,
  GitBranch,
  GitPullRequest,
  Heart,
  Mail,
  Plus,
  RefreshCw,
  Sparkles,
  Trash2,
  Zap,
} from 'lucide-react'
import { toast } from 'sonner'
import { GithubIcon } from '@/components/github-icon'
import { Modal, Segmented } from '@/components/ui-kit'
import {
  localAdapter,
  type ConnectedAccount,
  type DailyRepoDiscovery,
  type PullRequestItem,
} from '@/lib/data-adapter'
import { relativeTime } from '@/lib/format'
import { useStore } from '@/lib/store'
import { cn } from '@/lib/utils'

function ProviderIcon({ provider, className }: { provider: ConnectedAccount['provider']; className?: string }) {
  if (provider === 'github') return <GithubIcon className={cn('size-4', className)} />
  if (provider === 'lovable') return <Heart className={cn('size-4 text-pink-400', className)} />
  return <Mail className={cn('size-4 text-cyan', className)} />
}

function formatCountdown(iso: string) {
  const diff = new Date(iso).getTime() - Date.now()
  if (diff <= 0) return 'Refreshing…'
  const mins = Math.ceil(diff / 60_000)
  if (mins < 60) return `${mins}m`
  const hrs = Math.floor(mins / 60)
  return `${hrs}h ${mins % 60}m`
}

export default function OverviewPage() {
  const { projects, authStatus, syncAll, syncing, addProject, logActivity } = useStore()
  const [prs, setPrs] = useState<PullRequestItem[]>([])
  const [accounts, setAccounts] = useState<ConnectedAccount[]>([])
  const [discoveries, setDiscoveries] = useState<DailyRepoDiscovery[]>([])
  const [activeProjectId, setActiveProjectId] = useState<string | null>(null)
  const [connectOpen, setConnectOpen] = useState(false)
  const [provider, setProvider] = useState<'github' | 'lovable' | 'gmail'>('github')
  const [label, setLabel] = useState('')
  const [identifier, setIdentifier] = useState('')

  useEffect(() => {
    void Promise.all([
      localAdapter.listPullRequests(),
      localAdapter.listConnectedAccounts(),
      localAdapter.listDailyDiscoveries(),
      localAdapter.getActiveProjectId(),
    ]).then(([p, a, d, activeId]) => {
      setPrs(p)
      setAccounts(a)
      setDiscoveries(d)
      setActiveProjectId(activeId)
    })
  }, [])

  const activeProjects = useMemo(() => projects.filter((p) => !p.archived), [projects])
  const currentProject = useMemo(
    () => activeProjects.find((p) => p.id === activeProjectId) ?? activeProjects[0] ?? null,
    [activeProjects, activeProjectId],
  )
  const openPrs = useMemo(() => prs.filter((p) => p.state === 'open'), [prs])

  const creditTotals = useMemo(() => {
    const used = accounts.reduce((s, a) => s + a.creditsUsed, 0)
    const total = Math.max(1, accounts.reduce((s, a) => s + a.creditsTotal, 0))
    return { remaining: Math.max(0, total - used), total, pct: Math.round(((total - used) / total) * 100) }
  }, [accounts])

  const selectActiveProject = async (id: string) => {
    setActiveProjectId(id)
    await localAdapter.setActiveProjectId(id)
    const proj = projects.find((p) => p.id === id)
    if (proj) toast.success(`Active: ${proj.name}`)
  }

  const refreshCredits = async (acc: ConnectedAccount) => {
    const updated = await localAdapter.refreshAccountCredits(acc.id)
    if (!updated) return
    setAccounts((list) => list.map((item) => (item.id === acc.id ? updated : item)))
    toast.success(`${updated.label} (${updated.identifier}) credits refreshed!`, {
      description: `${updated.creditsTotal.toLocaleString()} credits available`,
    })
  }

  const importDiscovery = async (d: DailyRepoDiscovery) => {
    const cleanName = d.fullName.split('/')[1]?.replace(/[-_]+/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()) ?? d.fullName
    const created = await addProject({
      name: cleanName,
      description: d.description,
      repo: d.fullName,
      source: 'imported',
      defaultBranch: 'main',
      language: d.language,
      githubUrl: `https://github.com/${d.fullName}`,
    })
    await localAdapter.markDiscoveryImported(d.id)
    setDiscoveries((list) => list.map((item) => (item.id === d.id ? { ...item, imported: true } : item)))
    await logActivity(created.id, `Imported ${d.fullName}`, 'import')
    toast.success(`Imported ${d.fullName}`)
  }

  const handleConnectAccount = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!label.trim() || !identifier.trim()) return
    const acc = await localAdapter.connectAccount({
      provider,
      label: label.trim(),
      identifier: identifier.trim(),
    })
    setAccounts((list) => [acc, ...list])
    setConnectOpen(false)
    setLabel('')
    setIdentifier('')
    toast.success(`Connected ${acc.identifier}`)
  }

  const handleDisconnectAccount = async (id: string) => {
    await localAdapter.disconnectAccount(id)
    setAccounts((list) => list.filter((a) => a.id !== id))
    toast('Account removed')
  }

  const loading = authStatus === 'loading'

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
            aria-label="Sync all accounts"
            disabled={syncing}
            onClick={() => void syncAll().then(() => toast.success('Synced'))}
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
              <p className="mt-1 text-2xl font-semibold">{openPrs.length}</p>
            </div>
            <span className="flex size-10 items-center justify-center rounded-xl bg-electric/15 text-indigo-300">
              <GitPullRequest className="size-5" />
            </span>
          </Link>

          <div className="glass lit-card flex items-center justify-between rounded-2xl p-4">
            <div>
              <span className="text-xs text-muted-foreground">Credits left</span>
              <p className="mt-1 text-2xl font-semibold">{creditTotals.pct}%</p>
            </div>
            <span className="flex size-10 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-300">
              <Zap className="size-5" />
            </span>
          </div>

          <div className="glass lit-card flex items-center justify-between rounded-2xl p-4">
            <div>
              <span className="text-xs text-muted-foreground">Today&apos;s repos</span>
              <p className="mt-1 text-2xl font-semibold">{discoveries.filter((d) => !d.imported).length}</p>
            </div>
            <span className="flex size-10 items-center justify-center rounded-xl bg-pink-500/15 text-pink-300">
              <Sparkles className="size-5" />
            </span>
          </div>
        </div>
      )}

      {/* Accounts & Credits + Daily Discovery */}
      <div className="grid gap-5 lg:grid-cols-2">
        <section className="glass flex flex-col gap-3.5 rounded-2xl p-5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Zap className="size-4 text-emerald-300" />
              <h2 className="font-semibold">Accounts & Credits</h2>
            </div>
            <button
              type="button"
              onClick={() => setConnectOpen(true)}
              className="btn-ghost inline-flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-xs"
            >
              <Plus className="size-3.5" />
              <span>Add</span>
            </button>
          </div>

          <ul className="flex flex-col gap-2.5">
            {accounts.map((acc) => {
              const total = acc.creditsTotal ?? 100
              const used = acc.creditsUsed ?? 0
              const remaining = Math.max(0, total - used)
              const pct = Math.round((remaining / Math.max(1, total)) * 100)
              return (
                <li
                  key={acc.id}
                  className="flex flex-col gap-2 rounded-xl border border-white/7 bg-white/[0.025] p-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-2.5">
                      <span className="flex size-8 shrink-0 items-center justify-center rounded-lg border border-white/10 bg-white/5">
                        <ProviderIcon provider={acc.provider} />
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium">{acc.label}</p>
                        <p className="truncate font-mono text-[11px] text-muted-foreground">{acc.identifier}</p>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <span className="inline-flex items-center gap-1 rounded-md bg-white/6 px-2 py-0.5 font-mono text-[11px] text-muted-foreground">
                        <Clock className="size-3 text-cyan" /> {formatCountdown(acc.refreshAt)}
                      </span>
                      <button
                        type="button"
                        title="Refresh credits now"
                        aria-label={`Refresh credits for ${acc.label}`}
                        onClick={() => void refreshCredits(acc)}
                        className="icon-btn size-7 text-cyan hover:bg-cyan/15"
                      >
                        <RefreshCw className="size-3.5" />
                      </button>
                      <button
                        type="button"
                        title="Disconnect"
                        aria-label={`Disconnect ${acc.label}`}
                        onClick={() => void handleDisconnectAccount(acc.id)}
                        className="icon-btn size-7 text-muted-foreground hover:text-destructive"
                      >
                        <Trash2 className="size-3.5" />
                      </button>
                    </div>
                  </div>

                  <div className="flex items-center gap-2.5">
                    <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/8">
                      <div
                        className={cn(
                          'h-full rounded-full transition-all duration-500',
                          pct > 40 ? 'bg-gradient-to-r from-teal to-cyan' : pct > 15 ? 'bg-amber-400' : 'bg-rose-400',
                        )}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <span className="font-mono text-[11px] text-muted-foreground">
                      {remaining.toLocaleString()}/{total.toLocaleString()}
                    </span>
                  </div>
                </li>
              )
            })}
          </ul>
        </section>

        <section className="glass flex flex-col gap-3.5 rounded-2xl p-5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Sparkles className="size-4 text-cyan" />
              <h2 className="font-semibold">Today&apos;s New Repos</h2>
            </div>
            <Link href="/projects" className="text-xs text-cyan hover:underline">
              All projects
            </Link>
          </div>

          <ul className="flex flex-col gap-2.5">
            {discoveries.map((d) => (
              <li
                key={d.id}
                className="flex items-center justify-between gap-3 rounded-xl border border-white/7 bg-white/[0.025] px-3.5 py-3"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <span className="flex size-8 shrink-0 items-center justify-center rounded-lg border border-white/10 bg-white/5">
                    <GithubIcon className="size-4" />
                  </span>
                  <div className="min-w-0">
                    <p className="truncate font-mono text-sm font-medium">{d.fullName}</p>
                    <div className="flex items-center gap-2 text-[11px] text-muted-foreground">
                      <span className="inline-flex items-center gap-1">
                        <span className="size-1.5 rounded-full bg-cyan" /> {d.language}
                      </span>
                      <span>·</span>
                      <span>{d.accountIdentifier}</span>
                      <span>·</span>
                      <span>{relativeTime(d.discoveredAt)}</span>
                    </div>
                  </div>
                </div>
                {d.imported ? (
                  <span className="inline-flex size-8 shrink-0 items-center justify-center rounded-lg bg-emerald-500/15 text-emerald-300" title="Imported">
                    <CheckCircle2 className="size-4" />
                  </span>
                ) : (
                  <button
                    type="button"
                    aria-label={`Import ${d.fullName}`}
                    title="Import repo"
                    onClick={() => void importDiscovery(d)}
                    className="btn-primary inline-flex size-8 shrink-0 items-center justify-center rounded-lg"
                  >
                    <Plus className="size-4" />
                  </button>
                )}
              </li>
            ))}
          </ul>
        </section>
      </div>

      <Modal open={connectOpen} onClose={() => setConnectOpen(false)} title="Connect account">
        <form onSubmit={handleConnectAccount} className="flex flex-col gap-4">
          <Segmented
            label="Provider"
            value={provider}
            onChange={setProvider}
            options={[
              { value: 'github', label: 'GitHub' },
              { value: 'lovable', label: 'Lovable' },
              { value: 'gmail', label: 'Gmail' },
            ]}
          />
          <div className="flex flex-col gap-1.5">
            <label htmlFor="acc-label" className="text-xs font-medium text-muted-foreground">
              Label
            </label>
            <input
              id="acc-label"
              className="field"
              placeholder={provider === 'github' ? 'Work GitHub' : provider === 'lovable' ? 'Lovable Team' : 'Work Gmail'}
              value={label}
              onChange={(e) => setLabel(e.target.value)}
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <label htmlFor="acc-id" className="text-xs font-medium text-muted-foreground">
              {provider === 'github' ? 'Handle' : 'Email'}
            </label>
            <input
              id="acc-id"
              className="field font-mono"
              placeholder={provider === 'github' ? '@acme-org' : 'alex@gmail.com'}
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
            />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setConnectOpen(false)} className="btn-ghost h-9 rounded-xl px-4 text-sm">
              Cancel
            </button>
            <button type="submit" disabled={!label.trim() || !identifier.trim()} className="btn-primary h-9 rounded-xl px-4 text-sm">
              Connect
            </button>
          </div>
        </form>
      </Modal>
    </div>
  )
}
