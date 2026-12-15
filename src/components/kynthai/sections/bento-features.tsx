'use client';

import React from 'react';
import {
  Sparkles,
  Bell,
  Camera,
  Users,
  ScanSearch,
  AlertTriangle,
  ShieldCheck,
  ArrowRight,
} from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { ScrollReveal } from '@/components/kynthai/animations';
import { useRouter } from 'next/navigation';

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
/* Bento features — medication and caregiver coordination only         */
/* ------------------------------------------------------------------ */
export function BentoFeatures() {
  const router = useRouter();
  return (
    <section
      id="bento-features"
      className="relative isolate mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-12 lg:px-8 lg:py-20"
    >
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
            Made for family medication
          </Badge>
          <h2 className="text-3xl font-bold tracking-tight sm:text-4xl">
            Reminders, records and <span className="text-emerald-600">caregiver coordination</span>.
          </h2>
          <p className="mt-3 text-muted-foreground">
            Everything a family needs to manage a parent&apos;s medicines in one place. Optional
            doctor consultations and lab bookings, where local partners exist, live on their own
            pages.
          </p>
        </div>
      </ScrollReveal>

      <ScrollReveal delay={0.1}>
        <div className="mt-6 grid gap-2 sm:gap-4 md:grid-cols-6 lg:grid-cols-12 lg:gap-5">
          {/* AI Health Assistant */}
          <div className="md:col-span-6 lg:col-span-7">
            <div className="h-full">
              <Card className="relative h-full overflow-hidden border-emerald-500/20 bg-gradient-to-br from-emerald-500/10 via-card to-teal-500/5">
                <CardContent className="flex flex-col gap-3 p-4 sm:p-8">
                  <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-600 text-white shadow-lg shadow-emerald-600/30 sm:h-11 sm:w-11">
                    <Sparkles className="h-4 w-4 sm:h-5 sm:w-5" />
                  </div>
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-lg font-semibold sm:text-xl">AI Health Assistant</h3>
                      <span className="rounded-full border border-amber-500/40 bg-amber-500/10 px-2 py-0.5 text-[0.625rem] font-semibold uppercase tracking-wider text-amber-700 dark:text-amber-300">
                        Preview
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-muted-foreground sm:mt-1.5 sm:text-sm">
                      Ask general questions about medicines, side effects and timing. Answers are
                      general information only. They can be wrong or incomplete, and they are not a
                      diagnosis or a treatment plan. Confirm with your doctor or pharmacist.
                    </p>
                  </div>
                  <div className="mt-2 rounded-2xl border border-border/60 bg-background/70 p-4">
                    <p className="text-xs text-muted-foreground">You</p>
                    <p className="mt-0.5 text-xs sm:text-sm">Can I take this medicine with food?</p>
                    <div className="mt-2 flex items-start gap-2 sm:mt-3">
                      <Sparkles className="mt-0.5 h-3.5 w-3.5 text-emerald-600 sm:h-4 sm:w-4" />
                      <p className="text-xs sm:text-sm">
                        Some medicines are easier on the stomach with food. Always follow your
                        doctor&apos;s instructions or the label.
                      </p>
                    </div>
                  </div>
                  <p className="text-[0.6875rem] text-muted-foreground">
                    AI output can be wrong. Do not use it in an emergency. Call your local emergency
                    number instead.
                  </p>
                </CardContent>
              </Card>
            </div>
          </div>

          {/* Right column small cards */}
          <div className="grid gap-2 sm:gap-4 md:col-span-6 lg:col-span-5">
            <div className="grid grid-cols-2 gap-2 sm:gap-4">
              <SmallFeature
                icon={Bell}
                title="Smart Reminders"
                body="Dose schedules with snooze and adherence streaks."
                accent="from-emerald-500 to-emerald-600"
              />
              <SmallFeature
                icon={Users}
                title="Caregiver Alerts"
                body="Missed-dose alerts to the family members you invite."
                accent="from-teal-500 to-teal-600"
              />
              <SmallFeature
                icon={Camera}
                title="Identify a Pill"
                body="Snap a photo — AI may suggest a match. It can be wrong. Confirm with the label or a pharmacist."
                accent="from-emerald-500 to-teal-600"
              />
              <SmallFeature
                icon={ShieldCheck}
                title="Privacy Controls"
                body="Export or delete your data. We do not sell health data."
                accent="from-teal-500 to-emerald-600"
              />
            </div>
            <SmallFeature
              wide
              icon={ScanSearch}
              title="Prescription Scanning"
              body="Photograph a label and AI can suggest the medicine name, dose and schedule. You review every field before saving. AI extraction is not always accurate."
              accent="from-emerald-600 to-teal-700"
            />
          </div>

          {/* Interaction screening */}
          <div className="md:col-span-6 lg:col-span-7">
            <Card className="h-full border-amber-500/20 bg-gradient-to-br from-amber-500/10 via-card to-emerald-500/5">
              <CardContent className="flex flex-col items-start gap-3 p-4 sm:flex-row sm:items-center sm:p-8">
                <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-br from-amber-500 to-orange-600 text-white shadow-lg shadow-amber-600/30 sm:h-11 sm:w-11">
                  <AlertTriangle className="h-4 w-4 sm:h-5 sm:w-5" />
                </div>
                <div className="flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-lg font-semibold sm:text-xl">Interaction Screening</h3>
                    <span className="rounded-full border border-amber-500/40 bg-amber-500/10 px-2 py-0.5 text-[0.625rem] font-semibold uppercase tracking-wider text-amber-700 dark:text-amber-300">
                      Screening aid
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-muted-foreground sm:mt-1.5 sm:text-sm">
                    Kynthai flags some known drug, food and timing interactions based on a limited
                    list and AI output. It does not check every medicine or every interaction, and
                    it can miss risks. It is informational only, not medical advice. Ask your
                    pharmacist or doctor before you change any medicine.
                  </p>
                </div>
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
                  Hold up to 4 family member profiles in one account. Caregivers see the same
                  medication list, dose history and missed-dose alerts. No separate logins to
                  juggle.
                </p>
                <div className="mt-4 grid grid-cols-4 gap-2 sm:gap-3">
                  {['Alex', 'Jordan', 'You', 'Sam'].map((m, i) => (
                    <div key={m} className="rounded-xl border border-border/60 bg-card p-2 text-center">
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
        </div>
      </ScrollReveal>

      <div className="mt-6 flex justify-center">
        <Button
          variant="outline"
          size="ctaSecondary"
          className="group border-border/60 hover:border-emerald-500/40 hover:text-emerald-600 dark:hover:text-emerald-400 hover:shadow-md"
          onClick={() => router.push('/features')}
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
