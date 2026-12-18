'use client';

import React from 'react';
import { Button } from '@/components/ui/button';
import { HeroCarePreview } from './hero-care-preview';
import { Badge } from '@/components/ui/badge';
import { ArrowRight, ShieldCheck } from 'lucide-react';
import { isSignInDisabled } from '@/lib/signin-pause';
import { FoundingWaitlistForm } from './founding-waitlist-form';

function HeroReveal({
  children,
  className,
  delay = 0,
}: {
  children: React.ReactNode;
  delay?: number;
  y?: number;
  className?: string;
}) {
  // CSS-only staggered rise: content is never hidden (no opacity-0 first
  // paint, which flashed on iOS Safari); it eases up from a soft offset.
  // prefers-reduced-motion disables it in landing-motion.css.
  return (
    <div
      className={`k-hero-item ${className ?? ''}`}
      style={{ '--k-delay': `${delay}ms` } as React.CSSProperties}
      suppressHydrationWarning
    >
      {children}
    </div>
  );
}

function FloatingCard({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <div className={className} suppressHydrationWarning>
      {children}
    </div>
  );
}

interface HeroSectionProps {
  onGetStarted: (portal?: string) => void;
}

export function HeroSection({ onGetStarted }: HeroSectionProps) {
  const signInPaused = isSignInDisabled();
  return (
    <section className="relative isolate pl-safe pr-safe">
      <div className="pointer-events-none absolute inset-0 -z-10 overflow-hidden" aria-hidden="true">
        <div
          className="k-aurora-center absolute -top-48 left-1/2 h-[44rem] w-[44rem] -translate-x-1/2 rounded-full opacity-60"
          style={{
            background:
              'radial-gradient(closest-side, rgba(16,185,129,0.32) 0%, rgba(16,185,129,0.30) 15%, rgba(16,185,129,0.26) 30%, rgba(16,185,129,0.20) 45%, rgba(16,185,129,0.13) 60%, rgba(16,185,129,0.08) 75%, rgba(16,185,129,0.03) 88%, rgba(16,185,129,0) 100%)',
          }}
        />
        <div
          className="k-aurora absolute -top-20 -left-48 h-[26rem] w-[26rem] rounded-full opacity-40"
          style={{
            background:
              'radial-gradient(closest-side, rgba(13,148,136,0.32) 0%, rgba(13,148,136,0.30) 15%, rgba(13,148,136,0.26) 30%, rgba(13,148,136,0.20) 45%, rgba(13,148,136,0.13) 60%, rgba(13,148,136,0.08) 75%, rgba(13,148,136,0.03) 88%, rgba(13,148,136,0) 100%)',
          }}
        />
        <div
          className="k-aurora k-aurora-late absolute bottom-0 left-1/3 h-64 w-64 rounded-full opacity-35"
          style={{
            background:
              'radial-gradient(closest-side, rgba(16,185,129,0.22) 0%, rgba(16,185,129,0.21) 15%, rgba(16,185,129,0.18) 30%, rgba(16,185,129,0.14) 45%, rgba(16,185,129,0.09) 60%, rgba(16,185,129,0.05) 75%, rgba(16,185,129,0.02) 88%, rgba(16,185,129,0) 100%)',
          }}
        />
        <span className="k-pill k-pill-a" aria-hidden="true" />
        <span className="k-pill k-pill-b" aria-hidden="true" />
        <span className="k-orbit-dot k-orbit-dot-a" aria-hidden="true" />
        <span className="k-orbit-dot k-orbit-dot-b" aria-hidden="true" />
      </div>

      <div className="mx-auto grid max-w-7xl items-center gap-6 px-4 py-8 sm:px-6 lg:grid-cols-2 lg:gap-6 lg:px-8 lg:py-16">
        <div>
          <HeroReveal delay={0}>
            <Badge
              variant="secondary"
              className="mb-3 sm:mb-4 gap-1.5 border-emerald-500/35 bg-emerald-500/15 text-emerald-800 dark:text-emerald-200 font-medium text-[0.6875rem] sm:text-sm"
            >
              <ShieldCheck className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
              Web app · For US families caring for aging parents
            </Badge>
          </HeroReveal>

          <HeroReveal delay={90}>
            <h1 className="text-balance text-[2rem] leading-[1.12] font-bold tracking-tight sm:text-5xl lg:text-[3.7rem]">
              Family medication,{' '}
              <span className="k-gradient-text bg-gradient-to-r from-emerald-600 via-teal-600 to-emerald-700 bg-clip-text text-transparent whitespace-nowrap">
                coordinated.
              </span>
            </h1>
          </HeroReveal>

          <HeroReveal delay={180}>
            <p className="mt-3 text-base font-semibold sm:mt-4 sm:text-xl lg:text-2xl">
              <span className="bg-gradient-to-r from-emerald-600 to-teal-700 bg-clip-text text-transparent">
                Medication reminders and caregiver alerts
              </span>
              <span className="text-foreground"> for your aging parents.</span>
            </p>
          </HeroReveal>

          <HeroReveal delay={270}>
            <p className="mt-2 max-w-xl text-pretty text-sm leading-relaxed text-foreground/75 sm:mt-3 sm:text-base lg:text-lg">
              Built for adult children in the United States who manage a parent&apos;s medicines.
              Add each medicine, get dose reminders, and see missed doses from one shared account.
              Invite a sibling or another caregiver so the whole family stays in the loop.
            </p>
            <p className="mt-2 max-w-xl text-xs leading-relaxed text-muted-foreground sm:text-[13px]">
              Kynthai is a health management web app — not a doctor, hospital, or emergency
              service. It does not provide medical advice or diagnosis. AI features are in preview
              and give general information only.{' '}
              <a href="/medical-disclaimer" className="inline-flex min-h-11 items-center underline underline-offset-2 hover:text-foreground">
                Medical disclaimer
              </a>
              .
            </p>
          </HeroReveal>

          {signInPaused ? (
            <HeroReveal delay={380}>
              <div className="mt-6 sm:mt-8" id="founding-waitlist">
                <FoundingWaitlistForm />
              </div>
            </HeroReveal>
          ) : (
          <HeroReveal delay={480}>
            <div className="mt-6 flex w-full max-w-md flex-col gap-3 sm:mt-8 sm:max-w-none sm:flex-row sm:items-center">
              <GetStartedButton onGetStarted={onGetStarted} />
              <Button
                size="ctaSecondary"
                variant="outline"
                onClick={() => {
                  const el = document.getElementById('how-it-works');
                  if (el) el.scrollIntoView({ behavior: 'smooth' });
                }}
                className="w-full border-border/80 sm:w-auto"
              >
                See How It Works
              </Button>
            </div>
          </HeroReveal>
          )}

          <HeroReveal>
            <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-2 text-[13px] font-medium text-muted-foreground sm:mt-6 sm:gap-x-5 sm:text-sm">
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" /> Web app in your browser
              </span>
              <span className="k-dot-pulse h-1 w-1 rounded-full bg-emerald-500/60" aria-hidden />
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" /> Privacy-first
              </span>
              <span className="k-dot-pulse h-1 w-1 rounded-full bg-emerald-500/60" aria-hidden />
              {signInPaused ? (
                <>
                  <span className="font-semibold text-foreground">Founding families open</span>
                  <span className="k-dot-pulse h-1 w-1 rounded-full bg-emerald-500/60" aria-hidden />
                  <span>Sign-in opens after founding access</span>
                </>
              ) : (
                <>
                  <span className="font-semibold text-foreground">Free to start</span>
                  <span className="k-dot-pulse h-1 w-1 rounded-full bg-emerald-500/60" aria-hidden />
                  <span>No credit card required</span>
                </>
              )}
            </div>
          </HeroReveal>
        </div>

        <div className="mt-4 flex w-full min-w-0 items-center justify-center lg:mt-0">
          <HeroReveal className="w-full min-w-0" delay={220} y={28}>
            <FloatingCard className="flex w-full min-w-0 items-center justify-center">
              <HeroCarePreview />
            </FloatingCard>
          </HeroReveal>
        </div>
      </div>
    </section>
  );
}

function GetStartedButton({ onGetStarted }: { onGetStarted: (type?: string) => void }) {
  const [pending, setPending] = React.useState(false);
  if (isSignInDisabled()) {
    return (
      <Button variant="brand" size="cta" disabled className="w-full shadow-emerald-600/25 sm:w-auto">
        Coming soon — sign-in opens soon
      </Button>
    );
  }
  return (
    <Button
      variant="brand"
      size="cta"
      disabled={pending}
      onClick={() => {
        setPending(true);
        onGetStarted('patient');
        window.setTimeout(() => setPending(false), 4000);
      }}
      className="k-cta w-full shadow-emerald-600/25 sm:w-auto"
    >
      {pending ? 'Opening…' : 'Start Free'}
      <ArrowRight className={pending ? 'h-4 w-4 animate-pulse' : 'h-4 w-4'} />
    </Button>
  );
}
