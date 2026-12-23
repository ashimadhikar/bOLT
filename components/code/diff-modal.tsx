'use client'

import dynamic from 'next/dynamic'
import { useEffect, useState } from 'react'
import { AlertTriangle, GitCommitHorizontal, Loader2 } from 'lucide-react'
import { Modal } from '@/components/ui-kit'
import { api } from '@/lib/api'
import { languageFor } from '@/lib/data'

const LazyDiffEditor = dynamic(
  () => import('@monaco-editor/react').then((m) => m.DiffEditor),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-full items-center justify-center gap-2 text-sm text-muted-foreground">
        <Loader2 className="size-4 animate-spin" /> Loading diff viewer…
      </div>
    ),
  },
)

export function DiffModal({
  open,
  onClose,
  projectId,
  path,
  branch,
  original,
  modified,
  originalSha,
  committing,
  onConfirm,
}: {
  open: boolean
  onClose: () => void
  projectId: string
  path: string
  branch: string
  original: string
  modified: string
  originalSha: string | null
  committing: boolean
  onConfirm: (message: string, latestSha: string | null) => Promise<void>
}) {
  const [message, setMessage] = useState(`Update ${path} via ORBIT`)
  const [checkingRemote, setCheckingRemote] = useState(false)
  const [remoteChanged, setRemoteChanged] = useState(false)
  const [latestSha, setLatestSha] = useState<string | null>(originalSha)

  useEffect(() => {
    if (!open) return
    setMessage(`Update ${path} via ORBIT`)
    setRemoteChanged(false)
    setLatestSha(originalSha)

    if (!originalSha) return
    setCheckingRemote(true)
    api
      .file(projectId, path, branch)
      .then((res) => {
        setLatestSha(res.sha)
        if (res.sha !== originalSha) {
          setRemoteChanged(true)
        }
      })
      .catch(() => {
        // File might be new or branch unreachable; allow user to proceed
      })
      .finally(() => setCheckingRemote(false))
  }, [open, projectId, path, branch, originalSha])

  return (
    <Modal open={open} onClose={onClose} title={`Review changes — ${path}`} className="max-w-4xl">
      <div className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
          <span>
            Target branch: <code className="rounded bg-white/8 px-1.5 py-0.5 font-mono text-foreground">{branch}</code>
          </span>
          {checkingRemote && (
            <span className="inline-flex items-center gap-1.5 text-cyan">
              <Loader2 className="size-3 animate-spin" /> Checking GitHub for remote changes…
            </span>
          )}
        </div>

        {remoteChanged && (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-xl border border-amber-400/35 bg-amber-500/12 px-3.5 py-2.5 text-xs leading-relaxed text-amber-200"
          >
            <AlertTriangle className="mt-0.5 size-4 shrink-0 text-amber-300" />
            <div>
              <p className="font-medium text-amber-100">This file changed on GitHub since you opened it.</p>
              <p className="text-amber-200/80">Committing now will overwrite the newer version on {branch}.</p>
            </div>
          </div>
        )}

        <div className="h-[340px] overflow-hidden rounded-xl border border-white/10 bg-[#0b0d14]">
          <LazyDiffEditor
            original={original}
            modified={modified}
            language={languageFor(path)}
            theme="vs-dark"
            options={{
              readOnly: true,
              renderSideBySide: true,
              minimap: { enabled: false },
              fontSize: 12,
              scrollBeyondLastLine: false,
            }}
          />
        </div>

        <form
          className="flex flex-col gap-3"
          onSubmit={(e) => {
            e.preventDefault()
            void onConfirm(message.trim() || `Update ${path} via ORBIT`, latestSha)
          }}
        >
          <div className="flex flex-col gap-1.5">
            <label htmlFor="commit-message" className="text-xs font-medium text-muted-foreground">
              Commit message
            </label>
            <input
              id="commit-message"
              className="field"
              value={message}
              maxLength={200}
              onChange={(e) => setMessage(e.target.value)}
            />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={onClose} className="btn-ghost h-9 rounded-xl px-4 text-sm">
              Cancel
            </button>
            <button type="submit" disabled={committing} className="btn-primary inline-flex h-9 items-center gap-2 rounded-xl px-4 text-sm">
              {committing ? <Loader2 className="size-3.5 animate-spin" /> : <GitCommitHorizontal className="size-3.5" />}
              <span>{committing ? 'Committing…' : 'Commit to GitHub'}</span>
            </button>
          </div>
        </form>
      </div>
    </Modal>
  )
}
