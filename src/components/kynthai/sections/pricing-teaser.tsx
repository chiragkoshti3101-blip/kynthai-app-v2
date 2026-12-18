'use client';

import React from 'react';
import { Gift, Sparkles, Users, Check, ArrowRight } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { PRICING, formatPrice, yearlySavingsPct } from '@/lib/currency';
import { cn } from '@/lib/utils';
import { ScrollReveal, StaggerGroup, StaggerItem } from '@/components/kynthai/animations';
import { isSignInDisabled } from '@/lib/signin-pause';

function PricingTeaser({
  onGetStarted,
  onCheckout,
}: {
  onGetStarted: (portal?: string) => void;
  onCheckout?: (tier: 'plus' | 'family_pro') => void;
}) {
  const currency = 'USD';
  const signInPaused = isSignInDisabled();
  type Tier = {
    name: string;
    price: string;
    amount: number;
    cadence: string;
    features: string[];
    cta: string;
    onClick: () => void;
    highlight?: boolean;
    icon: React.ComponentType<{ className?: string }>;
    tierKey: 'plus' | 'family_pro';
    yearlyNote?: string;
  };
  const tiers: Tier[] = [
    {
      name: 'Free',
      price: '$0',
      amount: 0,
      cadence: 'free plan',
      features: [
        '1 member profile',
        'Up to 10 medications',
        'All dose reminders',
        '3 AI chats / day (preview)',
        'Missed-dose alert to 1 caregiver',
        'Interaction screening (informational)',
      ],
      cta: 'Start Free',
      onClick: onGetStarted,
      icon: Gift,
      tierKey: 'plus',
    },
    {
      name: 'Plus',
      price: formatPrice(PRICING[currency].plus.monthly, currency),
      amount: PRICING[currency].plus.monthly,
      cadence: '/ month',
      yearlyNote: `${formatPrice(PRICING[currency].plus.yearly, currency)}/yr (billed annually)`,
      features: [
        '1 member profile',
        'Unlimited medications',
        'Missed-dose alerts to 1 caregiver',
        'AI chat 300/mo, scan+pill 30/mo fair use (preview)',
        'Prescription scanning (AI-assisted)',
        'Interaction screening (informational)',
        'Priority support (24h response)',
      ],
      cta: 'Upgrade',
      onClick: () => (onCheckout ? onCheckout('plus') : onGetStarted()),
      highlight: true,
      icon: Sparkles,
      tierKey: 'plus',
    },
    {
      name: 'Family Pro',
      price: formatPrice(PRICING[currency].family_pro.monthly, currency),
      amount: PRICING[currency].family_pro.monthly,
      cadence: '/ month',
      yearlyNote: `${formatPrice(PRICING[currency].family_pro.yearly, currency)}/yr (billed annually)`,
      features: [
        'Up to 4 member profiles',
        'Everything in Plus for all members',
        'Caregiver dashboard & alerts to unlimited caregivers',
        'Family adherence reports',
        'SOS alerts to your contacts',
        'Dedicated family support',
      ],
      cta: 'Get Family Pro',
      onClick: () => (onCheckout ? onCheckout('family_pro') : onGetStarted()),
      icon: Users,
      tierKey: 'family_pro',
    },
  ];

  return (
    <section className="relative mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-12 lg:px-8 lg:py-20">
      <div
        className="pointer-events-none absolute inset-0 -z-10 opacity-50"
        aria-hidden="true"
        style={{
          background:
            'radial-gradient(ellipse 80% 50% at center, rgba(16,185,129,0.08) 0%, transparent 70%)',
        }}
      />

      <ScrollReveal>
        <div className="mx-auto max-w-2xl text-center">
          <Badge
            variant="secondary"
            className="mb-4 border-emerald-500/20 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 font-medium"
          >
            Consumer plans
          </Badge>
          <h2 className="text-3xl font-bold tracking-tight sm:text-4xl">
            {signInPaused ? (
              <>Founding families first. <span className="text-emerald-600">Launch pricing, no intro doubling.</span></>
            ) : (
              <>Start free. <span className="text-emerald-600">Upgrade only when you need more.</span></>
            )}
          </h2>
          <p className="mt-3 text-muted-foreground">
            {signInPaused
              ? 'Launch prices for families, in USD — monthly and annual shown on each plan. Join the founding waitlist; nothing is charged today.'
              : 'Prices for families, in USD. No credit card to start. No lock-in. Cancel anytime.'}
          </p>
        </div>
      </ScrollReveal>

      <StaggerGroup className="mx-auto mt-8 grid max-w-5xl gap-4 sm:gap-5 md:grid-cols-3 items-stretch">
        {tiers.map(t => (
          <div
            key={t.name}
            itemScope
            itemType="https://schema.org/Offer"
            className={cn('flex h-full', t.highlight ? 'md:-mt-2 md:mb-0' : '')}
          >
            <meta itemProp="name" content={t.name} />
            <meta itemProp="price" content={String(t.amount)} />
            <meta itemProp="priceCurrency" content={currency} />
            <meta itemProp="url" content="https://kynthai.app/pricing" />
            <StaggerItem className="flex h-full">
              <Card
                className={cn(
                  'k-card-lift relative flex w-full flex-col p-6 sm:p-7',
                  t.highlight
                    ? 'border-emerald-500/40 shadow-lg shadow-emerald-600/10'
                    : 'border-border/60 hover:border-emerald-500/25'
                )}
              >
                {t.highlight && (
                  <div className="absolute -top-3 left-1/2 z-10 -translate-x-1/2">
                    <Badge className="k-status-pill bg-gradient-to-r from-emerald-500 to-teal-600 text-white shadow-md shadow-emerald-700/30">
                      Most popular
                    </Badge>
                  </div>
                )}

                {t.yearlyNote && (
                  <div className="absolute -top-3 right-4 z-10">
                    <Badge
                      variant="outline"
                      className="border-emerald-500/40 bg-emerald-500/10 text-xs text-emerald-700 dark:text-emerald-300"
                    >
                      Save {yearlySavingsPct(currency, t.tierKey)}%
                    </Badge>
                  </div>
                )}

                <div className="flex items-center gap-3">
                  <div
                    className={cn(
                      'flex h-10 w-10 items-center justify-center rounded-xl text-white shadow-md',
                      t.highlight
                        ? 'bg-gradient-to-br from-emerald-500 to-teal-600'
                        : 'bg-gradient-to-br from-emerald-500/80 to-teal-600/80'
                    )}
                  >
                    <t.icon className="h-5 w-5" />
                  </div>
                  <h3 className="text-lg font-semibold">{t.name}</h3>
                </div>

                <div className="mt-5 flex items-baseline gap-1.5">
                  <span className="bg-gradient-to-br from-emerald-600 to-teal-700 bg-clip-text text-4xl font-bold text-transparent">
                    {t.price}
                  </span>
                  <span className="text-sm text-muted-foreground">{t.cadence}</span>
                </div>

                {t.yearlyNote && (
                  <p className="mt-0.5 text-[0.6875rem] font-medium text-emerald-600 dark:text-emerald-400">
                    {t.yearlyNote}
                  </p>
                )}

                <ul className="mt-5 flex-1 space-y-2.5">
                  {t.features.map(f => (
                    <li key={f} className="flex items-start gap-2 text-sm leading-snug">
                      <Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                      <span className="text-muted-foreground">{f}</span>
                    </li>
                  ))}
                </ul>

                {signInPaused ? (
                  <Button
                    asChild
                    size={t.highlight ? 'cta' : 'ctaSecondary'}
                    variant={t.highlight ? 'brand' : 'outline'}
                    className="k-cta mt-6 w-full"
                  >
                    <a href="#founding-waitlist">Join founding waitlist</a>
                  </Button>
                ) : (
                  <Button
                    onClick={t.onClick}
                    size={t.highlight ? 'cta' : 'ctaSecondary'}
                    variant={t.highlight ? 'brand' : 'outline'}
                    className="k-cta mt-6 w-full"
                  >
                    {t.cta}
                  </Button>
                )}
              </Card>
            </StaggerItem>
          </div>
        ))}
      </StaggerGroup>

      <p className="mx-auto mt-6 max-w-xl text-center text-xs text-muted-foreground">
        These are consumer plans for medication and caregiver coordination. Doctor consultations,
        lab tests and employer plans are separate offerings and do not change these prices.{' '}
        <a href="/pricing" className="inline-flex min-h-11 items-center underline hover:text-foreground">
          Compare all plans
          <ArrowRight className="ml-1 h-3 w-3" aria-hidden />
        </a>
      </p>
    </section>
  );
}

export { PricingTeaser };
