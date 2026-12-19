'use client';

import React from 'react';
import { Lock, CreditCard, Users, CheckCircle, Globe, Monitor } from 'lucide-react';
import { cn } from '@/lib/utils';
import { isSignInDisabled } from '@/lib/signin-pause';
import { StaggerGroup, StaggerItem } from '@/components/kynthai/animations';

import { FAMILY_MONTHLY_LABEL, FAMILY_YEARLY_LABEL, PLUS_MONTHLY_LABEL, PLUS_YEARLY_LABEL } from '@/lib/currency';
export function ProofStrip() {
  const signInPaused = isSignInDisabled();
  const items = [
    {
      icon: Monitor,
      label: 'Web app today',
      sub: 'Open kynthai.app in your browser. No App Store or Google Play build yet.',
      accent: 'border-emerald-500/30 bg-emerald-500/5',
    },
    {
      icon: Globe,
      label: 'Built for US families',
      sub: 'Adult children coordinating medication for an aging parent.',
      accent: 'border-teal-500/30 bg-teal-500/5',
    },
    {
      icon: Users,
      label: 'Caregiver coordination',
      sub: 'Invite family members and see missed doses from one shared account.',
      accent: 'border-emerald-500/30 bg-emerald-500/5',
    },
    {
      icon: CheckCircle,
      label: signInPaused ? 'Join founding waitlist' : 'Free to start',
      sub: signInPaused
        ? 'Sign-in opens after founding access. Consumer plans only on this homepage.'
        : 'No credit card required. Consumer plans only on this homepage.',
      accent: 'border-teal-500/30 bg-teal-500/5',
    },
    {
      icon: Lock,
      label: 'Privacy-first',
      sub: 'TLS in transit · uploaded documents encrypted at rest · no sale of health data.',
      accent: 'border-emerald-500/30 bg-emerald-500/5',
    },
    {
      icon: CreditCard,
      label: 'Transparent USD pricing',
      sub: 'Plus ' + PLUS_MONTHLY_LABEL + '/mo or ' + PLUS_YEARLY_LABEL + '/yr · Family Pro ' + FAMILY_MONTHLY_LABEL + '/mo or ' + FAMILY_YEARLY_LABEL + '/yr.',
      accent: 'border-teal-500/30 bg-teal-500/5',
    },
  ];

  return (
    <section className="border-y border-border/60 bg-gradient-to-b from-background via-emerald-50/40 to-background dark:via-emerald-900/10">
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-10 lg:px-8">
        <StaggerGroup className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
          {items.map(item => (
            <StaggerItem key={item.label}>
              <div
                className={cn(
                  'k-card-lift group flex items-start gap-3 rounded-2xl border p-4',
                  'hover:-translate-y-0.5 hover:shadow-md hover:shadow-emerald-900/5',
                  item.accent
                )}
              >
                <item.icon className="h-5 w-5 shrink-0 text-emerald-600 transition-transform duration-300 group-hover:-rotate-6 group-hover:scale-110" aria-hidden />
                <div className="min-w-0">
                  <p className="text-sm font-semibold leading-snug text-foreground">{item.label}</p>
                  <p className="mt-0.5 text-[13px] text-muted-foreground leading-relaxed">{item.sub}</p>
                </div>
              </div>
            </StaggerItem>
          ))}
        </StaggerGroup>
      </div>
    </section>
  );
}
