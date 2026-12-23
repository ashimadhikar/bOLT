'use client'

import { use, useEffect, useState } from 'react'
import { Loader2, XCircle } from 'lucide-react'
import { AtmosphericBackground } from '@/components/atmosphere/atmospheric-background'
import { OrbitLogo } from '@/components/orbit-logo'
import { CodeEditor } from '@/components/code/editor'
import { languageFor } from '@/lib/data'

interface ShareData {
  path: string
  content: string
  language: string | null
  createdAt: string
  expiresAt: string | null
  viewCount: number
}

export default function SharePage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = use(params)
  const [data, setData] = useState<ShareData | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    fetch(`/api/share/${encodeURIComponent(token)}`)
      .then(async (res) => {
        const body = (await res.json().catch(() => null)) as (ShareData & { error?: string }) | null
        if (cancelled) return
        if (!res.ok || !body || body.error) setError(body?.error ?? 'This share link is no longer available')
        else setData(body)
      })
      .catch(() => !cancelled && setError('Could not load the shared code'))
    return () => {
      cancelled = true
    }
  }, [token])

  return (
    <>
      <AtmosphericBackground variant="hero" />
      <main className="mx-auto flex min-h-dvh w-full max-w-4xl flex-col gap-6 px-5 py-10">
        <div className="flex items-center justify-between">
          <OrbitLogo href="/" />
          <span className="text-xs text-muted-foreground">Shared code</span>
        </div>

        {error ? (
          <div className="glass flex flex-col items-center gap-4 rounded-2xl px-6 py-20 text-center">
            <XCircle className="size-8 text-destructive" />
            <h1 className="font-semibold">Link unavailable</h1>
            <p className="max-w-sm text-sm leading-relaxed text-muted-foreground">{error}</p>
          </div>
        ) : !data ? (
          <div className="glass flex min-h-[50dvh] items-center justify-center rounded-2xl">
            <Loader2 className="size-6 animate-spin text-cyan" />
          </div>
        ) : (
          <section className="glass flex min-h-[60dvh] flex-col overflow-hidden rounded-2xl">
            <div className="flex items-center justify-between gap-3 border-b border-white/6 px-4 py-3">
              <span className="truncate font-mono text-sm">{data.path}</span>
              <span className="shrink-0 text-xs text-muted-foreground">
                {data.viewCount} view{data.viewCount === 1 ? '' : 's'}
                {data.expiresAt ? ` · expires ${new Date(data.expiresAt).toLocaleDateString()}` : ' · never expires'}
              </span>
            </div>
            <div className="min-h-0 flex-1 bg-deep/40">
              <CodeEditor path={`share/${data.path}`} value={data.content} onChange={() => undefined} onSave={() => undefined} readOnly />
            </div>
            <div className="border-t border-white/6 px-4 py-2 text-xs text-muted-foreground">
              Read-only · shared via ORBIT · {new Date(data.createdAt).toLocaleDateString()}
            </div>
          </section>
        )}
      </main>
    </>
  )
}
