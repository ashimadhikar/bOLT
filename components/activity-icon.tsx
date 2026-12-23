import { Archive, Bug, Download, FilePlus2, GitBranch, GitCommitHorizontal, GitMerge, GitPullRequest, RefreshCw, Rocket, Save, StickyNote } from 'lucide-react'
import type { ActivityKind } from '@/lib/data'
import { cn } from '@/lib/utils'

const icons: Record<ActivityKind, { Icon: React.ComponentType<{ className?: string }>; color: string }> = {
  commit: { Icon: GitCommitHorizontal, color: 'text-foreground' },
  merge: { Icon: GitMerge, color: 'text-electric' },
  fix: { Icon: Bug, color: 'text-cyan' },
  release: { Icon: Rocket, color: 'text-warning' },
  save: { Icon: Save, color: 'text-success' },
  create: { Icon: FilePlus2, color: 'text-cyan' },
  archive: { Icon: Archive, color: 'text-muted-foreground' },
  branch: { Icon: GitBranch, color: 'text-cyan' },
  sync: { Icon: RefreshCw, color: 'text-electric' },
  pull_request: { Icon: GitPullRequest, color: 'text-electric' },
  import: { Icon: Download, color: 'text-cyan' },
  note: { Icon: StickyNote, color: 'text-muted-foreground' },
}

export function ActivityIcon({ kind, className }: { kind: ActivityKind; className?: string }) {
  const { Icon, color } = icons[kind] ?? icons.commit
  return (
    <span className={cn('flex size-9 shrink-0 items-center justify-center rounded-xl border border-white/7 bg-deep/60', className)}>
      <Icon className={cn('size-4', color)} />
    </span>
  )
}
