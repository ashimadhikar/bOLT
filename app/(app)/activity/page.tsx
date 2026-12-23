'use client'

import { useMemo, useState } from 'react'
import { Plus, ScrollText } from 'lucide-react'
import { toast } from 'sonner'
import { ActivityIcon } from '@/components/activity-icon'
import { Modal, Segmented } from '@/components/ui-kit'
import { relativeTime } from '@/lib/format'
import { useStore } from '@/lib/store'
import type { ActivityKind } from '@/lib/types'

type KindFilter = 'all' | 'commit' | 'pull_request' | 'branch' | 'release'

export default function ActivityPage() {
  const { activities, projects, authStatus, logActivity } = useStore()
  const [kind, setKind] = useState<KindFilter>('all')
  const [noteOpen, setNoteOpen] = useState(false)
  const [noteText, setNoteText] = useState('')
  const [noteProject, setNoteProject] = useState(projects[0]?.id ?? '')

  const projectNames = useMemo(() => new Map(projects.map((p) => [p.id, p.name])), [projects])

  const filtered = useMemo(() => {
    return activities
      .filter((a) => (kind === 'all' ? true : a.kind === kind))
      .sort((a, b) => b.at.localeCompare(a.at))
  }, [activities, kind])

  const addNote = async (e: React.FormEvent) => {
    e.preventDefault()
    const text = noteText.trim()
    const pid = noteProject || projects[0]?.id
    if (!text || !pid) return
    await logActivity(pid, text, 'note' as ActivityKind)
    setNoteText('')
    setNoteOpen(false)
    toast.success('Note added to activity feed')
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Activity</h1>
          <p className="text-sm text-muted-foreground">Live feed of commits, pull requests, branches, and notes.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Segmented
            label="Filter activity"
            value={kind}
            onChange={setKind}
            options={[
              { value: 'all', label: 'All' },
              { value: 'commit', label: 'Commits' },
              { value: 'pull_request', label: 'PRs' },
              { value: 'branch', label: 'Branches' },
              { value: 'release', label: 'Releases' },
            ]}
          />
          <button
            type="button"
            onClick={() => {
              setNoteProject(projects[0]?.id ?? '')
              setNoteOpen(true)
            }}
            disabled={projects.length === 0}
            className="btn-primary inline-flex h-10 items-center gap-2 rounded-xl px-4 text-sm"
          >
            <Plus className="size-4" />
            <span>Log note</span>
          </button>
        </div>
      </div>

      <section className="glass rounded-2xl p-4 sm:p-6">
        {authStatus === 'loading' ? (
          <div className="flex flex-col gap-3">
            {Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="h-12 animate-pulse rounded-xl bg-white/5" />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="flex flex-col items-center gap-3 py-14 text-center">
            <ScrollText className="size-6 text-muted-foreground" />
            <p className="text-sm text-muted-foreground">No matching activity yet.</p>
          </div>
        ) : (
          <ul className="flex flex-col gap-2">
            {filtered.map((a) => (
              <li
                key={a.id}
                className="flex items-center justify-between gap-4 rounded-xl border border-white/6 bg-white/[0.02] px-3.5 py-2.5"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <ActivityIcon kind={a.kind} />
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium">{a.text}</p>
                    <p className="text-xs text-muted-foreground">{projectNames.get(a.projectId) ?? 'Workspace'}</p>
                  </div>
                </div>
                <span className="shrink-0 text-xs text-muted-foreground">{relativeTime(a.at)}</span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <Modal open={noteOpen} onClose={() => setNoteOpen(false)} title="Log activity note">
        <form onSubmit={addNote} className="flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <label htmlFor="note-project" className="text-xs font-medium text-muted-foreground">
              Project
            </label>
            <select id="note-project" className="field" value={noteProject} onChange={(e) => setNoteProject(e.target.value)}>
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>
          <div className="flex flex-col gap-1.5">
            <label htmlFor="note-text" className="text-xs font-medium text-muted-foreground">
              Note
            </label>
            <input
              id="note-text"
              className="field"
              placeholder="e.g. Shipped v2 shader optimizations"
              value={noteText}
              onChange={(e) => setNoteText(e.target.value)}
            />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setNoteOpen(false)} className="btn-ghost h-9 rounded-xl px-4 text-sm">
              Cancel
            </button>
            <button type="submit" disabled={!noteText.trim()} className="btn-primary h-9 rounded-xl px-4 text-sm">
              Save note
            </button>
          </div>
        </form>
      </Modal>
    </div>
  )
}
