'use client';

import React from 'react';
import {
  Sparkles,
  Bell,
  Video,
  Camera,
  ShoppingBag,
  FlaskConical,
  Users,
  TrendingUp,
  ScanSearch,
  Microscope,
  Bot,
  AlertTriangle,
  Pill,
  Languages,
  Accessibility,
  ArrowRight,
} from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { ScrollReveal } from '@/components/kynthai/animations';

const AI_FEATURE_COUNT = 10;

/* ------------------------------------------------------------------ */
/* SmallFeature — reusable card for individual bento items              */
/* ------------------------------------------------------------------ */
export function SmallFeature({
  icon: Icon,
  title,
  body,
  accent,
  wide,
}: {
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  body: string;
  accent: string;
  wide?: boolean;
}) {
  const DynamicIcon = Icon;
  return (
    <div className={wide ? 'h-full' : undefined}>
      <Card className="group h-full border-border/60 bg-card/80 transition-all duration-200 hover:-translate-y-1 hover:border-emerald-500/25 hover:shadow-lg hover:shadow-emerald-900/5">
        <CardContent className={cn('p-5 sm:p-6', wide && 'flex h-full flex-col justify-between')}>
          <div
            className={cn(
              'flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br text-white shadow-md transition-transform duration-200 group-hover:scale-110',
              accent
            )}
          >
            <DynamicIcon className="h-[18px] w-[18px]" />
          </div>
          <h3 className="mt-3 text-sm font-semibold">{title}</h3>
          <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{body}</p>
        </CardContent>
      </Card>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Bento features                                                      */
/* ------------------------------------------------------------------ */
export function BentoFeatures() {
  return (
    <section
      id="bento-features"
      className="relative isolate mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-12 lg:px-8 lg:py-20"
    >
      {/* Section background accent.
          `isolate` keeps the `-z-10` layer above the page background instead of
          behind it (same trap the hero orbs were in). Stops are an eased ramp
          out to 100% so the falloff has no abrupt end once the blur is gone. */}
      <div
        className="pointer-events-none absolute inset-0 -z-10 opacity-50"
        aria-hidden="true"
        style={{
          background:
            'radial-gradient(ellipse 80% 60% at center, rgba(16,185,129,0.06) 0%, rgba(16,185,129,0.056) 15%, rgba(16,185,129,0.048) 30%, rgba(16,185,129,0.037) 45%, rgba(16,185,129,0.025) 60%, rgba(16,185,129,0.014) 75%, rgba(16,185,129,0.006) 88%, rgba(16,185,129,0) 100%)',
        }}
      />

      <ScrollReveal>
        <div className="mx-auto max-w-2xl text-center">
          <Badge
          variant="secondary"
          className="mb-4 border-emerald-500/20 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 font-medium"
        >
          Everything in one app
        </Badge>
        <h2 className="text-3xl font-bold tracking-tight sm:text-4xl">
          <span className="text-emerald-600">{AI_FEATURE_COUNT} AI features</span>, zero clutter.
        </h2>
        <p className="mt-3 text-muted-foreground">
          Organize everyday medication routines and stay connected with the people you care for. Some AI tools are in preview; availability varies.
        </p>
        </div>
      </ScrollReveal>

      <ScrollReveal delay={0.1}>
      <div className="mt-6 grid gap-2 sm:gap-4 md:grid-cols-6 lg:grid-cols-12 lg:gap-5">
        {/* Big AI chat card */}
        <div className="md:col-span-6 lg:col-span-7">
          <div className="h-full">
            <Card className="relative h-full overflow-hidden border-emerald-500/20 bg-gradient-to-br from-emerald-500/10 via-card to-teal-500/5">
              <div
                className="pointer-events-none absolute -right-20 -top-20 h-60 w-60 rounded-full opacity-40"
                style={{
                  background:
                    'radial-gradient(closest-side, rgba(16,185,129,0.5) 0%, rgba(16,185,129,0.47) 15%, rgba(16,185,129,0.40) 30%, rgba(16,185,129,0.31) 45%, rgba(16,185,129,0.21) 60%, rgba(16,185,129,0.12) 75%, rgba(16,185,129,0.05) 88%, rgba(16,185,129,0) 100%)',
                }}
              />
              <CardContent className="flex flex-col gap-3 p-4 sm:p-8">
                <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-600 text-white shadow-lg shadow-emerald-600/30 sm:h-11 sm:w-11">
                  <Sparkles className="h-4 w-4 sm:h-5 sm:w-5" />
                </div>
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-lg font-semibold sm:text-xl">AI Health Assistant</h3>
                    {/* HONESTY: this feature is coded and the API degrades with a clear
                        "temporarily unavailable" message, but no AI provider is
                        configured, so presenting it as live would be the same class of
                        over-claim as the password-reset email that was recently fixed. */}
                    <span className="rounded-full border border-amber-500/40 bg-amber-500/10 px-2 py-0.5 text-[0.625rem] font-semibold uppercase tracking-wider text-amber-700 dark:text-amber-300">
                      Preview
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-muted-foreground sm:mt-1.5 sm:text-sm">
                    Ask about medicines, side effects, interactions and timing. Get answers in plain
                    language — with text output.
                  </p>
                </div>
                <div className="mt-2 rounded-2xl border border-border/60 bg-background/70 p-4">
                  <p className="text-xs text-muted-foreground">You</p>
                  <p className="mt-0.5 text-xs sm:text-sm">Can I take this medicine with food?</p>
                  <div className="mt-2 flex items-start gap-2 sm:mt-3">
                    <Sparkles className="mt-0.5 h-3.5 w-3.5 text-emerald-600 sm:h-4 sm:w-4" />
                    <p className="text-xs sm:text-sm">
                      Some medicines are easier on the stomach when taken with food. Always follow
                      your doctor&apos;s instructions or the label.
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap gap-1.5 pt-1 sm:gap-2">
                  {['Text input', 'Text replies', 'Markdown', 'History'].map(t => (
                    <Badge
                      key={t}
                      variant="outline"
                      className="border-emerald-500/30 text-emerald-700 dark:text-emerald-300 text-[0.625rem] sm:text-xs"
                    >
                      {t}
                    </Badge>
                  ))}
                </div>
              </CardContent>
            </Card>
          </div>
        </div>

        {/* Right column small cards */}          <div className="grid gap-2 sm:gap-4 md:col-span-6 lg:col-span-5">
          <div className="grid grid-cols-2 gap-2 sm:gap-4">
            <SmallFeature
              icon={Bell}
              title="Smart Reminders"
              body="Adaptive schedules with snooze & streaks."
              accent="from-emerald-500 to-emerald-600"
            />
            <SmallFeature
              icon={Video}
              title="Video Consults"
              body="Book consultations with reviewed practitioners when available."
              accent="from-teal-500 to-teal-600"
            />
            <SmallFeature
              icon={Camera}
              title="Identify Meds"
              body="AI may suggest possible matches. Never take an unidentified pill based on AI; confirm with a pharmacist."
              accent="from-emerald-500 to-teal-600"
            />
            <SmallFeature
              icon={ShoppingBag}
              title="Medication & Refill Tracking"
              body="Track medicines and refills in one place."
              accent="from-teal-500 to-emerald-600"
            />
          </div>
          <SmallFeature
            wide
            icon={FlaskConical}
            title="Lab Tests at Home"
            body="Book lab tests when partners are available. Results can appear in your dashboard for you to share."
            accent="from-emerald-600 to-teal-700"
          />
        </div>

        {/* Interactions wide card */}
        <div className="md:col-span-6 lg:col-span-7">
          <Card className="h-full border-amber-500/20 bg-gradient-to-br from-amber-500/10 via-card to-emerald-500/5">
            <CardContent className="flex flex-col items-start gap-3 p-4 sm:flex-row sm:items-center sm:p-8">
              <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-br from-amber-500 to-orange-600 text-white shadow-lg shadow-amber-600/30 sm:h-11 sm:w-11">
                <AlertTriangle className="h-4 w-4 sm:h-5 sm:w-5" />
              </div>
              <div className="flex-1">
                <h3 className="text-lg font-semibold sm:text-xl">Drug & Food Interactions</h3>
                <p className="mt-1 text-xs text-muted-foreground sm:mt-1.5 sm:text-sm">
                  When available, interaction tools can flag possible drug or food conflicts for discussion with a pharmacist. They are not comprehensive; do not change medication based on AI output.
                </p>
              </div>
              <Badge
                variant="outline"
                className="border-amber-500/30 text-amber-700 dark:text-amber-300"
              >
                Informational
              </Badge>
            </CardContent>
          </Card>
        </div>

        <div className="md:col-span-6 lg:col-span-5">
          <Card className="h-full border-emerald-500/20">
            <CardContent className="p-4 sm:p-8">
              <div className="flex items-center gap-2 sm:gap-3">
                <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-600 sm:h-10 sm:w-10">
                  <Users className="h-4 w-4 sm:h-5 sm:w-5" />
                </div>
                <h3 className="text-base font-semibold sm:text-lg">Family Care Hub</h3>
              </div>
              <p className="mt-2 text-xs text-muted-foreground sm:mt-3 sm:text-sm">
                Family Pro supports up to four profiles and caregiver alerts for unconfirmed doses. Delivery depends on device settings and connectivity; weekly AI insights are in preview.
              </p>
                <div className="mt-4 grid grid-cols-4 gap-2 sm:gap-3">
                {['Alex', 'Jordan', 'You', 'Sam'].map((m, i) => (
                  <div
                    key={m}
                    className="rounded-xl border border-border/60 bg-card p-2 text-center"
                  >
                    <div
                      className="mx-auto flex h-8 w-8 items-center justify-center rounded-full text-[0.625rem] font-semibold text-white"
                      style={{
                        background: `linear-gradient(135deg, hsl(${160 + i * 10} 70% 45%), hsl(${175 + i * 6} 70% 40%))`,
                      }}
                    >
                      {m[0]}
                    </div>
                    <p className="mt-1 text-[0.625rem] text-muted-foreground">{m}</p>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </div>

        <div className="md:col-span-6 lg:col-span-5">
          <Card className="h-full border-emerald-500/20">
            <CardContent className="p-4 sm:p-8">
              <div className="flex items-center gap-2 sm:gap-3">
                <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-600 sm:h-10 sm:w-10">
                  <TrendingUp className="h-4 w-4 sm:h-5 sm:w-5" />
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-base font-semibold sm:text-lg">AI Health Insights</h3>
                  <span className="rounded-full border border-amber-500/40 bg-amber-500/10 px-2 py-0.5 text-[0.625rem] font-semibold uppercase tracking-wider text-amber-700 dark:text-amber-300">
                    Preview
                  </span>
                </div>
              </div>
              <p className="mt-2 text-xs text-muted-foreground sm:mt-3 sm:text-sm">
                Weekly adherence trends, strengths, concerns, and personalised recommendations.
              </p>
            </CardContent>
          </Card>
        </div>

        <div className="md:col-span-6 lg:col-span-7">
          <Card className="h-full border-emerald-500/20">
            <CardContent className="p-4 sm:p-8">
              <div className="flex items-center gap-2 sm:gap-3">
                <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-600 sm:h-10 sm:w-10">
                  <ScanSearch className="h-4 w-4 sm:h-5 sm:w-5" />
                </div>
                <h3 className="text-base font-semibold sm:text-lg">Prescription Scanner</h3>
              </div>
              <p className="mt-2 text-xs text-muted-foreground sm:mt-3 sm:text-sm">
                When scanning is available, AI can suggest medication details. Verify every name, strength, dose and instruction against the original prescription before saving.
              </p>
            </CardContent>
          </Card>
        </div>
      </div>
      </ScrollReveal>

      <div className="mt-6 flex justify-center">
        <Button
          variant="outline"
          size="ctaSecondary"
          className="group border-border/60 hover:border-emerald-500/40 hover:text-emerald-600 dark:hover:text-emerald-400 hover:shadow-md"
          onClick={() =>
            document.getElementById('bento-features')?.scrollIntoView({ behavior: 'smooth' })
          }
        >
          See all features
          <ArrowRight
            className="ml-2 h-4 w-4 transition-transform duration-200 group-hover:translate-x-1"
            aria-hidden="true"
          />
        </Button>
      </div>
    </section>
  );
}
