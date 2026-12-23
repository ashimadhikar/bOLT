'use client'

import { useEffect, useState } from 'react'
import { Modal } from '@/components/ui-kit'
import type { Project } from '@/lib/data'

export type EditMode = 'rename' | 'description'

export function ProjectModal({
  project,
  mode,
  onClose,
  onSave,
}: {
  project: Project | null
  mode: EditMode
  onClose: () => void
  onSave: (id: string, value: string) => void
}) {
  const [value, setValue] = useState('')

  useEffect(() => {
    if (project) setValue(mode === 'rename' ? project.name : project.description)
  }, [project, mode])

  const trimmed = value.trim()
  const invalid = mode === 'rename' ? trimmed.length < 2 || trimmed.length > 60 : trimmed.length > 160

  return (
    <Modal
      open={!!project}
      onClose={onClose}
      title={mode === 'rename' ? 'Rename project' : 'Edit description'}
      description={project ? project.repo : undefined}
    >
      <form
        className="flex flex-col gap-5"
        onSubmit={(e) => {
          e.preventDefault()
          if (!project || invalid) return
          onSave(project.id, trimmed)
        }}
      >
        <div className="flex flex-col gap-2">
          <label htmlFor="project-field" className="text-sm font-medium">
            {mode === 'rename' ? 'Name' : 'Description'}
          </label>
          {mode === 'rename' ? (
            <input id="project-field" data-autofocus className="field" value={value} onChange={(e) => setValue(e.target.value)} maxLength={60} />
          ) : (
            <textarea
              id="project-field"
              data-autofocus
              rows={3}
              className="field resize-none leading-relaxed"
              value={value}
              onChange={(e) => setValue(e.target.value)}
              maxLength={160}
            />
          )}
          <span className="text-xs text-muted-foreground">
            {mode === 'rename' ? 'Between 2 and 60 characters.' : `${trimmed.length}/160`}
          </span>
        </div>
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className="btn-ghost h-9 rounded-xl px-4 text-sm">
            Cancel
          </button>
          <button type="submit" disabled={invalid} className="btn-primary h-9 rounded-xl px-4 text-sm">
            <span className="relative">Save</span>
          </button>
        </div>
      </form>
    </Modal>
  )
}

export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel,
  onConfirm,
  onClose,
}: {
  open: boolean
  title: string
  description: string
  confirmLabel: string
  onConfirm: () => void
  onClose: () => void
}) {
  return (
    <Modal open={open} onClose={onClose} title={title} description={description}>
      <div className="flex justify-end gap-2">
        <button type="button" data-autofocus onClick={onClose} className="btn-ghost h-9 rounded-xl px-4 text-sm">
          Cancel
        </button>
        <button
          type="button"
          onClick={onConfirm}
          className="h-9 rounded-xl bg-destructive px-4 text-sm font-semibold text-deep transition-all hover:brightness-110 active:scale-[0.98]"
        >
          {confirmLabel}
        </button>
      </div>
    </Modal>
  )
}
