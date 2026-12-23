import type { Metadata } from 'next'
import { AtmosphericBackground } from '@/components/atmosphere/atmospheric-background'
import { SignInCard } from '@/components/sign-in-card'

export const metadata: Metadata = { title: 'Sign in — ORBIT' }

export default function SignInPage() {
  return (
    <>
      <AtmosphericBackground variant="hero" />
      <main className="flex min-h-dvh items-center justify-center px-4 py-12 sm:px-5 sm:py-16">
        <SignInCard />
      </main>
    </>
  )
}
