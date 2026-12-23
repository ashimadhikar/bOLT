'use client'

import { MotionConfig } from 'motion/react'
import { Toaster } from 'sonner'
import { StoreProvider, useStore } from '@/lib/store'

function MotionPreferences({ children }: { children: React.ReactNode }) {
  const { profile } = useStore()
  const reduce = profile.reducedMotion || !profile.interfaceMotion
  return <MotionConfig reducedMotion={reduce ? 'always' : 'user'}>{children}</MotionConfig>
}

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <StoreProvider>
      <MotionPreferences>
        {children}
        <Toaster
          theme="dark"
          position="bottom-right"
          toastOptions={{
            style: {
              background: 'rgba(13, 20, 27, 0.95)',
              border: '1px solid rgba(255,255,255,0.09)',
              color: '#f5f8fc',
              backdropFilter: 'blur(16px)',
            },
          }}
        />
      </MotionPreferences>
    </StoreProvider>
  )
}
