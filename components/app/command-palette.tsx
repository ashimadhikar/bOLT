'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { AnimatePresence, motion } from 'motion/react'
import {
  Activity,
  BarChart3,
  Code2,
  FileCode2,
  FolderGit2,
  GitPullRequest,
  LayoutDashboard,
  Link2,
  LogOut,
  RefreshCw,
  ScrollText,
  Search,
  Settings,
} from 'lucide-react'
import { toast } from 'sonner'
import { useStore } from '@/lib/store'
import { cn } from '@/lib/utils'

interface PaletteItem {
  id: string
  group: 'Actions' | 'Projects' | 'Files'
  label: string
  hint?: string
  icon: React.ComponentType<{ className?: string }>
  run: () => void
}

export function CommandPalette() {
  const router = useRouter()
  const { projects, workspaces, syncAll, signOut, authStatus } = useStore()
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [selectedIndex, setSelectedIndex] = useState(0)
  const inputRef = useRef<HTMLInputElement | null>(null)

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setOpen((v) => !v)
      } else if (e.key === 'Escape' && open) {
        setOpen(false)
      }
    }
    const onCustomOpen = () => setOpen(true)
    window.addEventListener('keydown', onKeyDown)
    window.addEventListener('orbit:open-command-palette', onCustomOpen)
    return () => {
      window.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('orbit:open-command-palette', onCustomOpen)
    }
  }, [open])

  useEffect(() => {
    if (open) {
      setQuery('')
      setSelectedIndex(0)
      requestAnimationFrame(() => inputRef.current?.focus())
    }
  }, [open])

  const items = useMemo<PaletteItem[]>(() => {
    const list: PaletteItem[] = [
      {
        id: 'act-sync',
        group: 'Actions',
        label: 'Sync all projects',
        hint: 'Refresh repositories & activity',
        icon: RefreshCw,
        run: () => {
          setOpen(false)
          void syncAll()
            .then(() => toast.success('Projects synced'))
            .catch((e: unknown) => toast.error(e instanceof Error ? e.message : 'Sync failed'))
        },
      },
      {
        id: 'act-overview',
        group: 'Actions',
        label: 'Go to Overview',
        hint: '/overview',
        icon: LayoutDashboard,
        run: () => {
          setOpen(false)
          router.push('/overview')
        },
      },
      {
        id: 'act-projects',
        group: 'Actions',
        label: 'Go to Projects',
        hint: '/projects',
        icon: FolderGit2,
        run: () => {
          setOpen(false)
          router.push('/projects')
        },
      },
      {
        id: 'act-activity',
        group: 'Actions',
        label: 'Go to Activity',
        hint: '/activity',
        icon: Activity,
        run: () => {
          setOpen(false)
          router.push('/activity')
        },
      },
      {
        id: 'act-pulls',
        group: 'Actions',
        label: 'Go to Pull requests',
        hint: '/pull-requests',
        icon: GitPullRequest,
        run: () => {
          setOpen(false)
          router.push('/pull-requests')
        },
      },
      {
        id: 'act-worklog',
        group: 'Actions',
        label: 'Go to Work log',
        hint: '/work-log',
        icon: ScrollText,
        run: () => {
          setOpen(false)
          router.push('/work-log')
        },
      },
      {
        id: 'act-shares',
        group: 'Actions',
        label: 'Go to Shared links',
        hint: '/shared-links',
        icon: Link2,
        run: () => {
          setOpen(false)
          router.push('/shared-links')
        },
      },
      {
        id: 'act-analytics',
        group: 'Actions',
        label: 'Go to Analytics',
        hint: '/analytics',
        icon: BarChart3,
        run: () => {
          setOpen(false)
          router.push('/analytics')
        },
      },
      {
        id: 'act-settings',
        group: 'Actions',
        label: 'Go to Settings',
        hint: '/settings',
        icon: Settings,
        run: () => {
          setOpen(false)
          router.push('/settings')
        },
      },
      {
        id: 'act-signout',
        group: 'Actions',
        label: authStatus === 'demo' ? 'Exit sample mode' : 'Sign out',
        hint: '/sign-in',
        icon: LogOut,
        run: () => {
          setOpen(false)
          void signOut().then(() => router.push('/sign-in'))
        },
      },
    ]

    for (const p of projects) {
      if (p.archived) continue
      list.push({
        id: `proj-${p.id}`,
        group: 'Projects',
        label: p.name,
        hint: p.repo,
        icon: FolderGit2,
        run: () => {
          setOpen(false)
          router.push(`/projects/${p.id}`)
        },
      })
      list.push({
        id: `code-${p.id}`,
        group: 'Projects',
        label: `Open code: ${p.name}`,
        hint: p.defaultBranch,
        icon: Code2,
        run: () => {
          setOpen(false)
          router.push(`/projects/${p.id}/code`)
        },
      })
    }

    for (const [projectId, ws] of Object.entries(workspaces)) {
      const proj = projects.find((p) => p.id === projectId)
      const paths = new Set([...Object.keys(ws.files), ...Object.keys(ws.drafts)])
      for (const filePath of paths) {
        list.push({
          id: `file-${projectId}-${filePath}`,
          group: 'Files',
          label: filePath,
          hint: proj?.name ?? projectId,
          icon: FileCode2,
          run: () => {
            setOpen(false)
            router.push(`/projects/${projectId}/code?file=${encodeURIComponent(filePath)}`)
          },
        })
      }
    }

    return list
  }, [projects, workspaces, syncAll, signOut, authStatus, router])

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return items.slice(0, 18)
    return items.filter((it) => `${it.label} ${it.hint ?? ''} ${it.group}`.toLowerCase().includes(q)).slice(0, 24)
  }, [items, query])

  useEffect(() => {
    setSelectedIndex(0)
  }, [query])

  const onInputKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      setSelectedIndex((i) => (filtered.length ? (i + 1) % filtered.length : 0))
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setSelectedIndex((i) => (filtered.length ? (i - 1 + filtered.length) % filtered.length : 0))
    } else if (e.key === 'Enter' && filtered[selectedIndex]) {
      e.preventDefault()
      filtered[selectedIndex].run()
    }
  }

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          className="fixed inset-0 z-50 flex items-start justify-center bg-black/60 px-4 pt-[14vh] backdrop-blur-sm"
          onClick={() => setOpen(false)}
        >
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label="Command palette"
            initial={{ opacity: 0, y: -10, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -10, scale: 0.98 }}
            transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
            onClick={(e) => e.stopPropagation()}
            className="glass-strong w-full max-w-xl overflow-hidden rounded-2xl border border-white/12 shadow-2xl shadow-black/70"
          >
            <div className="flex items-center gap-3 border-b border-white/8 px-4 py-3">
              <Search className="size-4 shrink-0 text-muted-foreground" />
              <input
                ref={inputRef}
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={onInputKeyDown}
                placeholder="Search projects, files, or actions…"
                className="w-full bg-transparent text-sm text-foreground placeholder:text-muted-foreground focus:outline-none"
              />
              <kbd className="rounded border border-white/10 bg-white/5 px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground">
                ESC
              </kbd>
            </div>

            <div className="max-h-[52vh] overflow-y-auto p-2">
              {filtered.length === 0 ? (
                <p className="px-3 py-8 text-center text-sm text-muted-foreground">No matching projects, files, or actions.</p>
              ) : (
                <ul role="listbox" className="flex flex-col gap-0.5">
                  {filtered.map((item, idx) => {
                    const Icon = item.icon
                    const active = idx === selectedIndex
                    return (
                      <li key={item.id}>
                        <button
                          type="button"
                          onClick={item.run}
                          onMouseEnter={() => setSelectedIndex(idx)}
                          className={cn(
                            'flex w-full items-center justify-between gap-3 rounded-xl px-3 py-2.5 text-left text-sm transition-colors',
                            active ? 'bg-white/10 text-foreground' : 'text-foreground/80 hover:bg-white/5',
                          )}
                        >
                          <span className="flex min-w-0 items-center gap-2.5">
                            <Icon className={cn('size-4 shrink-0', active ? 'text-cyan' : 'text-muted-foreground')} />
                            <span className="truncate font-medium">{item.label}</span>
                          </span>
                          <span className="flex shrink-0 items-center gap-2">
                            {item.hint && <span className="max-w-[180px] truncate font-mono text-xs text-muted-foreground">{item.hint}</span>}
                            <span className="rounded bg-white/5 px-1.5 py-0.5 text-[10px] text-muted-foreground">{item.group}</span>
                          </span>
                        </button>
                      </li>
                    )
                  })}
                </ul>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
