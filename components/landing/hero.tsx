'use client'

import Link from 'next/link'
import { motion } from 'motion/react'
import { ArrowRight } from 'lucide-react'
import { AppPreview } from '@/components/landing/app-preview'
import { useStore } from '@/lib/store'

const ease = [0.22, 1, 0.36, 1] as const

function AnimatedLetters({
  text,
  baseDelay,
  letterClassName,
  animateMotion,
}: {
  text: string
  baseDelay: number
  letterClassName?: string
  animateMotion: boolean
}) {
  if (!animateMotion) {
    return <span className={letterClassName}>{text}</span>
  }
  return (
    <span aria-label={text}>
      {Array.from(text).map((char, idx) => (
        <motion.span
          key={`${idx}-${char}`}
          aria-hidden="true"
          initial={{ opacity: 0, y: 12, filter: 'blur(8px)' }}
          animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
          transition={{ duration: 0.45, delay: baseDelay + idx * 0.024, ease }}
          className={`inline-block ${letterClassName ?? ''}`}
        >
          {char === ' ' ? '\u00A0' : char}
        </motion.span>
      ))}
    </span>
  )
}

export function Hero() {
  const { profile } = useStore()
  const animateMotion = profile.interfaceMotion && !profile.reducedMotion

  const rise = (delay: number) =>
    animateMotion
      ? {
          initial: { opacity: 0, y: 20, filter: 'blur(6px)' },
          animate: { opacity: 1, y: 0, filter: 'blur(0px)' },
          transition: { duration: 0.65, delay, ease },
        }
      : {}

  return (
    <section className="relative flex min-h-dvh flex-col items-center px-5 pt-36 sm:pt-44">
      <div className="flex flex-col items-center text-center">
        <h1 className="text-balance text-5xl font-semibold leading-[1.06] tracking-[-0.035em] sm:text-7xl md:text-8xl">
          <AnimatedLetters text="Every project." baseDelay={0.35} animateMotion={animateMotion} />
          <br />
          <AnimatedLetters text="One place." baseDelay={0.72} letterClassName="text-gradient" animateMotion={animateMotion} />
        </h1>
        <motion.p {...rise(1.05)} className="mt-6 max-w-md text-pretty text-base leading-relaxed text-foreground/80 sm:text-lg">
          Your development workspace, beautifully organized.
        </motion.p>
        <motion.div {...rise(1.25)} className="mt-9">
          <Link
            href="/sign-in"
            className="orbit-cta group relative inline-flex h-12 items-center gap-2.5 overflow-hidden rounded-full px-8 text-[15px] font-semibold text-white transition-all duration-300 hover:-translate-y-0.5 active:translate-y-0 active:scale-[0.98]"
          >
            <span className="relative z-10">Get Started</span>
            <ArrowRight className="relative z-10 size-4 transition-transform duration-300 group-hover:translate-x-1" />
          </Link>
        </motion.div>
      </div>

      <motion.div
        {...(animateMotion
          ? {
              initial: { opacity: 0, y: 48 },
              animate: { opacity: 1, y: 0 },
              transition: { duration: 0.7, delay: 1.45, ease },
            }
          : {})}
        className="mt-16 w-full max-w-5xl sm:mt-20"
      >
        <AppPreview />
      </motion.div>
    </section>
  )
}
