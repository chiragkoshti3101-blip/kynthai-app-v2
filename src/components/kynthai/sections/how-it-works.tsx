'use client';

import React from 'react';
import { UserPlus, Pill, Bell, Users } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';

import { ScrollReveal, StaggerGroup, StaggerItem } from '@/components/kynthai/animations';
import { isSignInDisabled } from '@/lib/signin-pause';

export function HowItWorks() {
  const signInPaused = isSignInDisabled();
  const steps: Array<{
    icon: React.ComponentType<{ className?: string }>;
    title: string;
    body: string;
  }> = [
    {
      icon: UserPlus,
      title: 'Add your parent',
      body: signInPaused
        ? 'Join the founding waitlist now; at launch, create one account and add a profile for your parent. Family Pro holds up to 4 members in one place.'
        : 'Create one account and add a profile for your parent. Family Pro holds up to 4 members in one place.',
    },
    {
      icon: Pill,
      title: 'Add medicines',
      body: 'Type a medicine list or upload a prescription photo. AI can suggest the details — you review and confirm each one before it is saved.',
    },
    {
      icon: Bell,
      title: 'Get dose reminders',
      body: 'Set reminder times, mark doses as taken or skipped, and see missed doses in the caregiver dashboard.',
    },
    {
      icon: Users,
      title: 'Share the care',
      body: 'Invite a sibling or another caregiver. Everyone sees the same medication list and missed-dose alerts.',
    },
  ];

  return (
    <section id="how-it-works" className="mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-12 lg:px-8 lg:py-20">
      <ScrollReveal>
        <div className="mx-auto max-w-2xl text-center">
          <Badge
            variant="secondary"
            className="mb-4 border-emerald-500/20 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
          >
            How it works
          </Badge>
          <h2 className="text-3xl font-bold tracking-tight sm:text-4xl">
            From pill bottles to <span className="text-emerald-600">one shared plan</span>.
          </h2>
          <p className="mt-3 text-muted-foreground">
            {signInPaused
              ? 'Join the founding waitlist in your browser. Sign-in opens after founding access — no download, no technical setup.'
              : 'Sign up in a browser in under two minutes. No download, no technical setup.'}
          </p>
        </div>
      </ScrollReveal>

      <div className="pointer-events-none relative mt-6 hidden lg:block" aria-hidden="true">
        <div className="mx-auto max-w-5xl">
          <div
            className="h-px w-full bg-gradient-to-r from-transparent via-emerald-300/50 to-transparent"
            style={{ marginTop: '-3rem' }}
          />
        </div>
      </div>

      <StaggerGroup className="mt-8 grid gap-4 sm:gap-5 sm:grid-cols-2 lg:grid-cols-4 items-stretch">
        {steps.map((s, i) => (
          <StaggerItem key={s.title} className="group flex h-full">
            <Card className="k-card-lift relative flex w-full flex-col overflow-hidden border-border/60 bg-card hover:border-emerald-500/30">
              <div
                className="pointer-events-none absolute -bottom-2 -right-2 select-none text-[6.5rem] font-black leading-none text-emerald-500/[0.04]"
                aria-hidden="true"
              >
                {i + 1}
              </div>
              <div className="k-step-badge absolute right-4 top-4 flex h-8 w-8 items-center justify-center rounded-full border border-emerald-500/25 bg-emerald-500/10 text-sm font-bold text-emerald-700 dark:text-emerald-300">
                {i + 1}
              </div>
              <CardContent className="flex-1 p-6">
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-600 text-white shadow-md shadow-emerald-600/20 transition-transform duration-200 group-hover:scale-110">
                  <s.icon className="h-5 w-5" />
                </div>
                <h3 className="mt-4 text-base font-semibold">{s.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-foreground/85">{s.body}</p>
              </CardContent>
            </Card>
          </StaggerItem>
        ))}
      </StaggerGroup>
    </section>
  );
}
