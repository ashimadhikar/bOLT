'use client'

import { Suspense, useEffect, useRef, useState } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { motion } from 'motion/react'
import { Loader2, CheckCircle2, XCircle } from 'lucide-react'
import { AtmosphericBackground } from '@/components/atmosphere/atmospheric-background'
import { supabase } from '@/lib/supabase'

function AuthCallbackInner() {
  const router = useRouter()
  const params = useSearchParams()
  const ran = useRef(false)
  const [state, setState] = useState<'working' | 'ok' | 'error' | 'no-session'>('working')
  const [message, setMessage] = useState('Completing sign-in…')

  useEffect(() => {
    if (ran.current) return
    ran.current = true
    const run = async () => {
      try {
        if (!supabase) {
          setState('error')
          setMessage('Supabase is not configured.')
          return
        }
        const { data } = await supabase.auth.getSession()
        const session = data.session
        if (!session) {
          setState('no-session')
          setMessage('Sign-in could not be completed. Please try again.')
          return
        }
        const providerToken = (session as unknown as { provider_token?: string }).provider_token
        if (providerToken) {
          setMessage('Linking your GitHub account…')
          const res = await fetch('/api/gh/link-github', {
            method: 'PUT',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${session.access_token}`,
            },
            body: JSON.stringify({ provider_token: providerToken }),
          })
          if (!res.ok) {
            const body = (await res.json().catch(() => ({}))) as { error?: string }
            setState('error')
            setMessage(body.error ?? 'GitHub account could not be linked.')
            return
          }
        }
        setState('ok')
        setMessage('You are signed in. Opening your workspace…')
        setTimeout(() => router.replace('/projects'), 220)
      } catch {
        setState('error')
        setMessage('Something went wrong during sign-in.')
      }
    }
    run()
  }, [router])

  return (
    <>
      <AtmosphericBackground variant="hero" />
      <div className="flex min-h-dvh items-center justify-center px-4">
        <motion.div
          animate={state === 'ok' ? { opacity: 0, y: -14 } : { opacity: 1, y: 0 }}
          transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
          className="glass-strong flex w-full max-w-sm flex-col items-center gap-4 rounded-2xl p-6 text-center"
        >
          {state === 'working' && <Loader2 className="size-6 animate-spin text-cyan" />}
          {state === 'ok' && <CheckCircle2 className="size-6 text-success" />}
          {(state === 'error' || state === 'no-session') && <XCircle className="size-6 text-destructive" />}
          <p className="text-sm text-foreground/80">{message}</p>
          {(state === 'error' || state === 'no-session') && (
            <a
              href="/sign-in"
              className="btn-primary inline-flex h-10 items-center rounded-xl px-5 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan"
            >
              Back to sign in
            </a>
          )}
        </motion.div>
      </div>
    </>
  )
}

export default function AuthCallbackPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-dvh flex-col items-center justify-center gap-4 px-6 text-center">
          <Loader2 className="size-6 animate-spin text-cyan" />
          <p className="text-sm text-muted-foreground">Completing sign-in…</p>
        </div>
      }
    >
      <AuthCallbackInner />
    </Suspense>
  )
}
