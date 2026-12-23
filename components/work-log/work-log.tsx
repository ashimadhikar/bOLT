'use client'

import Link from 'next/link'
import { useMemo, useState } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { motion } from 'motion/react'
import { ChevronDown, RefreshCw, ScrollText } from 'lucide-react'
import { toast } from 'sonner'
import { ActivityIcon } from '@/components/activity-icon'
import { DemoNote, Segmented } from '@/components/ui-kit'
import { shortTime } from '@/lib/format'
import { useStore } from '@/lib/store'

const periods = { '7d': 7, '30d': 30, '90d': 90, all: Infinity } as const
type Period = keyof typeof periods

export function WorkLog() {
  const router = useRouter()
  const params = useSearchParams()
  const { activities, projects, authStatus, github, syncActivity } = useStore()
  const [period, setPeriod] = useState<Period>('30d')
  const [syncingActivity, setSyncingActivity] = useState(false)
  const projectFilter = params.get('project') ?? 'all'

  const names = useMemo(() => new Map(projects.map((p) => [p.id, p.name])), [projects])

  const entries = useMemo(() => {
    const cutoff = Date.now() - periods[period] * 86_400_000
    return activities
      .filter((a) => projectFilter === 'all' || a.projectId === projectFilter)
      .filter((a) => new Date(a.at).getTime() >= cutoff)
      .sort((a, b) => b.at.localeCompare(a.at))
  }, [activities, projectFilter, period])

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h1 className="text-2xl font-semibold tracking-tight">Work Log</h1>
          <p className="text-sm text-muted-foreground">What changed across your projects.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {authStatus === 'signedIn' && github.connected && (
            <button
              type="button"
              disabled={syncingActivity}
              onClick={() => {
                setSyncingActivity(true)
                void syncActivity()
                  .then((n) => toast.success(n > 0 ? `Synced ${n} new GitHub event${n === 1 ? '' : 's'}` : 'Work log is up to date'))
                  .catch((e: unknown) => toast.error(e instanceof Error ? e.message : 'Could not sync GitHub activity'))
                  .finally(() => setSyncingActivity(false))
              }}
              className="btn-ghost inline-flex h-10 items-center gap-2 rounded-xl px-3.5 text-sm"
            >
              <RefreshCw className={`size-4 ${syncingActivity ? 'animate-spin' : ''}`} />
              <span>Sync GitHub</span>
            </button>
          )}
          <div className="relative">
            <label htmlFor="project-filter" className="sr-only">
              Filter by project
            </label>
            <select
              id="project-filter"
              value={projectFilter}
              onChange={(e) => router.replace(e.target.value === 'all' ? '/work-log' : `/work-log?project=${e.target.value}`)}
              className="field h-10 appearance-none rounded-xl pr-9"
            >
              <option value="all">All projects</option>
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
            <ChevronDown className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          </div>
          <Segmented
            label="Time period"
            value={period}
            onChange={setPeriod}
            options={[
              { value: '7d', label: '7d' },
              { value: '30d', label: '30d' },
              { value: '90d', label: '90d' },
              { value: 'all', label: 'All' },
            ]}
          />
        </div>
      </div>

      <section className="glass rounded-2xl p-3 sm:p-6" aria-label="Activity timeline">
        {authStatus === 'loading' ? (
          <div className="flex flex-col gap-3">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="h-12 animate-pulse rounded-xl bg-white/4" />
            ))}
          </div>
        ) : entries.length === 0 ? (
          <div className="flex flex-col items-center gap-3 py-14 text-center">
            <ScrollText className="size-6 text-muted-foreground" />
            <p className="text-sm text-muted-foreground">No activity in this period. Try a longer range.</p>
          </div>
        ) : (
          <ol className="relative flex flex-col">
            <span aria-hidden="true" className="absolute bottom-6 left-[1.125rem] top-6 w-px bg-gradient-to-b from-cyan/50 via-white/8 to-transparent sm:left-[1.375rem]" />
            {entries.map((a, i) => (
              <motion.li
                key={a.id}
                initial={{ opacity: 0, x: -8 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ duration: 0.35, delay: Math.min(i, 10) * 0.035 }}
                className="relative flex items-center gap-3 rounded-xl px-0 py-3 transition-colors hover:bg-white/3 sm:gap-4 sm:px-1"
              >
                <ActivityIcon kind={a.kind} className="relative" />
                <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                  {a.url ? (
                    <a href={a.url} target="_blank" rel="noreferrer" className="w-fit text-sm leading-snug hover:text-cyan">
                      {a.text}
                    </a>
                  ) : (
                    <span className="text-sm leading-snug">{a.text}</span>
                  )}
                  <Link href={`/projects/${a.projectId}`} className="w-fit text-xs text-muted-foreground hover:text-foreground">
                    {names.get(a.projectId) ?? 'Deleted project'}
                  </Link>
                </div>
                {a.demo && <DemoNote className="hidden sm:inline-flex">Sample</DemoNote>}
                <time dateTime={a.at} className="shrink-0 text-xs tabular-nums text-muted-foreground">
                  {shortTime(a.at)}
                </time>
              </motion.li>
            ))}
          </ol>
        )}
      </section>
    </div>
  )
}
