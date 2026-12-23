'use client'

import { motion } from 'motion/react'

const ease = [0.22, 1, 0.36, 1] as const

const ecosystemNames = ['GITHUB', 'LOVABLE', 'BOLT', 'GMAIL', 'SUPABASE', 'ORBIT']

export function EcosystemShowcase() {
  return (
    <section aria-label="Ecosystem" className="px-4 pb-24 pt-4 sm:px-6 sm:pb-28">
      <motion.div
        initial={{ opacity: 0, y: 18 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, margin: '-80px' }}
        transition={{ duration: 0.7, ease }}
        className="mx-auto flex w-full max-w-5xl flex-col gap-3 md:flex-row md:items-stretch md:gap-0"
      >
        {/* Left: Transparent long HUD frame with running text only (no logos) */}
        <div className="relative flex min-w-0 flex-1 items-center rounded-xl border border-white/25 bg-transparent px-4 py-4 md:rounded-r-none md:border-r-0">
          {/* Embedded top-left label */}
          <span className="absolute -top-2 left-4 bg-transparent px-1.5 font-mono text-[10px] font-semibold uppercase tracking-[0.24em] text-cyan/90 drop-shadow-[0_1px_6px_rgba(0,0,0,0.9)]">
            ECOSYSTEM
          </span>

          <div
            className="w-full overflow-hidden py-1"
            style={{
              maskImage: 'linear-gradient(90deg, transparent 0%, #000 10%, #000 90%, transparent 100%)',
              WebkitMaskImage: 'linear-gradient(90deg, transparent 0%, #000 10%, #000 90%, transparent 100%)',
            }}
          >
            <div className="flex w-max items-center gap-12" style={{ animation: 'orbit-marquee 20s linear infinite' }}>
              {[...ecosystemNames, ...ecosystemNames].map((name, idx) => (
                <span
                  key={`${name}-${idx}`}
                  className="shrink-0 text-sm font-semibold tracking-[0.28em] text-foreground/90 sm:text-base"
                  style={{ fontFamily: 'var(--font-display)' }}
                >
                  {name}
                </span>
              ))}
            </div>
          </div>
        </div>

        {/* Right: Chamfered transparent NETWORKS frame */}
        <div className="relative shrink-0">
          <div
            className="flex h-full flex-col justify-center gap-2 border border-white/28 bg-transparent px-5 py-3.5"
            style={{
              clipPath: 'polygon(12px 0%, 56% 0%, 62% 10%, 96% 10%, 100% 22%, 100% 84%, 96% 100%, 6px 100%, 0% 86%, 0% 18%)',
            }}
          >
            <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.24em] text-cyan/90">
              NETWORKS
            </span>
            <div className="flex flex-wrap items-center gap-3 font-mono text-[11px] tracking-wider text-foreground/90">
              <span className="inline-flex items-center gap-1.5">
                <span className="relative flex size-1.5">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
                  <span className="relative inline-flex size-1.5 rounded-full bg-emerald-400" />
                </span>
                LIVE
              </span>
              <span className="text-white/25">|</span>
              <span>4 ACCOUNTS</span>
              <span className="text-white/25">|</span>
              <span className="text-sky-200">DAILY SYNC</span>
            </div>
          </div>
          {/* Crisp SVG outline matching the chamfered HUD shape */}
          <svg
            aria-hidden="true"
            viewBox="0 0 300 72"
            preserveAspectRatio="none"
            className="pointer-events-none absolute inset-0 h-full w-full"
          >
            <polygon
              points="12,1 168,1 184,8 288,8 299,18 299,60 288,71 8,71 1,61 1,14"
              fill="none"
              stroke="rgba(255,255,255,0.34)"
              strokeWidth="1.2"
              vectorEffect="non-scaling-stroke"
            />
          </svg>
        </div>
      </motion.div>
    </section>
  )
}
