'use client'

import dynamic from 'next/dynamic'
import { useMemo } from 'react'
import { BarChart3 } from 'lucide-react'
import { useStore } from '@/lib/store'

const LazyActivityChart = dynamic(
  () =>
    Promise.resolve(function ActivityChart({ counts }: { counts: Array<{ label: string; value: number }> }) {
      const max = Math.max(1, ...counts.map((c) => c.value))
      return (
        <div className="flex items-end gap-3 pt-4">
          {counts.map((c) => (
            <div key={c.label} className="flex flex-1 flex-col items-center gap-2">
              <span className="font-mono text-xs text-muted-foreground">{c.value}</span>
              <div className="flex h-32 w-full items-end rounded-xl bg-white/[0.03] p-1">
                <div
                  className="w-full rounded-lg bg-gradient-to-t from-[#354bee] to-[#19dde4] transition-all duration-500"
                  style={{ height: `${Math.max(10, Math.round((c.value / max) * 100))}%` }}
                />
              </div>
              <span className="text-[11px] text-muted-foreground">{c.label}</span>
            </div>
          ))}
        </div>
      )
    }),
  {
    ssr: false,
    loading: () => <div className="h-44 animate-pulse rounded-xl bg-white/5" />,
  },
)

export default function AnalyticsPage() {
  const { projects, activities, authStatus } = useStore()

  const kindCounts = useMemo(() => {
    const map = new Map<string, number>()
    for (const a of activities) {
      map.set(a.kind, (map.get(a.kind) ?? 0) + 1)
    }
    return [
      { label: 'Commits', value: map.get('commit') ?? 0 },
      { label: 'PRs', value: (map.get('pull_request') ?? 0) + (map.get('merge') ?? 0) },
      { label: 'Branches', value: map.get('branch') ?? 0 },
      { label: 'Saves', value: map.get('save') ?? 0 },
      { label: 'Releases', value: map.get('release') ?? 0 },
    ]
  }, [activities])

  const languages = useMemo(() => {
    const map = new Map<string, number>()
    for (const p of projects) {
      const lang = p.language || 'Other'
      map.set(lang, (map.get(lang) ?? 0) + 1)
    }
    return Array.from(map.entries()).sort((a, b) => b[1] - a[1])
  }, [projects])

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Analytics</h1>
        <p className="text-sm text-muted-foreground">Activity distribution and repository breakdown.</p>
      </div>

      {authStatus === 'loading' ? (
        <div className="grid gap-5 lg:grid-cols-2">
          <div className="glass h-64 animate-pulse rounded-2xl" />
          <div className="glass h-64 animate-pulse rounded-2xl" />
        </div>
      ) : projects.length === 0 && activities.length === 0 ? (
        <div className="glass flex flex-col items-center gap-3 rounded-2xl py-16 text-center">
          <BarChart3 className="size-6 text-muted-foreground" />
          <p className="text-sm text-muted-foreground">Add a project or log activity to see analytics.</p>
        </div>
      ) : (
        <div className="grid gap-5 lg:grid-cols-2">
          <section className="glass rounded-2xl p-5 sm:p-6">
            <h2 className="font-semibold">Activity by type</h2>
            <p className="text-xs text-muted-foreground">Across {activities.length} recorded workspace events</p>
            <LazyActivityChart counts={kindCounts} />
          </section>

          <section className="glass flex flex-col gap-4 rounded-2xl p-5 sm:p-6">
            <div>
              <h2 className="font-semibold">Projects by language</h2>
              <p className="text-xs text-muted-foreground">{projects.length} total projects</p>
            </div>
            <ul className="flex flex-col gap-3">
              {languages.map(([lang, count]) => (
                <li key={lang} className="flex flex-col gap-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-foreground">{lang}</span>
                    <span className="text-muted-foreground">{count}</span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-white/6">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-[#00afaf] to-[#19dde4]"
                      style={{ width: `${Math.round((count / Math.max(1, projects.length)) * 100)}%` }}
                    />
                  </div>
                </li>
              ))}
            </ul>
          </section>
        </div>
      )}
    </div>
  )
}
