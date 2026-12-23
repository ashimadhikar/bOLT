'use client'

import { useEffect, useMemo, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { AlertCircle, FolderPlus, GitCommitHorizontal, GitPullRequest, LayoutGrid, List, Plus, SearchX } from 'lucide-react'
import { toast } from 'sonner'
import { ProjectCard, ProjectCardSkeleton, type ProjectActions } from '@/components/projects/project-card'
import { ConfirmDialog, ProjectModal, type EditMode } from '@/components/projects/project-modal'
import { AddProjectModal } from '@/components/projects/add-project-modal'
import { DemoNote, Segmented } from '@/components/ui-kit'
import { api } from '@/lib/api'
import { relativeTime } from '@/lib/format'
import type { Project } from '@/lib/data'
import { useStore } from '@/lib/store'

type Filter = 'all' | 'favorites' | 'archived'

export function ProjectList() {
  const store = useStore()
  const { projects, activities, query, setQuery, profile, setProfile, authStatus, github, syncing } = store
  const [filter, setFilter] = useState<Filter>('all')
  const [adding, setAdding] = useState(false)
  const [editing, setEditing] = useState<{ project: Project; mode: EditMode } | null>(null)
  const [deleting, setDeleting] = useState<Project | null>(null)
  const [openPrSummary, setOpenPrSummary] = useState<{ count: number; latestTitle: string | null }>({ count: 0, latestTitle: null })

  useEffect(() => {
    if (authStatus === 'demo') {
      const prActivities = activities.filter((a) => a.kind === 'pull_request')
      setOpenPrSummary({ count: prActivities.length, latestTitle: prActivities[0]?.text ?? null })
      return
    }
    if (authStatus !== 'signedIn' || !github.connected) return
    const linked = projects.filter((p) => !p.archived && p.source !== 'sample').slice(0, 5)
    if (linked.length === 0) return
    let cancelled = false
    Promise.all(linked.map((p) => api.pulls(p.id, 'open').then((r) => r.pulls).catch(() => [])))
      .then((lists) => {
        if (cancelled) return
        const all = lists.flat().sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
        setOpenPrSummary({ count: all.length, latestTitle: all[0] ? `#${all[0].number} ${all[0].title}` : null })
      })
      .catch(() => undefined)
    return () => {
      cancelled = true
    }
  }, [authStatus, github.connected, projects, activities])

  const lastCommit = useMemo(() => activities.find((a) => a.kind === 'commit') ?? null, [activities])
  const lastCommitProject = useMemo(
    () => (lastCommit ? projects.find((p) => p.id === lastCommit.projectId)?.name ?? null : null),
    [lastCommit, projects],
  )

  const staleProjects = useMemo(() => {
    const cutoff = Date.now() - 14 * 86_400_000
    return projects.filter((p) => !p.archived && (p.status === 'Paused' || new Date(p.lastSyncedAt ?? p.updatedAt).getTime() < cutoff))
  }, [projects])

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase()
    return projects
      .filter((p) => (filter === 'archived' ? p.archived : !p.archived))
      .filter((p) => (filter === 'favorites' ? p.favorite : true))
      .filter((p) => !q || `${p.name} ${p.description} ${p.repo}`.toLowerCase().includes(q))
      .sort((a, b) => Number(b.favorite) - Number(a.favorite) || b.updatedAt.localeCompare(a.updatedAt))
  }, [projects, query, filter])

  const counts = useMemo(
    () => ({
      all: projects.filter((p) => !p.archived).length,
      favorites: projects.filter((p) => p.favorite && !p.archived).length,
      archived: projects.filter((p) => p.archived).length,
    }),
    [projects],
  )

  const actions: ProjectActions = {
    onRename: (project) => setEditing({ project, mode: 'rename' }),
    onEditDescription: (project) => setEditing({ project, mode: 'description' }),
    onToggleFavorite: (p) => {
      void store.toggleFavorite(p.id).then(() => toast(p.favorite ? `Removed ${p.name} from favorites` : `Added ${p.name} to favorites`))
    },
    onToggleArchive: (p) => {
      void store.toggleArchive(p.id).then(() => toast(p.archived ? `${p.name} restored` : `${p.name} archived`))
    },
    onDelete: (p) => setDeleting(p),
  }

  const loading = authStatus === 'loading'
  const view = profile.view

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <Segmented
            label="Filter projects"
            value={filter}
            onChange={setFilter}
            options={[
              { value: 'all', label: `All ${counts.all}` },
              { value: 'favorites', label: `Favorites ${counts.favorites}` },
              { value: 'archived', label: `Archived ${counts.archived}` },
            ]}
          />
          {authStatus === 'demo' && <DemoNote className="hidden lg:inline-flex">Sample data</DemoNote>}
        </div>
        <div className="flex items-center gap-2">
          <Segmented
            label="Layout"
            value={view}
            onChange={(v) => void setProfile({ view: v })}
            options={[
              { value: 'grid', label: '', icon: LayoutGrid },
              { value: 'list', label: '', icon: List },
            ]}
          />
          <button type="button" onClick={() => setAdding(true)} className="btn-primary inline-flex h-10 items-center gap-2 rounded-xl px-4 text-sm">
            <Plus className="relative size-4" />
            <span className="relative">Add Project</span>
          </button>
        </div>
      </div>

      {!loading && projects.length > 0 && (
        <div className="grid gap-3 sm:grid-cols-3">
          <div className="glass flex flex-col gap-1.5 rounded-2xl p-4">
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span>Last commit</span>
              <GitCommitHorizontal className="size-4 text-cyan" />
            </div>
            <p className="truncate text-sm font-medium text-foreground">{lastCommit ? lastCommit.text : 'No commits recorded yet'}</p>
            <span className="truncate text-xs text-muted-foreground">
              {lastCommit ? `${lastCommitProject ?? 'Project'} · ${relativeTime(lastCommit.at)}` : 'Sync GitHub or commit a file'}
            </span>
          </div>

          <div className="glass flex flex-col gap-1.5 rounded-2xl p-4">
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span>Open pull requests</span>
              <GitPullRequest className="size-4 text-electric" />
            </div>
            <p className="text-sm font-semibold text-foreground">
              {openPrSummary.count} open PR{openPrSummary.count === 1 ? '' : 's'}
            </p>
            <span className="truncate text-xs text-muted-foreground">
              {openPrSummary.latestTitle ?? (github.connected || authStatus === 'demo' ? 'No open pull requests' : 'Connect GitHub to track PRs')}
            </span>
          </div>

          <div className="glass flex flex-col gap-1.5 rounded-2xl p-4">
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span>Stale projects</span>
              <AlertCircle className={`size-4 ${staleProjects.length > 0 ? 'text-amber-300' : 'text-emerald-300'}`} />
            </div>
            <p className="text-sm font-semibold text-foreground">
              {staleProjects.length} stale project{staleProjects.length === 1 ? '' : 's'}
            </p>
            <span className="truncate text-xs text-muted-foreground">
              {staleProjects[0] ? `${staleProjects[0].name} needs attention` : 'All active projects updated recently'}
            </span>
          </div>
        </div>
      )}

      {loading ? (
        <div className={view === 'grid' ? 'grid gap-4 sm:grid-cols-2 xl:grid-cols-3' : 'flex flex-col gap-2'}>
          {Array.from({ length: 6 }).map((_, i) => (
            <ProjectCardSkeleton key={i} view={view} />
          ))}
        </div>
      ) : visible.length === 0 ? (
        query ? (
          <EmptyState
            icon={SearchX}
            title={`No projects match “${query}”`}
            text="Try a different name or repository."
            action={{ label: 'Clear search', onClick: () => setQuery('') }}
          />
        ) : filter === 'all' ? (
          <EmptyState
            icon={FolderPlus}
            title="No projects yet"
            text="Add a GitHub repository to start organizing your work."
            action={{ label: 'Add Project', onClick: () => setAdding(true) }}
          />
        ) : (
          <EmptyState
            icon={FolderPlus}
            title={filter === 'favorites' ? 'No favorites yet' : 'Nothing archived'}
            text={filter === 'favorites' ? 'Star a project to keep it at the top.' : 'Archived projects will appear here.'}
            action={{ label: 'Show all projects', onClick: () => setFilter('all') }}
          />
        )
      ) : (
        <motion.div layout className={view === 'grid' ? 'grid gap-4 sm:grid-cols-2 xl:grid-cols-3' : 'flex flex-col gap-2'}>
          <AnimatePresence mode="popLayout" initial={false}>
            {visible.map((p, i) => (
              <ProjectCard key={p.id} project={p} view={view} index={i} actions={actions} />
            ))}
          </AnimatePresence>
        </motion.div>
      )}

      <AddProjectModal
        open={adding}
        onClose={() => setAdding(false)}
        onAdded={(p) => {
          setFilter('all')
          setQuery('')
          toast.success(`${p.name} added`, { description: p.repo })
        }}
      />
      <ProjectModal
        project={editing?.project ?? null}
        mode={editing?.mode ?? 'rename'}
        onClose={() => setEditing(null)}
        onSave={(id, value) => {
          void store
            .updateProject(id, editing?.mode === 'rename' ? { name: value } : { description: value })
            .then(() => toast.success(editing?.mode === 'rename' ? 'Project renamed' : 'Description updated'))
            .catch(() => toast.error('Could not save the change'))
          setEditing(null)
        }}
      />
      <ConfirmDialog
        open={!!deleting}
        title={`Delete ${deleting?.name ?? 'project'}?`}
        description="This removes the project, its drafts and its activity from ORBIT. The GitHub repository is not affected."
        confirmLabel="Delete project"
        onClose={() => setDeleting(null)}
        onConfirm={() => {
          if (deleting) {
            void store.deleteProject(deleting.id).then(() => toast(`${deleting.name} deleted`))
          }
          setDeleting(null)
        }}
      />
    </div>
  )
}

function EmptyState({
  icon: Icon,
  title,
  text,
  action,
}: {
  icon: React.ComponentType<{ className?: string }>
  title: string
  text: string
  action: { label: string; onClick: () => void }
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="glass flex flex-col items-center gap-4 rounded-2xl px-6 py-16 text-center"
    >
      <span className="flex size-12 items-center justify-center rounded-2xl bg-accent text-accent-foreground">
        <Icon className="size-5" />
      </span>
      <div className="flex flex-col gap-1.5">
        <h2 className="text-balance font-semibold">{title}</h2>
        <p className="max-w-sm text-pretty text-sm leading-relaxed text-muted-foreground">{text}</p>
      </div>
      <button type="button" onClick={action.onClick} className="btn-ghost h-9 rounded-xl px-4 text-sm">
        {action.label}
      </button>
    </motion.div>
  )
}
