'use client'

import type { LoginPortal } from '@/lib/store'
import { LandingNav } from './landing-nav'
import { LandingFooter } from './landing-footer'
import { LandingFinalCTA } from './landing-final-cta'
import { EarlyAdopterBanner } from './early-adopter-banner'
import { HeroSection } from './hero-section'
import { ProofStrip } from './sections/proof-strip'
import { HowItWorks } from './sections/how-it-works'
import { PricingTeaser } from './sections/pricing-teaser'
import { USTrust } from './sections/us-trust'
import { CredibilityProof } from './sections/credibility-proof'
import { FAQ } from './sections/faq-section'
import { BentoFeatures } from './sections/bento-features'
import { isSignInDisabled } from '@/lib/signin-pause'
import Link from 'next/link'
import { ScrollReveal } from './animations'
import './landing-motion.css'

export interface LandingPageProps {
  onGetStarted: (type?: string) => void
  onPickPortal: (portal: LoginPortal) => void
  currency: string
}

/**
 * Family-medication homepage:
 * Banner → Nav → Hero → Proof → How it works → Features → Consumer pricing →
 * Credibility → Trust → FAQ → CTA → Footer
 * Focus: medication reminders and caregiver coordination for US families.
 */
export function LandingPage({
  onGetStarted,
  onPickPortal,
}: LandingPageProps) {
  const signInPaused = isSignInDisabled()
  return (
    <div className="min-h-dvh overflow-x-hidden bg-background text-foreground antialiased">
      {signInPaused ? (
        <div
          role="status"
          className="k-banner bg-gradient-to-r from-emerald-600 via-teal-600 to-emerald-700 px-4 py-3 text-center text-sm font-semibold text-white sm:text-base"
        >
          Founding families: join the waitlist for priority launch access — first 100 US
          families get 3 months of Family Pro free at launch.
        </div>
      ) : (
        <EarlyAdopterBanner onGetStarted={onGetStarted} />
      )}
      <LandingNav goToLogin={onPickPortal} />
      <main id="main-content">
        <HeroSection onGetStarted={onGetStarted} />
        <section aria-labelledby="what-is-kynthai-heading" className="mx-auto max-w-3xl px-4 py-8 text-center sm:py-10"><ScrollReveal y={18}>
          <h2 id="what-is-kynthai-heading" className="text-2xl font-semibold tracking-tight">
            What is Kynthai?
          </h2>
          <p data-speakable className="mt-3 text-base leading-relaxed text-muted-foreground sm:text-lg">
            Kynthai is the shared medication plan for US families. Adult children and siblings see
            the same parent medication list, dose history and missed-dose alerts, with
            prescription-scan setup and adherence reports — so the whole family works from one
            accurate record instead of group-chat fragments.
          </p>
          <p className="mt-4 text-sm text-muted-foreground">
            <Link className="font-medium text-emerald-700 underline" href="/what-is-kynthai">
              What Kynthai is — and is not
            </Link>
            {' · '}
            <Link className="font-medium text-emerald-700 underline" href="/compare">
              Compare medication apps
            </Link>
            {' · '}
            <Link
              className="font-medium text-emerald-700 underline"
              href="/learn/remote-parent-medication-management"
            >
              Managing a parent&apos;s medicines remotely
            </Link>
          </p>
          </ScrollReveal>
        </section>
        <ProofStrip />
        <HowItWorks />
        <BentoFeatures />
        <section aria-labelledby="pricing-heading" id="pricing-preview">
          <h2 id="pricing-heading" className="sr-only">
            Consumer pricing overview
          </h2>
          <PricingTeaser onGetStarted={onGetStarted} />
        </section>
        <CredibilityProof />
        <USTrust />
        <section aria-labelledby="faq-heading" id="faq">
          <h2 id="faq-heading" className="sr-only">
            Frequently asked questions
          </h2>
          <FAQ />
        </section>
        <LandingFinalCTA onGetStarted={onGetStarted} />
      </main>
      <LandingFooter />
    </div>
  )
}
