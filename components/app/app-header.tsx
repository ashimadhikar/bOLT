'use client'

import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { Bell, FolderGit2, LogOut, Menu as MenuIcon, RefreshCw, Search, Settings, Sparkles, X } from 'lucide-react'
import { toast } from 'sonner'
import { OrbitLogo } from '@/components/orbit-logo'
import { Drawer, Menu } from '@/components/ui-kit'
import { GithubStatus, SidebarNav } from '@/components/app/app-sidebar'
import { localAdapter } from '@/lib/data-adapter'
import { useStore } from '@/lib/store'
import { relativeTime } from '@/lib/format'
import { cn } from '@/lib/utils'

export function Avatar({ name, className }: { name: string; className?: string }) {
  const initials = name
    .split(' ')
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase()
  return (
    <span
      className={cn(
        'flex size-8 items-center justify-center rounded-full bg-gradient-to-br from-teal to-electric text-xs font-semibold text-foreground ring-1 ring-white/15',
        className,
      )}
    >
      {initials || 'O'}
    </span>
  )
}

export function AppHeader() {
  const router = useRouter()
  const pathname = usePathname()
  const { query, setQuery, projects, syncAll, syncing, lastSyncedAt, profile, setProfile, signOut, authStatus } = useStore()
  const [drawer, setDrawer] = useState(false)
  const [activeProjectId, setActiveProjectId] = useState<string | null>(null)
  const [creditAlerts, setCreditAlerts] = useState(0)
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    void localAdapter.getActiveProjectId().then(setActiveProjectId)
    const checkCredits = () => {
      void localAdapter.checkDueCreditRefreshes().then((refreshed) => {
        if (refreshed.length > 0) {
          setCreditAlerts((c) => c + refreshed.length)
          for (const acc of refreshed) {
            toast.success(`${acc.label} (${acc.identifier}) credits refreshed!`)
          }
        }
      })
    }
    checkCredits()
    const timer = setInterval(checkCredits, 15_000)
    return () => clearInterval(timer)
  }, [])

  const activeProject = projects.find((p) => p.id === activeProjectId) ?? projects[0] ?? null

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement
      if (e.key === '/' && !['INPUT', 'TEXTAREA'].includes(target.tagName) && !target.isContentEditable) {
        e.preventDefault()
        inputRef.current?.focus()
      }
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [])

  const onSearch = (value: string) => {
    setQuery(value)
    if (value && pathname !== '/projects') router.push('/projects')
  }

  const onRefresh = async () => {
    try {
      await syncAll()
      if (authStatus === 'demo') toast('Sample mode', { description: 'Sample data — connect GitHub for live sync.' })
      else toast.success('Workspace synced')
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Sync failed')
    }
  }

  return (
    <header className="flex h-14 items-center gap-2 sm:gap-3">
      <button type="button" aria-label="Open navigation" onClick={() => setDrawer(true)} className="icon-btn size-9 md:hidden">
        <MenuIcon className="size-5" />
      </button>

      <div className="relative min-w-0 flex-1 sm:max-w-sm">
        <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
        <label htmlFor="global-search" className="sr-only">
          Search projects
        </label>
        <input
          ref={inputRef}
          id="global-search"
          type="search"
          value={query}
          onChange={(e) => onSearch(e.target.value)}
          placeholder="Search projects..."
          className="field h-10 rounded-xl pl-9 pr-9 [&::-webkit-search-cancel-button]:hidden"
        />
        {query ? (
          <button
            type="button"
            aria-label="Clear search"
            onClick={() => setQuery('')}
            className="icon-btn absolute right-1.5 top-1/2 size-7 -translate-y-1/2"
          >
            <X className="size-3.5" />
          </button>
        ) : (
          <kbd className="pointer-events-none absolute right-3 top-1/2 hidden -translate-y-1/2 rounded-md border border-white/10 px-1.5 font-mono text-[11px] text-muted-foreground sm:block">
            /
          </kbd>
        )}
      </div>

      <div className="ml-auto flex items-center gap-1.5 sm:gap-2">
        {activeProject && (
          <Link
            href={`/projects/${activeProject.id}`}
            title={`Working on: ${activeProject.name}`}
            className="hidden items-center gap-2 rounded-xl border border-cyan/25 bg-cyan/10 px-2.5 py-1.5 text-xs font-medium text-foreground transition-colors hover:bg-cyan/15 xl:inline-flex"
          >
            <span className="relative flex size-2">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-cyan opacity-75" />
              <span className="relative inline-flex size-2 rounded-full bg-cyan" />
            </span>
            <FolderGit2 className="size-3.5 text-cyan" />
            <span className="max-w-[120px] truncate">{activeProject.name}</span>
          </Link>
        )}
        <button
          type="button"
          aria-label="Credit refresh notifications"
          title="Check credit refreshes"
          onClick={() => {
            setCreditAlerts(0)
            router.push('/overview')
          }}
          className="icon-btn relative size-9 rounded-xl border border-white/7 bg-white/3"
        >
          <Bell className="size-4" />
          {creditAlerts > 0 && (
            <span className="absolute right-1.5 top-1.5 size-2 rounded-full bg-emerald-400 ring-2 ring-[#0b0d14]" />
          )}
        </button>
        <button
          type="button"
          role="switch"
          aria-checked={profile.backgroundMotion}
          aria-label="Background motion"
          onClick={() => void setProfile({ backgroundMotion: !profile.backgroundMotion, reducedMotion: false })}
          className={cn(
            'btn-ghost hidden h-9 items-center gap-1.5 rounded-xl border px-3 text-xs lg:inline-flex',
            profile.backgroundMotion ? 'border-cyan/35 bg-cyan/10 text-foreground' : 'border-white/7 text-muted-foreground',
          )}
          title="Toggle background motion"
        >
          <Sparkles className={cn('size-3.5', profile.backgroundMotion ? 'text-cyan' : 'text-muted-foreground')} />
          <span>Background motion</span>
        </button>
        <button
          type="button"
          onClick={() => window.dispatchEvent(new Event('orbit:open-command-palette'))}
          className="btn-ghost hidden h-9 items-center gap-2 rounded-xl border border-white/7 px-3 text-xs text-muted-foreground sm:inline-flex"
          title="Command palette (Ctrl+K)"
        >
          <span>Quick jump</span>
          <kbd className="rounded border border-white/10 bg-white/5 px-1.5 py-0.5 font-mono text-[10px] text-foreground/80">Ctrl+K</kbd>
        </button>
        <span className="hidden text-xs text-muted-foreground lg:block">{lastSyncedAt ? `Synced ${relativeTime(lastSyncedAt)}` : 'Not synced yet'}</span>
        <button
          type="button"
          aria-label="Refresh workspace"
          onClick={onRefresh}
          disabled={syncing}
          className="icon-btn size-10 rounded-xl border border-white/7 bg-white/3"
        >
          <RefreshCw className={cn('size-4', syncing && 'animate-spin')} />
        </button>
        <Menu
          label="Account menu"
          triggerClassName="size-10 rounded-full"
          trigger={<Avatar name={profile.displayName || profile.handle || 'O'} />}
          items={[
            { label: 'Settings', icon: Settings, onSelect: () => router.push('/settings') },
            {
              label: 'Sign out',
              icon: LogOut,
              onSelect: () => {
                void signOut().then(() => router.push('/'))
              },
            },
          ]}
        />
      </div>

      <Drawer open={drawer} onClose={() => setDrawer(false)}>
        <div className="flex h-full flex-col justify-between">
          <div className="flex flex-col gap-6">
            <div className="flex items-center justify-between px-2 pt-1">
              <OrbitLogo href="/projects" />
              <button type="button" aria-label="Close navigation" onClick={() => setDrawer(false)} className="icon-btn size-8">
                <X className="size-4" />
              </button>
            </div>
            <SidebarNav layoutKey="mobile" onNavigate={() => setDrawer(false)} />
          </div>
          <GithubStatus onNavigate={() => setDrawer(false)} />
        </div>
      </Drawer>
    </header>
  )
}
