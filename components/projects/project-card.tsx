'use client'

import Link from 'next/link'
import { motion } from 'motion/react'
import { Archive, ArchiveRestore, ArrowRight, Clock, MoreHorizontal, PencilLine, Star, Trash2, Type } from 'lucide-react'
import { GithubIcon } from '@/components/github-icon'
import { Menu, StatusBadge, useSpotlight } from '@/components/ui-kit'
import type { Project } from '@/lib/data'
import { relativeTime } from '@/lib/format'
import { cn } from '@/lib/utils'

export interface ProjectActions {
  onRename: (p: Project) => void
  onEditDescription: (p: Project) => void
  onToggleFavorite: (p: Project) => void
  onToggleArchive: (p: Project) => void
  onDelete: (p: Project) => void
}

export function ProjectCard({
  project,
  view,
  index,
  actions,
}: {
  project: Project
  view: 'grid' | 'list'
  index: number
  actions: ProjectActions
}) {
  const spotlight = useSpotlight()
  const href = `/projects/${project.id}`

  const menu = (
    <Menu
      label={`Actions for ${project.name}`}
      trigger={<MoreHorizontal className="size-4" />}
      items={[
        { label: 'Rename', icon: Type, onSelect: () => actions.onRename(project) },
        { label: 'Edit description', icon: PencilLine, onSelect: () => actions.onEditDescription(project) },
        {
          label: project.favorite ? 'Remove favorite' : 'Add to favorites',
          icon: Star,
          onSelect: () => actions.onToggleFavorite(project),
        },
        {
          label: project.archived ? 'Restore' : 'Archive',
          icon: project.archived ? ArchiveRestore : Archive,
          onSelect: () => actions.onToggleArchive(project),
        },
        { label: 'Delete', icon: Trash2, destructive: true, onSelect: () => actions.onDelete(project) },
      ]}
    />
  )

  const favorite = (
    <button
      type="button"
      aria-label={project.favorite ? `Remove ${project.name} from favorites` : `Add ${project.name} to favorites`}
      aria-pressed={project.favorite}
      onClick={() => actions.onToggleFavorite(project)}
      className={cn('icon-btn size-8', project.favorite && 'text-warning hover:text-warning')}
    >
      <Star className={cn('size-4 transition-transform duration-300', project.favorite && 'scale-110 fill-current')} />
    </button>
  )

  return (
    <motion.article
      layout
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.97 }}
      transition={{ duration: 0.45, delay: Math.min(index, 8) * 0.04, ease: [0.22, 1, 0.36, 1] }}
      onPointerMove={spotlight}
      className={cn(
        'lit-card glass group rounded-2xl',
        view === 'grid' ? 'flex flex-col gap-5 p-5' : 'flex items-center gap-4 px-4 py-3.5',
        project.archived && 'opacity-75',
      )}
    >
      {/* Full-card link sits beneath the action buttons so the whole surface is clickable without nesting controls. */}
      <Link href={href} className="absolute inset-0 z-0 rounded-2xl" aria-label={`Open ${project.name}`} />

      {view === 'grid' ? (
        <>
          <div className="pointer-events-none relative z-10 flex items-start justify-between gap-3">
            <span className="flex size-11 items-center justify-center rounded-xl border border-white/8 bg-deep/60">
              <GithubIcon className="size-5.5" />
            </span>
            <div className="pointer-events-auto flex items-center gap-0.5">
              {favorite}
              {menu}
            </div>
          </div>
          <div className="pointer-events-none relative z-10 flex min-w-0 flex-col gap-1.5">
            <div className="flex items-center gap-2.5">
              <h3 className="truncate text-base font-semibold">{project.name}</h3>
              <StatusBadge status={project.status} archived={project.archived} />
            </div>
            <p className="line-clamp-1 text-sm text-muted-foreground">{project.description || 'No description'}</p>
          </div>
          <div className="pointer-events-none relative z-10 flex items-center justify-between gap-3 border-t border-white/6 pt-4">
            <div className="flex min-w-0 flex-col gap-1 text-xs text-muted-foreground">
              <span className="truncate font-mono">{project.repo}</span>
              <span className="flex items-center gap-1.5">
                <Clock className="size-3" />
                Updated {relativeTime(project.updatedAt)}
              </span>
            </div>
            <span className="flex size-9 shrink-0 items-center justify-center rounded-full border border-white/12 transition-all duration-300 group-hover:border-cyan/50 group-hover:bg-cyan/10 group-hover:text-cyan">
              <ArrowRight className="size-4 transition-transform duration-300 group-hover:translate-x-0.5" />
            </span>
          </div>
        </>
      ) : (
        <>
          <span className="pointer-events-none relative z-10 hidden size-10 shrink-0 items-center justify-center rounded-xl border border-white/8 bg-deep/60 sm:flex">
            <GithubIcon className="size-5" />
          </span>
          <div className="pointer-events-none relative z-10 flex min-w-0 flex-1 flex-col gap-0.5">
            <div className="flex items-center gap-2.5">
              <h3 className="truncate text-sm font-semibold">{project.name}</h3>
              <StatusBadge status={project.status} archived={project.archived} />
            </div>
            <span className="truncate text-xs text-muted-foreground">
              <span className="font-mono">{project.repo}</span>
              <span className="hidden sm:inline"> · Updated {relativeTime(project.updatedAt)}</span>
            </span>
          </div>
          <div className="relative z-10 flex items-center gap-0.5">
            {favorite}
            {menu}
            <span className="pointer-events-none ml-1 hidden size-8 items-center justify-center rounded-full border border-white/12 transition-colors group-hover:border-cyan/50 group-hover:text-cyan sm:flex">
              <ArrowRight className="size-4" />
            </span>
          </div>
        </>
      )}
    </motion.article>
  )
}

export function ProjectCardSkeleton({ view }: { view: 'grid' | 'list' }) {
  return (
    <div className={cn('glass animate-pulse rounded-2xl', view === 'grid' ? 'flex h-52 flex-col gap-4 p-5' : 'flex h-16 items-center gap-4 px-4')}>
      <span className="size-10 rounded-xl bg-white/6" />
      <div className="flex flex-1 flex-col gap-2">
        <span className="h-3.5 w-2/5 rounded bg-white/7" />
        <span className="h-3 w-3/5 rounded bg-white/5" />
      </div>
    </div>
  )
}
