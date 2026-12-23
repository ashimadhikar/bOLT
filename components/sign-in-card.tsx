'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { motion } from 'motion/react'
import { AlertCircle, ArrowLeft, Loader2 } from 'lucide-react'
import { GithubIcon } from '@/components/github-icon'
import { OrbitLogo } from '@/components/orbit-logo'
import { useStore } from '@/lib/store'

export function SignInCard() {
  const router = useRouter()
  const { signInWithGitHub, enterDemo, authStatus } = useStore()
  const [pending, setPending] = useState<'github' | 'demo' | null>(null)
  const [exiting, setExiting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (authStatus === 'signedIn' && !exiting) {
      setExiting(true)
      const timer = setTimeout(() => router.replace('/projects'), 220)
      return () => clearTimeout(timer)
    }
  }, [authStatus, exiting, router])

  const enter = async () => {
    setPending('github')
    setError(null)
    try {
      await signInWithGitHub()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Sign-in failed. Please try again.')
      setPending(null)
    }
  }

  const enterSample = () => {
    setError(null)
    setPending('demo')
    setExiting(true)
    enterDemo()
    setTimeout(() => {
      router.push('/projects')
    }, 220)
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 18, scale: 0.98 }}
      animate={exiting ? { opacity: 0, y: -18, scale: 0.98 } : { opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: exiting ? 0.22 : 0.65, ease: [0.22, 1, 0.36, 1] }}
      className="relative w-full max-w-sm"
    >
      {/* Soft ambient glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -inset-4 rounded-[34px] bg-gradient-to-br from-[#3450d0]/28 via-[#26c6da]/16 to-[#2dd4bf]/24 blur-2xl"
      />
      {/* Moving border light in step with the 16s background loop */}
      <div className="orbit-border-light relative rounded-[26px] shadow-[0_2px_8px_-1px_rgba(0,0,0,0.8),0_28px_72px_-16px_rgba(0,0,0,0.88)]">
        <div className="glass-strong flex flex-col gap-7 rounded-[25px] p-6 sm:p-8">
          <div className="flex items-center justify-between">
            <OrbitLogo />
            <Link
              href="/"
              aria-label="Back to home"
              className="icon-btn size-8 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan focus-visible:ring-offset-2 focus-visible:ring-offset-[#0b0d14]"
            >
              <ArrowLeft className="size-4" />
            </Link>
          </div>

          <div className="flex flex-col gap-1.5">
            <h1 className="text-2xl font-semibold tracking-tight text-foreground">Welcome back</h1>
            <p className="text-sm text-foreground/70">Sign in to open your workspace.</p>
          </div>

          <div className="flex flex-col gap-3">
            <button
              type="button"
              onClick={enter}
              disabled={pending !== null}
              aria-busy={pending === 'github'}
              className="orbit-cta relative inline-flex h-11 items-center justify-center gap-2.5 overflow-hidden rounded-xl text-sm font-semibold text-white transition-all duration-300 hover:-translate-y-0.5 active:translate-y-0 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan focus-visible:ring-offset-2 focus-visible:ring-offset-[#0b0d14] disabled:opacity-65"
            >
              {pending === 'github' ? <Loader2 className="relative z-10 size-4 animate-spin" /> : <GithubIcon className="relative z-10 size-4" />}
              <span className="relative z-10">{pending === 'github' ? 'Opening GitHub…' : 'Continue with GitHub'}</span>
            </button>

            <button
              type="button"
              onClick={enterSample}
              disabled={pending !== null}
              aria-busy={pending === 'demo'}
              className="inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-white/14 bg-white/[0.06] text-sm font-medium text-foreground/90 shadow-[inset_0_1px_0_rgba(255,255,255,0.08)] transition-all duration-200 hover:border-cyan/35 hover:bg-white/[0.11] active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan focus-visible:ring-offset-2 focus-visible:ring-offset-[#0b0d14] disabled:opacity-65"
            >
              {pending === 'demo' && <Loader2 className="size-3.5 animate-spin" />}
              <span>{pending === 'demo' ? 'Opening workspace…' : 'Preview with sample data'}</span>
            </button>

            {error && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-xl border border-destructive/40 bg-destructive/15 px-3 py-2.5 text-xs leading-relaxed text-red-200"
              >
                <AlertCircle className="mt-0.5 size-3.5 shrink-0 text-red-300" />
                <span>{error}</span>
              </div>
            )}
          </div>
        </div>
      </div>
    </motion.div>
  )
}
