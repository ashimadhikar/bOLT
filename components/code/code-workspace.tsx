'use client'

import Link from 'next/link'
import dynamic from 'next/dynamic'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import {
  ArrowLeft,
  Check,
  Clock,
  FilePlus2,
  GitBranch,
  GitCommitHorizontal,
  History,
  Link2,
  Loader2,
  PanelRight,
  RotateCcw,
  Save,
  Share2,
  Undo2,
  X,
} from 'lucide-react'
import { toast } from 'sonner'
import { DiffModal } from '@/components/code/diff-modal'
import { FileTree } from '@/components/code/file-tree'

const CodeEditor = dynamic(() => import('@/components/code/editor').then((m) => m.CodeEditor), {
  ssr: false,
  loading: () => (
    <div className="flex h-full items-center justify-center gap-2 text-sm text-muted-foreground">
      <Loader2 className="size-4 animate-spin" /> Loading editor…
    </div>
  ),
})
import { GithubIcon } from '@/components/github-icon'
import { NotFound } from '@/components/projects/project-overview'
import { DemoNote, Modal, Segmented, StatusBadge } from '@/components/ui-kit'
import { buildTree, languageFor } from '@/lib/data'
import { copyText, relativeTime } from '@/lib/format'
import { api } from '@/lib/api'
import { useStore } from '@/lib/store'
import type { GithubBranch, GithubCommit, GithubFileEntry, Workspace } from '@/lib/types'
import { cn } from '@/lib/utils'

const VALID_PATH = /^[A-Za-z0-9._-]+(\/[A-Za-z0-9._-]+)*$/

