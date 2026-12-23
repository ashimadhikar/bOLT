import { AtmosphericBackground } from '@/components/atmosphere/atmospheric-background'
import { SiteHeader } from '@/components/landing/site-header'
import { Hero } from '@/components/landing/hero'
import { Features } from '@/components/landing/features'

export default function LandingPage() {
  return (
    <>
      <AtmosphericBackground variant="hero" />
      <SiteHeader />
      <main>
        <Hero />
        <Features />
      </main>
    </>
  )
}
