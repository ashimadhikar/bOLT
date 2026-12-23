'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { motion } from 'motion/react'
import { ArrowLeft, Code2, ExternalLink, FileCode2, Pause, Play, Star, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { ActivityIcon } from '@/components/activity-icon'
import { GithubIcon } from '@/components/github-icon'
import { ConfirmDialog } from '@/components/projects/project-modal'
import { DemoNote, StatusBadge } from '@/components/ui-kit'
import { relativeTime, shortTime } from '@/lib/format'
import { useStore } from '@/lib/store'
import { cn } from '@/lib/utils'

export function ProjectOverview({ id }: { id: string }) {
  const router = useRouter()
  const store = useStore()
  const [confirm, setConfirm] = useState(false)
  const project = store.projects.find((p) => p.id === id)

  if (store.authStatus === 'loading') return <div className="glass h-64 animate-pulse rounded-2xl" />
  if (!project) return <NotFound />

  const activity = store.activities.filter((a) => a.projectId === id).slice(0, 8)
  const files = Object.keys(store.workspaces[id]?.files ?? {})

  return (
    <div className="flex flex-col gap-6">
      <Link href="/projects" className="inline-flex w-fit items-center gap-2 text-sm text-muted-foreground transition-colors hover:text-foreground">
        <ArrowLeft className="size-4" /> All projects
      </Link>

      <motion.section
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        className="glass flex flex-col gap-6 rounded-2xl p-6 lg:flex-row lg:items-center lg:justify-between"
      >
        <div className="flex min-w-0 items-start gap-4">
          <span className="flex size-14 shrink-0 items-center justify-center rounded-2xl border border-white/8 bg-deep/60">
            <GithubIcon className="size-7" />
          </span>
          <div className="flex min-w-0 flex-col gap-2">
            <div className="flex flex-wrap items-center gap-3">
              <h1 className="text-balance text-2xl font-semibold tracking-tight">{project.name}</h1>
              <StatusBadge status={project.status} archived={project.archived} />
            </div>
            <p className="text-pretty leading-relaxed text-muted-foreground">{project.description || 'No description'}</p>
            <span className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
              <span className="font-mono">{project.repo}</span>
              <span>Updated {relativeTime(project.updatedAt)}</span>
            </span>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            aria-pressed={project.favorite}
            onClick={() => void store.toggleFavorite(project.id)}
            className={cn('btn-ghost inline-flex h-10 items-center gap-2 rounded-xl px-3.5 text-sm', project.favorite && 'text-warning')}
          >
            <Star className={cn('size-4', project.favorite && 'fill-current')} />
            {project.favorite ? 'Favorited' : 'Favorite'}
          </button>
          <button
            type="button"
            onClick={() => {
              const next = project.status === 'Active' ? 'Paused' : 'Active'
              void store
                .updateProject(project.id, { status: next })
                .then(() => toast(`${project.name} marked ${next.toLowerCase()}`))
                .catch(() => toast.error('Could not update the project'))
            }}
            className="btn-ghost inline-flex h-10 items-center gap-2 rounded-xl px-3.5 text-sm"
          >
            {project.status === 'Active' ? <Pause className="size-4" /> : <Play className="size-4" />}
            {project.status === 'Active' ? 'Pause' : 'Resume'}
          </button>
          <Link href={`/projects/${project.id}/code`} className="btn-primary inline-flex h-10 items-center gap-2 rounded-xl px-4 text-sm">
            <Code2 className="relative size-4" />
            <span className="relative">Open code</span>
          </Link>
        </div>
      </motion.section>

      <div className="grid gap-6 lg:grid-cols-[1fr_20rem]">
        <section aria-labelledby="recent-activity" className="glass flex flex-col gap-4 rounded-2xl p-6">
          <div className="flex items-center justify-between">
            <h2 id="recent-activity" className="font-semibold">Recent activity</h2>
            <Link href={`/work-log?project=${project.id}`} className="text-sm text-muted-foreground hover:text-foreground">
              View all
            </Link>
          </div>
          {activity.length === 0 ? (
            <p className="py-6 text-sm text-muted-foreground">No activity recorded yet. Save a file to start the log.</p>
          ) : (
            <ul className="flex flex-col">
              {activity.map((a) => (
                <li key={a.id} className="flex items-center gap-3 border-t border-white/5 py-3 first:border-t-0">
                  <ActivityIcon kind={a.kind} />
                  <span className="min-w-0 flex-1 truncate text-sm">{a.text}</span>
                  {a.demo && <DemoNote className="hidden sm:inline-flex">Sample</DemoNote>}
                  <span className="shrink-0 text-xs text-muted-foreground">{shortTime(a.at)}</span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <aside className="flex flex-col gap-6">
          <section aria-labelledby="files-heading" className="glass flex flex-col gap-3 rounded-2xl p-5">
            <h2 id="files-heading" className="font-semibold">Files</h2>
            <ul className="flex flex-col gap-0.5">
              {files.slice(0, 6).map((f) => (
                <li key={f}>
                  <Link
                    href={`/projects/${project.id}/code?file=${encodeURIComponent(f)}`}
                    className="flex items-center gap-2 rounded-lg px-2 py-1.5 font-mono text-xs text-muted-foreground transition-colors hover:bg-white/5 hover:text-foreground"
                  >
                    <FileCode2 className="size-3.5 shrink-0" />
                    <span className="truncate">{f}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
          <section className="glass flex flex-col gap-2 rounded-2xl p-5">
            <a
              href={`https://github.com/${project.repo}`}
              target="_blank"
              rel="noreferrer"
              className="flex items-center justify-between rounded-lg px-2 py-2 text-sm transition-colors hover:bg-white/5"
            >
              View on GitHub <ExternalLink className="size-4 text-muted-foreground" />
            </a>
            <button
              type="button"
              onClick={() => setConfirm(true)}
              className="flex items-center justify-between rounded-lg px-2 py-2 text-left text-sm text-destructive transition-colors hover:bg-destructive/10"
            >
              Delete project <Trash2 className="size-4" />
            </button>
          </section>
        </aside>
      </div>

      <ConfirmDialog
        open={confirm}
        title={`Delete ${project.name}?`}
        description="This removes the project, its drafts and its activity from ORBIT. The GitHub repository is not affected."
        confirmLabel="Delete project"
        onClose={() => setConfirm(false)}
        onConfirm={() => {
          void store.deleteProject(project.id).then(() => {
            toast(`${project.name} deleted`)
            router.push('/projects')
          })
        }}
      />
    </div>
  )
}

export function NotFound() {
  return (
    <div className="glass flex flex-col items-center gap-4 rounded-2xl px-6 py-16 text-center">
      <h1 className="font-semibold">Project not found</h1>
      <p className="text-sm text-muted-foreground">It may have been deleted or the link is incorrect.</p>
      <Link href="/projects" className="btn-ghost inline-flex h-9 items-center rounded-xl px-4 text-sm">
        Back to projects
      </Link>
    </div>
  )
}