export function CodeWorkspace({ id, initialFile }: { id: string; initialFile?: string }) {
  const store = useStore()
  const project = store.projects.find((p) => p.id === id)
  const isDemo = store.authStatus === 'demo'
  const [ws, setWs] = useState<Workspace | null>(null)
  const [loadingWs, setLoadingWs] = useState(true)
  const [branch, setBranch] = useState<string>('')
  const [branches, setBranches] = useState<GithubBranch[] | null>(null)
  const [entries, setEntries] = useState<GithubFileEntry[] | null>(null)
  const [treeLoading, setTreeLoading] = useState(false)
  const [treeError, setTreeError] = useState<string | null>(null)
  const [commits, setCommits] = useState<GithubCommit[] | null>(null)
  const [tabs, setTabs] = useState<string[]>([])
  const [active, setActive] = useState<string | null>(null)
  const [fileLoading, setFileLoading] = useState(false)
  const [panel, setPanel] = useState<'preview' | 'history'>('preview')
  const [panelOpen, setPanelOpen] = useState(true)
  const [creating, setCreating] = useState(false)
  const [newPath, setNewPath] = useState('src/components/')
  const [shareOpen, setShareOpen] = useState(false)
  const [shareExpire, setShareExpire] = useState<'1' | '24' | '168' | 'never'>('168')
  const [sharing, setSharing] = useState(false)
  const [shareLink, setShareLink] = useState<string | null>(null)
  const [committing, setCommitting] = useState(false)
  const [reviewOpen, setReviewOpen] = useState(false)
  const [branchModal, setBranchModal] = useState(false)
  const [newBranch, setNewBranch] = useState('')
  const loaded = useRef<string | null>(null)

  // Load workspace (drafts + snapshots) once per project.
  useEffect(() => {
    if (!project || loaded.current === id) return
    loaded.current = id
    if (isDemo) {
      const files = {
        'src/components/Navbar.tsx': 'export default function Navbar() {\n  return <nav>ORBIT</nav>\n}\n',
        'src/pages/index.tsx': 'export default function Home() {\n  return <main>Sample project</main>\n}\n',
      }
      setWs({ files, drafts: {}, snapshots: [] })
      setBranch('main')
      setLoadingWs(false)
      return
    }
    void store.loadWorkspace(id).then((w) => {
      if (w) setWs(w)
      setBranch(project.defaultBranch)
      setLoadingWs(false)
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, project, isDemo])

  // Load repository file tree for real projects.
  useEffect(() => {
    if (!project || isDemo || !branch) return
    setTreeLoading(true)
    setTreeError(null)
    api
      .tree(id, branch, true)
      .then(({ entries: list }) => setEntries(list.filter((e) => e.type === 'file' && e.size < 400_000).map((e) => e)))
      .catch((e: unknown) => setTreeError(e instanceof Error ? e.message : 'Could not load files'))
      .finally(() => setTreeLoading(false))
  }, [id, branch, isDemo, project])

  useEffect(() => {
    if (!project || isDemo) return
    api.branches(id).then(({ branches: b }) => setBranches(b)).catch(() => setBranches(null))
  }, [id, isDemo, project])

  useEffect(() => {
    if (!project || isDemo || panel !== 'history') return
    api.commits(id, branch).then(({ commits: c }) => setCommits(c)).catch(() => setCommits(null))
  }, [id, branch, panel, isDemo, project])

  // Open initial file once the tree is ready.
  useEffect(() => {
    if (active || !entries || !ws) return
    const first = initialFile && entries.some((e) => e.path === initialFile) ? initialFile : entries[0]?.path
    if (first) {
      setTabs((t) => (t.includes(first) ? t : [...t, first]))
      setActive(first)
    }
  }, [entries, ws, active, initialFile])

  const dirty = useMemo(() => {
    if (!ws) return new Set<string>()
    return new Set(Object.keys(ws.drafts).filter((p) => ws.drafts[p].content !== ws.drafts[p].baseContent))
  }, [ws])

  const tree = useMemo(() => (entries ? buildTree(entries.map((e) => e.path)) : ws ? buildTree(Object.keys(ws.files)) : []), [entries, ws])

  if (store.authStatus === 'loading' || loadingWs) return <div className="glass min-h-[70dvh] animate-pulse rounded-2xl" />
  if (!project || !ws) return <NotFound />

  const open = (path: string) => {
    setTabs((t) => (t.includes(path) ? t : [...t, path]))
    setActive(path)
    // Fetch content on open (real projects): keep a local cache in ws.files.
    if (!isDemo && !ws.drafts[path] && ws.files[path] === undefined) {
      setFileLoading(true)
      api
        .file(id, path, branch)
        .then(({ content, sha }) => {
          setWs((w) => {
            if (!w) return w
            return {
              ...w,
              files: { ...w.files, [path]: content },
              drafts: { ...w.drafts, [path]: { path, content, baseContent: content, originalSha: sha, updatedAt: new Date().toISOString() } },
            }
          })
        })
        .catch((e: unknown) => toast.error(e instanceof Error ? e.message : 'Could not load the file'))
        .finally(() => setFileLoading(false))
    }
  }

  const closeTab = (path: string) => {
    setTabs((t) => {
      const next = t.filter((p) => p !== path)
      if (active === path) setActive(next[next.length - 1] ?? null)
      return next
    })
  }

  const setDraft = (path: string, value: string) => {
    setWs((w) => {
      if (!w) return w
      const base = w.drafts[path]?.baseContent ?? w.files[path] ?? ''
      return { ...w, drafts: { ...w.drafts, [path]: { path, content: value, baseContent: base, originalSha: w.drafts[path]?.originalSha ?? null, updatedAt: new Date().toISOString() } } }
    })
  }

  const discardDraft = (path: string) => {
    setWs((w) => {
      if (!w) return w
      const drafts = { ...w.drafts }
      const base = drafts[path]?.baseContent
      if (base === undefined) delete drafts[path]
      else drafts[path] = { ...drafts[path], content: base }
      return { ...w, drafts }
    })
  }

  const activeDraft = active ? ws.drafts[active] : undefined
  const activeContent = active ? (activeDraft?.content ?? ws.files[active] ?? '') : ''

  const saveDrafts = () => {
    if (!ws) return
    // Persist drafts to the database so they survive reloads.
    if (!isDemo) {
      for (const [path, d] of Object.entries(ws.drafts)) {
        if (d.content !== d.baseContent) {
          void api
            .saveDraft({ projectId: id, path, content: d.content, baseContent: d.baseContent, originalSha: d.originalSha })
            .catch(() => undefined)
        }
      }
    }
    toast.success('Draft saved', { description: 'Use "Commit to GitHub" to push changes to your branch.' })
  }

  const commitToGithub = () => {
    if (isDemo || !active || !activeDraft) return
    if (activeDraft.content === activeDraft.baseContent) {
      toast('No changes to commit', { description: 'Edit the file first.' })
      return
    }
    if (branch === project.defaultBranch) {
      toast('Working on the default branch', {
        description: 'Create a feature branch to commit safely.',
        action: { label: 'Create branch', onClick: () => setBranchModal(true) },
      })
      return
    }
    setReviewOpen(true)
  }

  const confirmCommit = async (message: string, latestSha: string | null) => {
    if (isDemo || !active || !activeDraft) return
    setCommitting(true)
    try {
      const { commitSha, htmlUrl } = await api.commit({
        projectId: id,
        path: active,
        content: activeDraft.content,
        branch,
        originalSha: latestSha ?? activeDraft.originalSha,
        message,
      })
      setWs((w) => {
        if (!w || !active) return w
        return { ...w, drafts: { ...w.drafts, [active]: { ...w.drafts[active], baseContent: activeDraft.content, originalSha: null } } }
      })
      setReviewOpen(false)
      toast.success('Committed to GitHub', { description: `${active} → ${branch}`, action: { label: 'View', onClick: () => window.open(htmlUrl, '_blank') } })
      void store.logActivity(id, `Committed ${active} to ${branch}`, 'commit', htmlUrl)
      void commitSha
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Commit failed')
    } finally {
      setCommitting(false)
    }
  }

  const createBranch = async (e: React.FormEvent) => {
    e.preventDefault()
    const name = newBranch.trim()
    if (!/^[A-Za-z0-9._/-]{1,100}$/.test(name)) {
      toast.error('Use a branch name like feature/my-change')
      return
    }
    try {
      await api.createBranch(id, name, branch)
      setBranches((b) => (b ? [...b, { name, commitSha: '' }] : b))
      setBranch(name)
      setBranchModal(false)
      setNewBranch('')
      toast.success(`Branch ${name} created`)
      void store.logActivity(id, `Created branch ${name}`, 'branch')
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not create the branch')
    }
  }

  const share = async () => {
    if (!active) return
    if (isDemo) {
      const ok = await copyText(`// ${project.repo} — ${active}\n${activeContent}`)
      if (ok) toast.success('Code copied to clipboard', { description: 'Sample mode — share links need a signed-in account.' })
      else toast.error('Could not access the clipboard')
      return
    }
    setShareOpen(true)
  }

  const createShare = async () => {
    if (!active) return
    setSharing(true)
    try {
      const { token } = await api.createShare({
        projectId: id,
        path: active,
        content: activeContent,
        language: languageFor(active),
        expiresInHours: shareExpire === 'never' ? null : Number(shareExpire),
      })
      const link = `${window.location.origin}/share/${token}`
      setShareLink(link)
      const ok = await copyText(link)
      if (ok) toast.success('Share link copied to clipboard')
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Could not create the share link')
    } finally {
      setSharing(false)
    }
  }

  const createFile = (e: React.FormEvent) => {
    e.preventDefault()
    const path = newPath.trim().replace(/^\/+/, '')
    if (!VALID_PATH.test(path) || !path.includes('.')) {
      toast.error('Use a path like src/components/Footer.tsx')
      return
    }
    if (path in ws.drafts || path in ws.files) {
      toast.error('A file with that path already exists')
      return
    }
    setWs((w) => {
      if (!w) return w
      return {
        ...w,
        drafts: { ...w.drafts, [path]: { path, content: '', baseContent: '', originalSha: null, updatedAt: new Date().toISOString() } },
        files: { ...w.files, [path]: '' },
      }
    })
    setEntries((list) => (list ? [...list, { path, type: 'file' as const, size: 0, sha: 'new' }] : list))
    setCreating(false)
    setNewPath('src/components/')
    open(path)
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <Link href={`/projects/${id}`} aria-label="Back to project" className="icon-btn size-9 rounded-xl border border-white/7">
            <ArrowLeft className="size-4" />
          </Link>
          <GithubIcon className="size-5 shrink-0" />
          <h1 className="truncate text-lg font-semibold">{project.name}</h1>
          <StatusBadge status={project.status} archived={project.archived} />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {isDemo ? (
            <span className="flex h-9 items-center rounded-xl border border-white/7 px-3 text-xs text-muted-foreground">main</span>
          ) : (
            <div className="relative">
              <GitBranch className="pointer-events-none absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
              <label htmlFor="branch-select" className="sr-only">
                Branch
              </label>
              <select id="branch-select" value={branch} onChange={(e) => setBranch(e.target.value)} className="field h-9 appearance-none rounded-xl pl-8 pr-7 text-xs">
                {(branches ?? [{ name: branch, commitSha: '' }]).map((b) => (
                  <option key={b.name} value={b.name}>
                    {b.name}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => setBranchModal(true)}
                aria-label="New branch"
                className="absolute right-1 top-1/2 -translate-y-1/2 icon-btn size-7"
              >
                <FilePlus2 className="size-3" />
              </button>
            </div>
          )}
          {!isDemo && (
            <button
              type="button"
              onClick={() => void commitToGithub()}
              disabled={committing || dirty.size === 0}
              className="btn-ghost inline-flex h-9 items-center gap-2 rounded-xl px-3.5 text-sm disabled:opacity-50"
            >
              {committing ? <Loader2 className="size-4 animate-spin" /> : <GitCommitHorizontal className="size-4" />}
              <span className="hidden sm:inline">Commit to GitHub</span>
            </button>
          )}
          <button type="button" onClick={() => void share()} disabled={!active} className="btn-ghost inline-flex h-9 items-center gap-2 rounded-xl px-3.5 text-sm disabled:opacity-50">
            <Share2 className="size-4" /> <span className="hidden sm:inline">Share Code</span>
          </button>
          <button type="button" onClick={saveDrafts} className="btn-primary inline-flex h-9 items-center gap-2 rounded-xl px-4 text-sm">
            <Save className="relative size-4" />
            <span className="relative">Save Draft</span>
            {dirty.size > 0 && <span className="relative rounded-full bg-primary-foreground/15 px-1.5 text-xs tabular-nums">{dirty.size}</span>}
          </button>
        </div>
      </div>

      <div className={cn('grid min-h-[70dvh] flex-1 gap-3', panelOpen ? 'lg:grid-cols-[15rem_1fr_18rem]' : 'lg:grid-cols-[15rem_1fr]')}>
        <aside className="glass flex max-h-56 flex-col gap-2 overflow-hidden rounded-2xl p-2 lg:max-h-none">
          <div className="flex items-center justify-between px-2 pt-1">
            <span className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Explorer</span>
            <button type="button" aria-label="New file" onClick={() => setCreating(true)} className="icon-btn size-7">
              <FilePlus2 className="size-4" />
            </button>
          </div>
          <div className="overflow-y-auto">
            {treeLoading && !tree.length ? (
              <div className="flex flex-col gap-2 p-2">
                {Array.from({ length: 5 }).map((_, i) => (
                  <div key={i} className="h-6 animate-pulse rounded bg-white/5" />
                ))}
              </div>
            ) : treeError ? (
              <p className="p-3 text-xs leading-relaxed text-destructive">{treeError}</p>
            ) : (
              <FileTree nodes={tree} active={active} dirty={dirty} onOpen={open} />
            )}
          </div>
        </aside>

        <section className="glass flex min-h-[60dvh] min-w-0 flex-col overflow-hidden rounded-2xl" aria-label="Editor">
          <div role="tablist" aria-label="Open files" className="flex min-h-11 items-center gap-1 overflow-x-auto border-b border-white/6 px-2">
            {tabs.map((t) => (
              <div
                key={t}
                className={cn(
                  'group flex shrink-0 items-center gap-1 rounded-lg pl-3 pr-1 text-[13px] transition-colors',
                  active === t ? 'bg-white/7 text-foreground' : 'text-muted-foreground hover:text-foreground',
                )}
              >
                <button type="button" role="tab" aria-selected={active === t} onClick={() => open(t)} className="flex items-center gap-2 py-1.5">
                  {t.split('/').pop()}
                  {dirty.has(t) && <span className="size-1.5 rounded-full bg-warning" aria-label="Unsaved" />}
                </button>
                <button type="button" aria-label={`Close ${t}`} onClick={() => closeTab(t)} className="icon-btn size-6 opacity-60 group-hover:opacity-100">
                  <X className="size-3" />
                </button>
              </div>
            ))}
            {active && dirty.has(active) && (
              <button
                type="button"
                onClick={() => discardDraft(active)}
                className="ml-auto flex shrink-0 items-center gap-1.5 rounded-lg px-2 py-1 text-xs text-muted-foreground hover:text-foreground"
              >
                <Undo2 className="size-3.5" /> Discard
              </button>
            )}
          </div>
          <div className="relative min-h-0 flex-1 bg-deep/40">
            {active && (fileLoading || (active in ws.files || active in ws.drafts)) ? (
              fileLoading ? (
                <div className="flex h-full items-center justify-center text-sm text-muted-foreground">
                  <Loader2 className="mr-2 size-4 animate-spin" /> Loading file…
                </div>
              ) : (
                <CodeEditor path={`${id}/${active}`} value={activeContent} onChange={(v) => setDraft(active, v)} onSave={saveDrafts} />
              )
            ) : (
              <div className="flex h-full items-center justify-center p-8 text-sm text-muted-foreground">Select a file to start editing.</div>
            )}
          </div>
          <div className="flex items-center justify-between border-t border-white/6 px-4 py-2 text-xs text-muted-foreground">
            <span className="truncate font-mono">{active ?? '—'}</span>
            <span>{dirty.size ? `${dirty.size} unsaved draft${dirty.size === 1 ? '' : 's'}` : 'No unsaved changes'} · Ctrl/⌘ S</span>
          </div>
        </section>

        <AnimatePresence initial={false}>
          {panelOpen && (
            <motion.aside
              initial={{ opacity: 0, x: 12 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 12 }}
              className="glass flex flex-col gap-3 rounded-2xl p-3"
            >
              <Segmented
                size="sm"
                label="Side panel"
                value={panel}
                onChange={setPanel}
                options={[
                  { value: 'preview', label: 'Preview' },
                  { value: 'history', label: 'History' },
                ]}
              />
              {panel === 'preview' ? (
                <div className="flex flex-1 flex-col gap-3">
                  <div className="relative flex min-h-56 flex-1 flex-col items-center justify-center gap-3 overflow-hidden rounded-xl border border-white/7 bg-deep">
                    <div aria-hidden="true" className="absolute inset-x-0 bottom-0 h-2/3 bg-[radial-gradient(ellipse_at_bottom,color-mix(in_oklab,var(--teal)_45%,transparent),transparent_70%)]" />
                    <span className="relative text-xl font-semibold tracking-[0.18em]">ORBIT</span>
                    <span className="relative px-4 text-center text-xs text-muted-foreground">{project.name}</span>
                  </div>
                  {isDemo && <DemoNote className="self-start">Sample mode</DemoNote>}
                </div>
              ) : (
                <div className="flex flex-col gap-1.5 overflow-y-auto">
                  {isDemo ? (
                    <p className="p-4 text-center text-xs text-muted-foreground">Commit history is available for connected GitHub repositories.</p>
                  ) : !commits ? (
                    <div className="flex items-center justify-center gap-2 py-8 text-xs text-muted-foreground">
                      <Loader2 className="size-3.5 animate-spin" /> Loading history…
                    </div>
                  ) : commits.length === 0 ? (
                    <p className="py-8 text-center text-xs text-muted-foreground">No commits on this branch.</p>
                  ) : (
                    commits.map((c) => (
                      <a
                        key={c.sha}
                        href={c.url}
                        target="_blank"
                        rel="noreferrer"
                        className="flex items-start gap-2.5 rounded-xl border border-white/6 bg-white/2 p-3 transition-colors hover:border-white/12"
                      >
                        <GitCommitHorizontal className="mt-0.5 size-4 shrink-0 text-cyan" />
                        <div className="flex min-w-0 flex-1 flex-col gap-1">
                          <span className="truncate text-sm leading-snug">{c.message}</span>
                          <span className="text-xs text-muted-foreground">
                            {c.author} · {relativeTime(c.date)}
                          </span>
                        </div>
                      </a>
                    ))
                  )}
                </div>
              )}
            </motion.aside>
          )}
        </AnimatePresence>
      </div>

      <Modal open={creating} onClose={() => setCreating(false)} title="New file" description="Created as a local draft in this workspace.">
        <form onSubmit={createFile} className="flex flex-col gap-4">
          <label htmlFor="new-file" className="sr-only">
            File path
          </label>
          <input id="new-file" data-autofocus className="field font-mono" value={newPath} onChange={(e) => setNewPath(e.target.value)} />
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setCreating(false)} className="btn-ghost h-9 rounded-xl px-4 text-sm">
              Cancel
            </button>
            <button type="submit" className="btn-primary h-9 rounded-xl px-4 text-sm">
              <span className="relative">Create</span>
            </button>
          </div>
        </form>
      </Modal>

      <Modal open={branchModal} onClose={() => setBranchModal(false)} title="New branch" description={`Created from ${branch || 'the default branch'}.`}>
        <form onSubmit={createBranch} className="flex flex-col gap-4">
          <label htmlFor="branch-name" className="sr-only">
            Branch name
          </label>
          <input
            id="branch-name"
            data-autofocus
            className="field font-mono"
            placeholder="feature/my-change"
            value={newBranch}
            onChange={(e) => setNewBranch(e.target.value)}
          />
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setBranchModal(false)} className="btn-ghost h-9 rounded-xl px-4 text-sm">
              Cancel
            </button>
            <button type="submit" className="btn-primary h-9 rounded-xl px-4 text-sm">
              Create branch
            </button>
          </div>
        </form>
      </Modal>

      <Modal open={shareOpen} onClose={() => setShareOpen(false)} title="Share code" description={active ? `Read-only link for ${active}` : undefined}>
        <div className="flex flex-col gap-4">
          {shareLink ? (
            <div className="flex flex-col gap-3">
              <div className="flex items-center gap-2 rounded-xl border border-white/8 bg-white/3 p-3">
                <Link2 className="size-4 shrink-0 text-cyan" />
                <span className="min-w-0 flex-1 truncate font-mono text-xs">{shareLink}</span>
                <button
                  type="button"
                  onClick={() => void copyText(shareLink).then((ok) => (ok ? toast.success('Link copied') : toast.error('Copy failed')))}
                  className="icon-btn size-8 shrink-0"
                  aria-label="Copy link"
                >
                  <Check className="size-3.5" />
                </button>
              </div>
              <p className="text-xs text-muted-foreground">Anyone with this link can view this file until it expires. Revoke it from the project page.</p>
            </div>
          ) : (
            <>
              <Segmented
                label="Expires"
                value={shareExpire}
                onChange={setShareExpire}
                options={[
                  { value: '1', label: '1h' },
                  { value: '24', label: '24h' },
                  { value: '168', label: '7d' },
                  { value: 'never', label: 'Never' },
                ]}
              />
              <button type="button" onClick={() => void createShare()} disabled={sharing} className="btn-primary inline-flex h-10 items-center justify-center gap-2 rounded-xl text-sm">
                {sharing ? <Loader2 className="size-4 animate-spin" /> : <Clock className="size-4" />}
                {sharing ? 'Creating link…' : 'Create share link'}
              </button>
            </>
          )}
        </div>
      </Modal>
      {active && activeDraft && (
        <DiffModal
          open={reviewOpen}
          onClose={() => setReviewOpen(false)}
          projectId={id}
          path={active}
          branch={branch}
          original={activeDraft.baseContent}
          modified={activeDraft.content}
          originalSha={activeDraft.originalSha}
          committing={committing}
          onConfirm={confirmCommit}
        />
      )}
    </div>
  )
}
