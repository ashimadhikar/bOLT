'use client'

import { useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { useStore } from '@/lib/store'

/** Sends signed-out visitors to the sign-in page; allows signed-in and demo sessions. */
export function AuthGate({ children }: { children: React.ReactNode }) {
  const router = useRouter()
  const { authStatus } = useStore()

  useEffect(() => {
    if (authStatus === 'signedOut') router.replace('/sign-in')
  }, [authStatus, router])

  if (authStatus === 'loading' || authStatus === 'signedOut') {
    return (
      <div className="flex min-h-[60dvh] items-center justify-center">
        <span className="size-6 animate-spin rounded-full border-2 border-white/10 border-t-cyan" aria-label="Loading" />
      </div>
    )
  }
  return <>{children}</>
}
