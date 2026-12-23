'use client'

import { useCallback, useEffect, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { Loader2, RefreshCw } from 'lucide-react'
import { GithubIcon } from '@/components/github-icon'
import { Modal, Segmented } from '@/components/ui-kit'
import { api, ApiError } from '@/lib/api'
import type { GithubRepo, Project } from '@/lib/types'
import { useStore } from '@/lib/store'
import { cn } from '@/lib/utils'

function titleCase(slug: string) {
  return slug
    .replace(/[-_.]+/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase())
    .trim()
}

export function AddProjectModal({
  open,
  onClose,
  onAdded,
}: {
  open: boolean
  onClose: () => void
  onAdded: (p: Project) => void
}) {
  const { projects, addProject, authStatus } = useStore()
  const [tab, setTab] = useState<'import' | 'url'>('import')
  const [repos, setRepos] = useState<GithubRepo[] | null>(null)
  const [loading, setLoading] = useState(false)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [selected, setSelected] = useState<string | null>(null)
  const [url, setUrl] = useState('')
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [pending, setPending] = useState(false)

  const isDemo = authStatus === 'demo'

  const loadRepos = useCallback(async () => {
    setLoading(true)
    setLoadError(null)
    try {
      const { repos: list } = await api.repos()
      setRepos(list)
    } catch (e) {
      setLoadError(e instanceof ApiError ? e.message : 'Could not load your repositories.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    if (!open || isDemo) return
    void loadRepos()
  }, [open, isDemo, loadRepos])

  const existing = new Set(projects.filter((p) => !p.isDemo).map((p) => p.repo.toLowerCase()))
  const match = url.trim().match(/^(?:https?:\/\/)?(?:www\.)?github\.com\/([A-Za-z0-9-]{1,39})\/([A-Za-z0-9._-]{1,100}?)(?:\.git)?\/?$/)
  const urlRepo = match ? `${match[1]}/${match[2]}` : null
  const urlError = url.trim() && !match ? 'Use a GitHub URL like github.com/owner/repository' : null

  const selectedRepo = tab === 'import' ? selected : urlRepo
  const selectedMeta = tab === 'import' ? repos?.find((r) => r.fullName === selected) ?? null : null
  const repo = selectedRepo
  const duplicate = repo ? existing.has(repo.toLowerCase()) : false
  const canSubmit = !!repo && !duplicate && name.trim().length >= 2 && !pending

  const reset = () => {
    setSelected(null)
    setUrl('')
    setName('')
    setDescription('')
    setPending(false)
    setTab('import')
  }

  const close = () => {
    onClose()
    window.setTimeout(reset, 300)
  }

  const pickRepo = (full: string) => {
    setSelected(full)
    const meta = repos?.find((r) => r.fullName === full)
    setName(titleCase(meta?.name ?? full.split('/')[1] ?? full))
    setDescription(meta?.description ?? '')
  }

  const onUrlChange = (value: string) => {
    setUrl(value)
    const m = value.trim().match(/^(?:https?:\/\/)?(?:www\.)?github\.com\/([A-Za-z0-9-]{1,39})\/([A-Za-z0-9._-]{1,100}?)(?:\.git)?\/?$/)
    if (m && !name) setName(titleCase(m[2]))
  }

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!canSubmit || !repo) return
    setPending(true)
    try {
      if (isDemo) {
        const project = await addProject({
          name: name.trim(),
          description: description.trim(),
          repo,
          source: 'imported',
          defaultBranch: selectedMeta?.defaultBranch ?? 'main',
          language: selectedMeta?.language ?? null,
          githubUrl: selectedMeta?.htmlUrl ?? `https://github.com/${repo}`,
        })
        onAdded(project)
      } else {
        let meta = selectedMeta
        if (!meta) {
          // Registered by URL: fetch live repo details before saving.
          const { repos: found } = await api.repos()
          meta = found.find((r) => r.fullName.toLowerCase() === repo.toLowerCase()) ?? null
          if (!meta) throw new Error('Repository not found in your GitHub account. Import it from the list instead.')
        }
        const project = await addProject({
          name: name.trim(),
          description: description.trim(),
          repo: meta.fullName,
          source: 'imported',
          defaultBranch: meta.defaultBranch,
          language: meta.language,
          githubUrl: meta.htmlUrl,
        })
        onAdded(project)
      }
      close()
    } catch (err) {
      setPending(false)
      // keep the form open so the user can fix the problem
      window.setTimeout(() => {
        throw new Error(err instanceof Error ? err.message : 'Could not add the project')
      })
    }
  }

  return (
    <Modal open={open} onClose={close} title="Add project" description="Bring a GitHub repository into your workspace." className="max-w-lg">
      <form onSubmit={submit} className="flex flex-col gap-5">
        {isDemo ? (
          <p className="text-xs text-muted-foreground">Sample mode: any repository name is accepted, but nothing is fetched from GitHub.</p>
        ) : (
          <Segmented
            label="Add method"
            value={tab}
            onChange={setTab}
            options={[
              { value: 'import', label: 'Your repositories' },
              { value: 'url', label: 'By URL' },
            ]}
          />
        )}

        {tab === 'import' && !isDemo && (
          <div className="flex flex-col gap-2">
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium">Repositories</span>
              <button type="button" onClick={() => void loadRepos()} disabled={loading} className="icon-btn size-7" aria-label="Reload repositories">
                <RefreshCw className={cn('size-3.5', loading && 'animate-spin')} />
              </button>
            </div>
            {loading && (
              <div className="flex items-center justify-center gap-2 rounded-xl border border-white/6 py-6 text-sm text-muted-foreground">
                <Loader2 className="size-4 animate-spin" /> Loading repositories…
              </div>
            )}
            {loadError && (
              <div className="flex flex-col gap-2 rounded-xl border border-destructive/25 bg-destructive/5 p-4 text-sm">
                <span>{loadError}</span>
                <button type="button" onClick={() => void loadRepos()} className="btn-ghost h-8 w-fit rounded-lg px-3 text-xs">
                  Try again
                </button>
              </div>
            )}
            {repos && repos.length === 0 && <p className="py-4 text-center text-sm text-muted-foreground">No repositories found in your GitHub account.</p>}
            {repos && repos.length > 0 && (
              <ul role="listbox" aria-label="Repositories" className="flex max-h-64 flex-col gap-1.5 overflow-y-auto">
                {repos.map((r) => {
                  const added = existing.has(r.fullName.toLowerCase())
                  const active = selected === r.fullName
                  return (
                    <li key={r.fullName}>
                      <button
                        type="button"
                        role="option"
                        aria-selected={active}
                        disabled={added}
                        onClick={() => pickRepo(r.fullName)}
                        className={cn(
                          'flex w-full items-center gap-3 rounded-xl border px-3 py-2.5 text-left transition-all duration-200 disabled:cursor-not-allowed disabled:opacity-45',
                          active ? 'border-cyan/40 bg-accent' : 'border-white/6 bg-white/2 hover:border-white/12 hover:bg-white/5',
                        )}
                      >
                        <GithubIcon className="size-4 shrink-0" />
                        <span className="flex min-w-0 flex-1 flex-col">
                          <span className="truncate font-mono text-sm">{r.fullName}</span>
                          <span className="truncate text-xs text-muted-foreground">{r.description ?? 'No description'}</span>
                        </span>
                        <span className="shrink-0 text-xs text-muted-foreground">{added ? 'Added' : r.private ? 'Private' : r.language ?? ''}</span>
                      </button>
                    </li>
                  )
                })}
              </ul>
            )}
          </div>
        )}

        {tab === 'url' && (
          <div className="flex flex-col gap-2">
            <label htmlFor="repo-url" className="text-sm font-medium">
              Repository URL
            </label>
            <input
              id="repo-url"
              className="field pl-9 font-mono"
              placeholder="github.com/owner/repository"
              value={url}
              onChange={(e) => onUrlChange(e.target.value)}
              aria-invalid={!!urlError}
              aria-describedby="repo-url-help"
            />
            <span id="repo-url-help" className={cn('text-xs', urlError ? 'text-destructive' : 'text-muted-foreground')}>
              {urlError ?? 'The repository must belong to your connected GitHub account.'}
            </span>
          </div>
        )}

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="flex flex-col gap-2">
            <label htmlFor="new-name" className="text-sm font-medium">
              Name
            </label>
            <input id="new-name" className="field" value={name} onChange={(e) => setName(e.target.value)} maxLength={60} placeholder="Project name" />
          </div>
          <div className="flex flex-col gap-2">
            <label htmlFor="new-desc" className="text-sm font-medium">
              Description
            </label>
            <input
              id="new-desc"
              className="field"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              maxLength={160}
              placeholder="Optional"
            />
          </div>
        </div>

        {duplicate && <p className="text-xs text-destructive">This repository is already in your workspace.</p>}

        <div className="flex justify-end gap-2">
          <button type="button" onClick={close} className="btn-ghost h-9 rounded-xl px-4 text-sm">
            Cancel
          </button>
          <button type="submit" disabled={!canSubmit} className="btn-primary inline-flex h-9 items-center gap-2 rounded-xl px-4 text-sm">
            {pending && <Loader2 className="relative size-4 animate-spin" />}
            <span className="relative">{pending ? 'Adding…' : 'Add project'}</span>
          </button>
        </div>
      </form>
    </Modal>
  )
}
