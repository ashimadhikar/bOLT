'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import {
  Activity,
  BarChart3,
  FolderGit2,
  GitPullRequest,
  LayoutDashboard,
  Link2,
  MoreHorizontal,
  ScrollText,
  Settings,
  X,
} from 'lucide-react'
import { OrbitLogo } from '@/components/orbit-logo'
import { GithubIcon } from '@/components/github-icon'
import { useStore } from '@/lib/store'
import { cn } from '@/lib/utils'

export const navItems = [
  { href: '/overview', label: 'Overview', icon: LayoutDashboard },
  { href: '/projects', label: 'Projects', icon: FolderGit2 },
  { href: '/activity', label: 'Activity', icon: Activity },
  { href: '/pull-requests', label: 'Pull requests', icon: GitPullRequest },
  { href: '/work-log', label: 'Work log', icon: ScrollText },
  { href: '/shared-links', label: 'Shared links', icon: Link2 },
  { href: '/analytics', label: 'Analytics', icon: BarChart3 },
  { href: '/settings', label: 'Settings', icon: Settings },
]

export function SidebarNav({ onNavigate, layoutKey }: { onNavigate?: () => void; layoutKey: string }) {
  const pathname = usePathname()
  const isActive = (href: string) => pathname === href || pathname.startsWith(href + '/')

  return (
    <nav aria-label="Main" className="flex flex-col gap-1">
      {navItems.map(({ href, label, icon: Icon }) => {
        const active = isActive(href)
        return (
          <Link
            key={href}
            href={href}
            onClick={onNavigate}
            aria-current={active ? 'page' : undefined}
            className={cn(
              'relative flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium transition-colors duration-200',
              active ? 'text-accent-foreground' : 'text-muted-foreground hover:bg-white/5 hover:text-foreground',
            )}
          >
            {active && (
              <motion.span
                layoutId={`nav-active-${layoutKey}`}
                className="absolute inset-0 rounded-xl bg-accent shadow-[inset_0_0_0_1px_color-mix(in_oklab,var(--ring)_22%,transparent)]"
                transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
              />
            )}
            <Icon className="relative size-4" />
            <span className="relative">{label}</span>
          </Link>
        )
      })}
    </nav>
  )
}

export function GithubStatus({ onNavigate }: { onNavigate?: () => void }) {
  const { github } = useStore()
  return (
    <Link
      href="/settings#github"
      onClick={onNavigate}
      className="flex items-center gap-3 rounded-xl border border-white/6 bg-white/3 px-3 py-2.5 transition-colors hover:border-white/12 hover:bg-white/5"
    >
      <GithubIcon className="size-5 shrink-0" />
      <div className="flex min-w-0 flex-col">
        <span className="text-sm font-medium">GitHub</span>
        <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
          <span className={cn('size-1.5 rounded-full', github.connected ? 'bg-success' : 'bg-muted-foreground')} />
          {github.connected ? `Connected · @${github.login}` : 'Sample mode'}
        </span>
      </div>
    </Link>
  )
}

export function AppSidebar() {
  return (
    <aside className="glass fixed inset-y-3 left-3 z-30 hidden w-56 flex-col justify-between rounded-2xl p-3 md:flex">
      <div className="flex flex-col gap-6">
        <OrbitLogo href="/overview" className="px-2 pt-2" />
        <SidebarNav layoutKey="desktop" />
      </div>
      <GithubStatus />
    </aside>
  )
}

export function MobileBottomBar() {
  const pathname = usePathname()
  const [moreOpen, setMoreOpen] = useState(false)
  const primary = navItems.slice(0, 4)
  const secondary = navItems.slice(4)
  const isActive = (href: string) => pathname === href || pathname.startsWith(href + '/')
  const moreActive = secondary.some((i) => isActive(i.href))

  return (
    <>
      <AnimatePresence>
        {moreOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setMoreOpen(false)}
            className="fixed inset-0 z-40 bg-black/50 backdrop-blur-xs md:hidden"
          >
            <motion.div
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 16 }}
              transition={{ duration: 0.2 }}
              onClick={(e) => e.stopPropagation()}
              className="glass-strong fixed inset-x-3 bottom-20 z-50 flex flex-col gap-1 rounded-2xl p-2"
            >
              <div className="flex items-center justify-between px-3 py-1.5">
                <span className="text-xs font-medium text-muted-foreground">More pages</span>
                <button type="button" aria-label="Close more menu" onClick={() => setMoreOpen(false)} className="icon-btn size-7">
                  <X className="size-4" />
                </button>
              </div>
              {secondary.map(({ href, label, icon: Icon }) => {
                const active = isActive(href)
                return (
                  <Link
                    key={href}
                    href={href}
                    onClick={() => setMoreOpen(false)}
                    className={cn(
                      'flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium',
                      active ? 'bg-accent text-accent-foreground' : 'text-foreground/85 hover:bg-white/5',
                    )}
                  >
                    <Icon className="size-4" />
                    <span>{label}</span>
                  </Link>
                )
              })}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <nav
        aria-label="Mobile navigation"
        className="glass-strong fixed inset-x-3 bottom-3 z-40 flex h-14 items-center justify-around rounded-2xl px-1 md:hidden"
      >
        {primary.map(({ href, label, icon: Icon }) => {
          const active = isActive(href)
          return (
            <Link
              key={href}
              href={href}
              onClick={() => setMoreOpen(false)}
              className={cn(
                'flex flex-1 flex-col items-center justify-center gap-0.5 rounded-xl py-1 text-[11px] font-medium transition-colors',
                active ? 'text-cyan' : 'text-muted-foreground hover:text-foreground',
              )}
            >
              <Icon className="size-4" />
              <span className="truncate">{label}</span>
            </Link>
          )
        })}
        <button
          type="button"
          onClick={() => setMoreOpen((v) => !v)}
          aria-expanded={moreOpen}
          className={cn(
            'flex flex-1 flex-col items-center justify-center gap-0.5 rounded-xl py-1 text-[11px] font-medium transition-colors',
            moreActive || moreOpen ? 'text-cyan' : 'text-muted-foreground hover:text-foreground',
          )}
        >
          <MoreHorizontal className="size-4" />
          <span>More</span>
        </button>
      </nav>
    </>
  )
}
