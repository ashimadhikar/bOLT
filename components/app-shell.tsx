'use client'

import { usePathname } from 'next/navigation'
import { AnimatePresence, motion } from 'motion/react'
import { AtmosphericBackground } from '@/components/atmosphere/atmospheric-background'
import { AppSidebar, MobileBottomBar } from '@/components/app/app-sidebar'
import { AppHeader } from '@/components/app/app-header'
import { CommandPalette } from '@/components/app/command-palette'
import { useStore } from '@/lib/store'

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname()
  const { profile } = useStore()
  const animate = profile.interfaceMotion && !profile.reducedMotion

  return (
    <>
      <AtmosphericBackground variant="app" />
      <CommandPalette />
      <AppSidebar />
      <div className="flex min-h-dvh min-w-0 flex-col px-3 pb-20 pt-2 sm:px-5 md:pb-6 md:pl-64 md:pr-6">
        <AppHeader />
        <main className="flex min-w-0 flex-1 flex-col pt-4">
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={pathname}
              initial={animate ? { opacity: 0, y: 10 } : false}
              animate={{ opacity: 1, y: 0 }}
              exit={animate ? { opacity: 0, y: -6 } : undefined}
              transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
              className="flex min-w-0 flex-1 flex-col"
            >
              {children}
            </motion.div>
          </AnimatePresence>
        </main>
      </div>
      <MobileBottomBar />
    </>
  )
}
