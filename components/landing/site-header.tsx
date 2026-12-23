'use client'

import Link from 'next/link'
import { useEffect, useState } from 'react'
import { motion } from 'motion/react'
import { Sparkles } from 'lucide-react'
import { OrbitLogo } from '@/components/orbit-logo'
import { useStore } from '@/lib/store'
import { cn } from '@/lib/utils'

const links = [
  { href: '#features', label: 'Features' },
  { href: '#about', label: 'About' },
]

export function SiteHeader() {
  const { authStatus, profile, setProfile } = useStore()
  const [scrolled, setScrolled] = useState(false)

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  return (
    <motion.header
      initial={{ opacity: 0, y: -12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.6, delay: 0.2, ease: [0.22, 1, 0.36, 1] }}
      className="fixed inset-x-0 top-0 z-40 px-4 pt-4 sm:px-6"
    >
      <div
        className={cn(
          'mx-auto flex h-14 max-w-6xl items-center justify-between rounded-2xl px-4 transition-all duration-500 sm:px-5',
          scrolled ? 'glass' : 'border border-transparent',
        )}
      >
        <OrbitLogo />
        <nav aria-label="Primary" className="hidden items-center gap-1 sm:flex">
          {links.map((l) => (
            <a
              key={l.href}
              href={l.href}
              className="rounded-lg px-4 py-2 text-sm text-foreground/75 transition-colors hover:text-foreground"
            >
              {l.label}
            </a>
          ))}
        </nav>
        <div className="flex items-center gap-2">
          <button
            type="button"
            role="switch"
            aria-checked={profile.backgroundMotion}
            aria-label="Background motion"
            onClick={() => void setProfile({ backgroundMotion: !profile.backgroundMotion, reducedMotion: false })}
            className={cn(
              'inline-flex h-9 items-center gap-1.5 rounded-full border px-3 text-xs font-medium transition-colors',
              profile.backgroundMotion
                ? 'border-cyan/35 bg-cyan/12 text-foreground'
                : 'border-white/10 bg-white/4 text-muted-foreground hover:text-foreground',
            )}
          >
            <Sparkles className={cn('size-3.5', profile.backgroundMotion ? 'text-cyan' : 'text-muted-foreground')} />
            <span className="hidden sm:inline">Background motion</span>
          </button>
          <Link
            href={authStatus === 'signedIn' ? '/projects' : '/sign-in'}
            className="btn-ghost inline-flex h-9 items-center rounded-full px-5 text-sm font-medium"
          >
            {authStatus === 'signedIn' ? 'Open workspace' : 'Sign in'}
          </Link>
        </div>
      </div>
    </motion.header>
  )
}
