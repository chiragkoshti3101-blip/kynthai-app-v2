'use client';

import * as React from 'react';
import { ContactEmail, ContactEmailText } from '@/components/kynthai/contact-email';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Sparkles,
  Heart,
  Users,
  Stethoscope,
  Microscope,
  ShieldCheck,
  Zap,
  Calculator,
  Banknote,
  Trophy,
  Info,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Switch } from '@/components/ui/switch';
import { Separator } from '@/components/ui/separator';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { EarlyAdopterCard } from './early-adopter-card';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { useAppStore } from '@/lib/store';
import { cn } from '@/lib/utils';
import { KynthaiBrand } from './logo';
import { Reveal, StaggerGroup, StaggerItem, Magnetic } from './animations';
import { useRouter } from 'next/navigation';
import {
  DOCTOR_BASE_FEE_PCT,
  LAB_BASE_FEE_PCT,
  LOYALTY_TIERS,
  type LoyaltyTier,
  effectiveFeePct,
  platformFee,
  partnerKeeps,
  PAYOUT_POLICY,
} from '@/lib/commission';
import { type Currency, CURRENCIES, PRICING, formatPrice, yearlySavingsPct, DOCTOR_MONTHLY_LABEL, DOCTOR_YEARLY_LABEL } from '@/lib/currency';
import { isSignInDisabled } from '@/lib/signin-pause';

type BillingCycle = 'monthly' | 'yearly';

interface Tier {
  id: 'free' | 'plus' | 'family_pro' | 'professional' | 'enterprise';
  name: string;
  tagline: string;
  icon: React.ComponentType<{ className?: string }>;
  accent: string;
  cta: string;
  featured?: boolean;
  commissionOnly?: boolean;
  enterprise?: boolean;
  features: string[];
}

/** Consumer plans only. Doctor, lab and employer offerings are rendered separately below. */
const TIERS: Tier[] = [
  {
    id: 'free',
    name: 'Free',
    tagline: 'Try family medication reminders at no cost',
    icon: Check,
    accent: 'from-emerald-500 to-emerald-600',
    cta: 'Start Free',
    features: [
      '1 member profile',
      'Up to 10 medications',
      'Smart medication reminders',
      '3 AI chats per day (preview)',
      'Missed-dose alert to 1 caregiver',
      'Interaction screening (informational)',
    ],
  },
  {
    id: 'plus',
    name: 'Plus',
    tagline: 'More capacity for one person',
    icon: Sparkles,
    accent: 'from-emerald-500 to-teal-600',
    cta: 'Get Plus',
    featured: true,
    features: [
      '1 member profile',
      'Unlimited medications',
      'AI Health Chat, 300/month fair use (preview)',
      'Missed-dose alerts to 1 caregiver',
      'Prescription scanning + pill ID, 30/month fair use (verify every field)',
      'Interaction screening (informational; can miss risks)',
      'AI medicine search, 30/month fair use',
      'Weekly adherence summary',
      'Priority support (24h response)',
      'No ads, ever',
    ],
  },
  {
    id: 'family_pro',
    name: 'Family Pro',
    tagline: 'Every family member. One dashboard.',
    icon: Users,
    accent: 'from-teal-500 to-emerald-600',
    cta: 'Get Family Pro',
    features: [
      'Up to 4 member profiles',
      'Everything in Plus, pooled fair use (AI chat 600/mo, scan+pill 60/mo, AI search 60/mo)',
      'Caregiver dashboard & missed-dose alerts to unlimited caregivers',
      'Caretaker coordination for siblings and family',
      'Family adherence reports',
      'SOS emergency alerts',
      'Family AI insights (preview)',
      'Dedicated family support line',
    ],
  },
];

export function PricingPage() {
  const { setScreen, setCheckoutTier, setCheckoutCycle, setCheckoutFounder, currency } = useAppStore();
  const router = useRouter();
  const [cycle, setCycle] = React.useState<BillingCycle>('yearly');
  const signInPaused = isSignInDisabled();

  // Global launch — pricing supports the selected currency.

  // Get dynamic prices for the selected currency — fallback to USD if unsupported
  const safeCurrency = PRICING[currency] ? currency : 'USD';
  const plusPrice = PRICING[safeCurrency].plus;
  const familyProPrice = PRICING[safeCurrency].family_pro;
  const savingsPlus = yearlySavingsPct(safeCurrency, 'plus');
  const savingsFamily = yearlySavingsPct(safeCurrency, 'family_pro');
  const savingsLabel = Math.min(savingsPlus, savingsFamily);

  function startCheckout(tier: 'plus' | 'family_pro', founder = false) {
    setCheckoutTier(tier);
    // H9: the selected billing cycle must reach checkout — yearly
    // previously always became a monthly charge. Founder is monthly-only.
    setCheckoutCycle(founder ? 'monthly' : cycle);
    setCheckoutFounder(founder);
    router.push('/checkout');
  }

  /** Resolve the price for a tier given the current billing cycle + currency. */
  function tierPrice(tierId: string): number | null {
    if (tierId === 'free') return 0;
    if (tierId === 'plus') return cycle === 'monthly' ? plusPrice.monthly : plusPrice.yearly;
    if (tierId === 'family_pro')
      return cycle === 'monthly' ? familyProPrice.monthly : familyProPrice.yearly;
    return null; // professional / enterprise
  }

  /** Monthly and annual prices together, so both are visible without toggling. */
  function bothPricesLabel(tierId: string): string {
    if (tierId === 'plus')
      return `${formatPrice(plusPrice.monthly, currency)}/mo or ${formatPrice(plusPrice.yearly, currency)}/yr`;
    if (tierId === 'family_pro')
      return `${formatPrice(familyProPrice.monthly, currency)}/mo or ${formatPrice(familyProPrice.yearly, currency)}/yr`;
    return '';
  }

  /** Subtle USD subtitle, e.g. "<price>/mo · cancel anytime". */
  function inrSubtitle(tierId: string, billingCycle: 'monthly' | 'yearly'): string {
    const price = tierPrice(tierId) ?? 0;
    if (billingCycle === 'yearly') {
      return `${formatPrice(price, currency)}/year · cancel anytime`;
    }
    return `${formatPrice(price, currency)}/mo · cancel anytime`;
  }

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="sticky top-0 z-40 border-b border-border/60 bg-background/80 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <button
            onClick={() => router.push('/')}
            aria-label="Back to home"
            className="inline-flex min-h-11 min-w-11 items-center gap-2 rounded-md p-2 -m-2 text-sm text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="h-4 w-4" />
            <span className="hidden sm:inline">Back</span>
          </button>
          <KynthaiBrand />
          <div className="flex items-center gap-2">
            <Button
              size="sm"
              onClick={() => router.push(signInPaused ? '/#founding-waitlist' : '/login')}
              className="min-h-11 bg-gradient-to-r from-emerald-500 to-teal-600 text-white"
            >
              {signInPaused ? 'Join founding waitlist' : 'Sign in'}
            </Button>
          </div>
        </div>
      </header>

      <main id="main-content">
      {/* Hero */}
      <section className="relative overflow-hidden">
        <div className="pointer-events-none absolute inset-0 -z-10" aria-hidden>
          <div
            className="absolute -top-40 left-1/2 h-[36rem] w-[36rem] -translate-x-1/2 rounded-full opacity-40 blur-3xl"
            style={{
              background: 'radial-gradient(closest-side, rgba(16,185,129,0.35), transparent 70%)',
            }}
          />
        </div>

        <div className="mx-auto max-w-3xl px-4 py-12 text-center sm:px-6 lg:px-8 lg:py-16">
          <Reveal>
            <Badge
              variant="secondary"
              className="mb-4 border-emerald-500/20 bg-emerald-500/10 text-emerald-800 dark:text-emerald-300"
            >
              <Zap className="h-3 w-3" />
              Simple, transparent pricing
            </Badge>
            <h1 className="text-balance text-3xl font-bold tracking-tight sm:text-4xl lg:text-5xl">
              Consumer pricing for family medication
            </h1>
            <p className="mt-4 text-pretty text-sm text-muted-foreground sm:text-base">
              {signInPaused
                ? 'Join the founding waitlist for priority launch access. Launch pricing is below, monthly and annual on each plan — nothing is charged today. These are consumer plans for families. Doctor, lab and employer offerings are separate and listed further down.'
                : 'Start free, upgrade when you need more. Cancel anytime. These are consumer plans for families. Doctor, lab and employer offerings are separate and listed further down.'}
            </p>
          </Reveal>

          {/* Billing toggle */}
          <Reveal delay={0.1}>
            <div className="mt-8 inline-flex items-center gap-2 sm:gap-3 rounded-full border border-border bg-muted/40 p-1.5 pl-3 sm:pl-4">
              <span
                className={cn(
                  'text-xs sm:text-sm font-medium transition-colors',
                  cycle === 'yearly' ? 'text-foreground' : 'text-muted-foreground'
                )}
              >
                Monthly
              </span>
              <Switch
                checked={cycle === 'yearly'}
                onCheckedChange={c => setCycle(c ? 'yearly' : 'monthly')}
                aria-label="Toggle yearly billing"
              />
              <span
                className={cn(
                  'text-xs sm:text-sm font-medium transition-colors',
                  cycle === 'yearly' ? 'text-foreground' : 'text-muted-foreground'
                )}
              >
                Yearly
              </span>
              <Badge className="mr-1 bg-gradient-to-r from-emerald-500 to-teal-600 text-white">
                Save ~{savingsLabel}%
              </Badge>
            </div>
          </Reveal>
        </div>
      </section>

      {/* Tax note */}
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <p className="text-center text-xs text-muted-foreground">
          {signInPaused
            ? 'Prices are shown in the selected currency. Taxes or local charges (where applicable) will be shown at checkout after launch. Consumer plans do not include '
            : 'Prices are shown in the selected currency. Taxes or local charges (where applicable) are shown at checkout. Consumer plans do not include '}
          doctor consultations or lab tests. Those services are billed separately by the doctor or lab.
        </p>
      </div>

      {/* Early Adopter Card */}
      <section className="mx-auto max-w-3xl px-4 pb-8 sm:px-6 lg:px-8">
        <EarlyAdopterCard
          onSelect={type => startCheckout(type === 'family' ? 'family_pro' : 'plus', true)}
        />
      </section>

      {/* Consumer tiers */}
      <section className="mx-auto max-w-7xl px-4 pb-12 sm:px-6 lg:px-8">
        <div className="mb-5 text-center">
          <Badge variant="secondary" className="mb-2 border-emerald-500/20 bg-emerald-500/10 text-emerald-800 dark:text-emerald-300">
            For families
          </Badge>
          <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">Consumer plans</h2>
          <p className="mt-2 text-sm text-muted-foreground">
            Medication reminders and caregiver coordination for one person or up to four family members.
          </p>
        </div>
        <StaggerGroup className="grid gap-5 sm:gap-6 md:grid-cols-3">
          {TIERS.map(tier => (
            <StaggerItem key={tier.id}>
              <Card
                className={cn(
                  'relative flex h-full flex-col overflow-hidden transition-all',
                  tier.featured
                    ? 'border-emerald-500/40 shadow-xl shadow-emerald-600/10'
                    : 'hover:border-emerald-500/30'
                )}
              >
                {tier.featured && (
                  <div className="absolute left-1/2 top-0 -translate-x-1/2">
                    <div className="-mt-3 rounded-lg bg-gradient-to-r from-emerald-500 to-teal-600 px-3.5 py-1 text-[0.625rem] font-semibold uppercase tracking-wider text-white shadow-md">
                      Most popular
                    </div>
                  </div>
                )}
                <CardContent className="flex flex-1 flex-col p-5 sm:p-6">
                  <div
                    className={cn(
                      'flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br text-white shadow',
                      tier.accent
                    )}
                  >
                    <tier.icon className="h-5 w-5" />
                  </div>

                  <h3 className="mt-4 text-lg font-semibold">{tier.name}</h3>
                  <p className="mt-1 text-xs text-muted-foreground">{tier.tagline}</p>

                  <div className="mt-5 flex items-baseline gap-1">
                    {tier.enterprise ? (
                      <span className="text-3xl font-bold">Custom</span>
                    ) : tier.commissionOnly ? (
                      <span className="text-3xl font-bold">
                        {DOCTOR_BASE_FEE_PCT}%
                        <span className="text-base font-medium text-muted-foreground">
                          /{LAB_BASE_FEE_PCT}%
                        </span>
                      </span>
                    ) : (
                      <>
                        <span className="text-4xl font-bold">
                          {formatPrice(tierPrice(tier.id) ?? 0, currency)}
                        </span>
                        <span className="text-sm text-muted-foreground">
                          {tier.id === 'free' ? '/mo' : cycle === 'monthly' ? '/mo' : '/yr'}
                        </span>
                      </>
                    )}
                  </div>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {tier.enterprise
                      ? `Starting at $9/employee/mo · min 50 employees`
                      : tier.commissionOnly
                        ? `Platform fee · doctor / lab · no monthly fee`
                        : tier.id === 'free'
                        ? signInPaused
                          ? '$0/mo or $0/yr · no payment required · join the founding waitlist'
                          : 'No payment required'
                        : signInPaused
                          ? `${bothPricesLabel(tier.id)} at launch · nothing charged today`
                          : cycle === 'yearly'
                            ? `${bothPricesLabel(tier.id)} · charged ${formatPrice(tierPrice(tier.id) ?? 0, currency)} today · renews annually · cancel anytime`
                            : `${bothPricesLabel(tier.id)} · billed monthly · cancel anytime`}
                  </p>

                  <Separator className="my-5" />

                  <ul className="flex-1 space-y-2.5">
                    {tier.features.map(f => (
                      <li key={f} className="flex items-start gap-2 text-sm">
                        <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
                        <span className="text-muted-foreground">{f}</span>
                      </li>
                    ))}
                  </ul>

                  <div className="mt-6">
                    {tier.id === 'free' &&
                      (signInPaused ? (
                        <Button variant="outline" className="min-h-11 w-full" asChild>
                          <a href="/#founding-waitlist">Join founding waitlist</a>
                        </Button>
                      ) : (
                        <Button
                          variant="outline"
                          className="min-h-11 w-full"
                          onClick={() => router.push('/login')}
                        >
                          {tier.cta}
                        </Button>
                      ))}
                    {(tier.id === 'plus' || tier.id === 'family_pro') && (
                      <Magnetic strength={0.2}>
                        {signInPaused ? (
                          <Button
                            className={cn(
                              'min-h-11 w-full gap-2',
                              tier.featured
                                ? 'bg-gradient-to-r from-emerald-500 to-teal-600 text-white shadow-lg shadow-emerald-600/25'
                                : ''
                            )}
                            variant={tier.featured ? 'default' : 'outline'}
                            asChild
                          >
                            <a href="/#founding-waitlist">
                              Join founding waitlist
                              <ArrowRight className="h-4 w-4" />
                            </a>
                          </Button>
                        ) : (
                          <Button
                            className={cn(
                              'min-h-11 w-full gap-2',
                              tier.featured
                                ? 'bg-gradient-to-r from-emerald-500 to-teal-600 text-white shadow-lg shadow-emerald-600/25'
                                : ''
                            )}
                            variant={tier.featured ? 'default' : 'outline'}
                            onClick={() => startCheckout(tier.id as 'plus' | 'family_pro')}
                          >
                            {tier.cta}
                            <ArrowRight className="h-4 w-4" />
                          </Button>
                        )}
                      </Magnetic>
                    )}
                    {tier.commissionOnly && !tier.enterprise && (
                      <Button
                        variant="outline"
                        className="min-h-11 w-full"
                        onClick={() => router.push('/login')}
                      >
                        {tier.cta}
                      </Button>
                    )}
                    {tier.enterprise && (
                      <Button
                        className="w-full gap-2 bg-gradient-to-r from-teal-500 to-emerald-700 text-white"
                        onClick={() =>
                          (window.location.href =
                            'mailto:enterprise@kynthai.app?subject=Enterprise%20Inquiry&body=Company%20name%3A%0AEmployee%20count%3A%0AContact%20name%3A%0AContact%20email%3A')
                        }
                      >
                        {tier.cta}
                        <ArrowRight className="h-4 w-4" />
                      </Button>
                    )}
                  </div>
                </CardContent>
              </Card>
            </StaggerItem>
          ))}
        </StaggerGroup>

        {/* Separate partner offering: doctors and labs */}
        <div id="doctors-labs" className="mt-16 border-t border-border/60 pt-10">
          <div className="mb-5 text-center">
            <Badge variant="secondary" className="mb-2 border-teal-500/20 bg-teal-500/10 text-teal-800 dark:text-teal-300">
              For doctors and labs
            </Badge>
            <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">Partner offerings</h2>
            <p className="mt-2 text-sm text-muted-foreground">
              These are not consumer plans. Doctors and labs pay no monthly fee for the base listing — only the platform fee shown below.
            </p>
          </div>
        <Card className="mb-6 border-teal-500/20 bg-gradient-to-br from-teal-500/5 via-card to-emerald-500/5">
          <CardContent className="p-5 sm:p-6">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
              <div className="flex items-start gap-4">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-teal-500 to-teal-700 text-white">
                  <Stethoscope className="h-5 w-5" />
                </div>
                <div className="min-w-0">
                  <h3 className="text-base font-semibold">Professional — doctors &amp; labs</h3>
                  <p className="mt-1 text-xs text-muted-foreground">
                    No monthly fee. Pay only the platform fee on each fulfilled order. Consumer plans
                    do not cover partner services.
                  </p>
                  <ul className="mt-3 grid gap-1.5 sm:grid-cols-2 text-xs text-muted-foreground">
                    <li className="flex items-start gap-2">
                      <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
                      Doctors: {DOCTOR_BASE_FEE_PCT}% fee · you keep {100 - DOCTOR_BASE_FEE_PCT}%
                    </li>
                    <li className="flex items-start gap-2">
                      <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
                      Labs: {LAB_BASE_FEE_PCT}% fee · you keep {100 - LAB_BASE_FEE_PCT}%
                    </li>
                    <li className="flex items-start gap-2">
                      <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
                      Loyalty discounts up to 5% off
                    </li>
                    <li className="flex items-start gap-2">
                      <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
                      Verified profile badge
                    </li>
                    <li className="flex items-start gap-2">
                      <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
                      Digital prescriptions with invite links
                    </li>
                    <li className="flex items-start gap-2">
                      <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
                      Patient adherence tracking dashboard
                    </li>
                    <li className="flex items-start gap-2">
                      <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
                      Video consultation support
                    </li>
                    <li className="flex items-start gap-2">
                      <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
                      Payouts {PAYOUT_POLICY.cadence} · min ${PAYOUT_POLICY.minPayoutUsd}
                    </li>
                  </ul>
                </div>
              </div>
              <div className="shrink-0 text-right">
                <div className="text-3xl font-bold">
                  {DOCTOR_BASE_FEE_PCT}%<span className="text-base font-medium text-muted-foreground">/{LAB_BASE_FEE_PCT}%</span>
                </div>
                <p className="text-xs text-muted-foreground">doctor / lab platform fee</p>
                <Button
                  variant="outline"
                  className="mt-3 min-h-11"
                  onClick={() => router.push('/login')}
                >
                  Apply to join
                  <ArrowRight className="ml-1 h-4 w-4" />
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>

        <Reveal>
          <Card className="mt-6 border-amber-500/30 bg-gradient-to-br from-amber-500/5 via-card to-orange-500/5">
            <CardContent className="p-5 sm:p-6">
              <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                <div className="flex items-start gap-4">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-amber-500 to-orange-600 text-white">
                    <Stethoscope className="h-5 w-5" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-baseline gap-x-2">
                      <h3 className="text-base font-semibold">Doctor Pro</h3>
                      <Badge className="bg-gradient-to-r from-amber-500 to-orange-600 text-white">
                        New
                      </Badge>
                    </div>
                    <p className="mt-1 text-xs text-muted-foreground">
                      For verified doctors: unlock unlimited patients, priority placement in search,
                      advanced analytics, and a lower platform commission.
                    </p>
                    <ul className="mt-3 grid gap-1.5 sm:grid-cols-2 text-xs text-muted-foreground">
                      <li className="flex items-start gap-2">
                        <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
                        Unlimited patients (free tier caps at 5)
                      </li>
                      <li className="flex items-start gap-2">
                        <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
                        Priority placement in patient search
                      </li>
                      <li className="flex items-start gap-2">
                        <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
                        Advanced analytics dashboard
                      </li>
                      <li className="flex items-start gap-2">
                        <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
                        Lower platform commission rate
                      </li>
                    </ul>
                  </div>
                </div>
                <div className="flex shrink-0 flex-col items-end gap-2">
                  <div className="text-right">
                    <span className="text-3xl font-bold">
                      {cycle === 'yearly' ? DOCTOR_YEARLY_LABEL : DOCTOR_MONTHLY_LABEL}
                    </span>
                    <span className="text-sm text-muted-foreground">
                      {cycle === 'yearly' ? '/yr' : '/mo'}
                    </span>
                  </div>
                  <Button
                    className="gap-2 bg-gradient-to-r from-amber-500 to-orange-600 text-white"
                    onClick={() => router.push('/login')}
                  >
                    Start Pro upgrade
                    <ArrowRight className="h-4 w-4" />
                  </Button>
                  <p className="text-[0.6875rem] text-muted-foreground">
                    Verified doctors only · cancel anytime
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
        </Reveal>

        {/* Platform fee transparency cards */}
        <Reveal>
          <div className="mt-6 grid gap-3 sm:grid-cols-2">
            <Card className="border-emerald-500/20 bg-gradient-to-br from-emerald-500/10 via-card to-teal-500/5">
              <CardContent className="p-5 sm:p-6">
                <div className="flex items-start gap-4">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-500 to-teal-600 text-white">
                    <Stethoscope className="h-5 w-5" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-baseline gap-x-2">
                      <h3 className="text-sm font-semibold">
                        Doctors — {DOCTOR_BASE_FEE_PCT}% platform fee
                      </h3>
                      <span className="text-[0.6875rem] text-emerald-600 dark:text-emerald-400 font-medium">
                        keep 88%
                      </span>
                    </div>
                    <p className="text-xs text-muted-foreground mt-1">
                      Charged on every consult and medicine order routed through your practice.
                      Loyalty tier discounts reduce it by up to 5%.
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>
            <Card className="border-teal-500/20 bg-gradient-to-br from-teal-500/10 via-card to-emerald-500/5">
              <CardContent className="p-5 sm:p-6">
                <div className="flex items-start gap-4">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-teal-500 to-emerald-600 text-white">
                    <Microscope className="h-5 w-5" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-baseline gap-x-2">
                      <h3 className="text-sm font-semibold">
                        Labs — {LAB_BASE_FEE_PCT}% platform fee
                      </h3>
                      <span className="text-[0.6875rem] text-emerald-600 dark:text-emerald-400 font-medium">
                        keep 85%
                      </span>
                    </div>
                    <p className="text-xs text-muted-foreground mt-1">
                      Charged on every test booking fulfilled through Kynthai&apos;s network. Loyalty
                      tier discounts reduce it by up to 5%.
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        </Reveal>

        {/* Loyalty tier table */}
        <Reveal>
          <Card className="mt-8 overflow-hidden">
            <CardContent className="p-5 sm:p-6">
              <div className="flex items-start gap-3 mb-4">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
                  <Trophy className="h-4 w-4" />
                </span>
                <div>
                  <h3 className="text-sm font-semibold">
                    Loyalty tiers — your fee shrinks as you grow
                  </h3>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    Tier is calculated from lifetime fulfilled orders and re-evaluated every Monday.
                  </p>
                </div>
              </div>

              {/* Desktop table */}
              <div className="hidden sm:grid sm:grid-cols-4 gap-3">
                {(
                  Object.entries(LOYALTY_TIERS) as [
                    LoyaltyTier,
                    (typeof LOYALTY_TIERS)[LoyaltyTier],
                  ][]
                ).map(([name, cfg]) => {
                  const docFee = effectiveFeePct(DOCTOR_BASE_FEE_PCT, name);
                  const labFee = effectiveFeePct(LAB_BASE_FEE_PCT, name);
                  return (
                    <div
                      key={name}
                      className={cn(
                        'rounded-xl border p-3 text-center',
                        name === 'Platinum'
                          ? 'border-emerald-500/40 bg-emerald-500/5'
                          : 'border-border/60'
                      )}
                    >
                      <div className="text-2xl">
                        <span
                          className={`inline-flex h-10 w-10 items-center justify-center rounded-full bg-gradient-to-br ${cfg.tint} text-lg font-bold text-white shadow`}
                        >
                          {cfg.icon}
                        </span>
                      </div>
                      <p className="mt-1 text-sm font-semibold">{name}</p>
                      <p className="text-[0.625rem] text-muted-foreground">{cfg.min}+ orders</p>
                      <Separator className="my-2" />
                      <p className="text-[0.6875rem] text-muted-foreground">Doctor fee</p>
                      <p className="text-base font-bold text-emerald-600 dark:text-emerald-400">
                        {docFee}%
                      </p>
                      <p className="text-[0.6875rem] text-muted-foreground mt-1">Lab fee</p>
                      <p className="text-base font-bold text-emerald-600 dark:text-emerald-400">
                        {labFee}%
                      </p>
                    </div>
                  );
                })}
              </div>

              {/* Mobile collapsible list */}
              <div className="sm:hidden space-y-2">
                {(
                  Object.entries(LOYALTY_TIERS) as [
                    LoyaltyTier,
                    (typeof LOYALTY_TIERS)[LoyaltyTier],
                  ][]
                ).map(([name, cfg]) => {
                  const docFee = effectiveFeePct(DOCTOR_BASE_FEE_PCT, name);
                  const labFee = effectiveFeePct(LAB_BASE_FEE_PCT, name);
                  return (
                    <div
                      key={name}
                      className={cn(
                        'flex items-center gap-3 rounded-xl border p-3',
                        name === 'Platinum'
                          ? 'border-emerald-500/40 bg-emerald-500/5'
                          : 'border-border/60'
                      )}
                    >
                      <div className="shrink-0">
                        <span
                          className={`inline-flex h-10 w-10 items-center justify-center rounded-full bg-gradient-to-br ${cfg.tint} text-lg font-bold text-white shadow`}
                        >
                          {cfg.icon}
                        </span>
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-baseline justify-between gap-2">
                          <p className="text-sm font-semibold">{name}</p>
                          <p className="text-[0.625rem] text-muted-foreground">{cfg.min}+ orders</p>
                        </div>
                        <div className="flex items-center gap-3 mt-1 text-[0.6875rem]">
                          <span className="text-muted-foreground">
                            Doc{' '}
                            <span className="font-bold text-emerald-600 dark:text-emerald-400">
                              {docFee}%
                            </span>
                          </span>
                          <span className="text-muted-foreground">
                            Lab{' '}
                            <span className="font-bold text-emerald-600 dark:text-emerald-400">
                              {labFee}%
                            </span>
                          </span>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="mt-4 flex items-start gap-2 text-[0.6875rem] text-muted-foreground">
                <Info className="h-3.5 w-3.5 shrink-0 mt-0.5" />
                <p>
                  Example: a Gold doctor (150+ orders) pays a 13% fee instead of 15% — saving $200
                  on every $10,000 of consults.
                </p>
              </div>
            </CardContent>
          </Card>
        </Reveal>

        {/* Earnings calculator */}
        <Reveal>
          <EarningsCalculator />
        </Reveal>

        {/* Payout policy */}
        <Reveal>
          <Card className="mt-6 border-dashed">
            <CardContent className="p-5 sm:p-6">
              <div className="flex items-start gap-3">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
                  <Banknote className="h-4 w-4" />
                </span>
                <div className="flex-1 min-w-0">
                  <h3 className="text-sm font-semibold">Payout policy</h3>
                  <div className="mt-2 grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                    <div>
                      <p className="text-muted-foreground">Schedule</p>
                      <p className="font-semibold mt-0.5">
                        {PAYOUT_POLICY.cadence}
                      </p>
                    </div>
                    <div>
                      <p className="text-muted-foreground">Minimum payout</p>
                      <p className="font-semibold mt-0.5">
                        {formatPrice(PAYOUT_POLICY.minPayoutUsd, currency)} min payout
                      </p>
                    </div>
                    <div>
                      <p className="text-muted-foreground">Methods</p>
                      <p className="font-semibold mt-0.5">{PAYOUT_POLICY.methods.join(' · ')}</p>
                    </div>
                  </div>
                  <p className="mt-3 text-[0.6875rem] text-muted-foreground">
                    Refunds, chargebacks, and cancelled orders are excluded from earnings. US privacy
                    compliant with full audit trail.
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
        </Reveal>
        </div>

        {/* Separate employer offering */}
        <div id="enterprise" className="mt-16 border-t border-border/60 pt-10">
          <div className="mb-5 text-center">
            <Badge variant="secondary" className="mb-2 border-emerald-500/20 bg-emerald-500/10 text-emerald-800 dark:text-emerald-300">
              For employers
            </Badge>
            <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">Enterprise</h2>
            <p className="mt-2 text-sm text-muted-foreground">
              A separate employer offering. Not included in consumer plans.
            </p>
          </div>
          <Card className="mx-auto max-w-2xl border-emerald-500/20">
            <CardContent className="p-5 sm:p-6">
              <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                <div className="flex items-start gap-4">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-teal-500 to-emerald-700 text-white">
                    <ShieldCheck className="h-5 w-5" />
                  </div>
                  <div className="min-w-0">
                    <h3 className="text-base font-semibold">Enterprise — for employers</h3>
                    <p className="mt-1 text-xs text-muted-foreground">
                      Healthy employees. Healthier families. Starting at $9/employee/mo, minimum 50 employees.
                    </p>
                    <ul className="mt-3 grid gap-1.5 sm:grid-cols-2 text-xs text-muted-foreground">
                      <li className="flex items-start gap-2"><Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />Employee and family coverage</li>
                      <li className="flex items-start gap-2"><Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />Admin dashboard with org-wide analytics</li>
                      <li className="flex items-start gap-2"><Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />Bulk employee onboarding (CSV import)</li>
                      <li className="flex items-start gap-2"><Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />SSO (Google Workspace, Microsoft 365)</li>
                      <li className="flex items-start gap-2"><Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />Dedicated account manager</li>
                      <li className="flex items-start gap-2"><Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />Quarterly health reports for HR</li>
                    </ul>
                  </div>
                </div>
                <div className="shrink-0 text-right">
                  <div className="text-3xl font-bold">Custom</div>
                  <Button
                    className="mt-3 min-h-11 gap-2 bg-gradient-to-r from-teal-500 to-emerald-700 text-white"
                    onClick={() =>
                      (window.location.href =
                        'mailto:enterprise@kynthai.app?subject=Enterprise%20Inquiry&body=Company%20name%3A%0AEmployee%20count%3A%0AContact%20name%3A%0AContact%20email%3A')
                    }
                  >
                    Contact Sales
                    <ArrowRight className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Trust strip */}
        <Reveal>
          <div className="mt-8 flex flex-wrap items-center justify-center gap-x-4 gap-y-3 sm:gap-x-6 text-xs text-muted-foreground">
            <span className="inline-flex items-center gap-1.5">
              <ShieldCheck className="h-4 w-4 text-emerald-600" /> Privacy-first
            </span>
            <span className="inline-flex items-center gap-1.5">
              <ShieldCheck className="h-4 w-4 text-emerald-600" /> Built for connected family care
            </span>
          </div>
        </Reveal>

        {/* Refund & Cancellation policy link */}
        <div className="mt-8 border-t border-border/60 pt-5">              <p className="text-center text-[13px] text-muted-foreground">
          Questions about billing or cancellations? See our{' '}
          <a
            href="/refund-cancellation"
            className="inline-flex min-h-11 items-center inline-block rounded-md px-1 -mx-1 py-2 -my-2 text-emerald-600 underline hover:text-emerald-700"
          >
            Refund &amp; Cancellation Policy
          </a>{' '}
          for details.
        </p>
        </div>
      </section>
      </main>
    </div>
  );
}

/* ─────────────────────────────────────────────────────────────────────────────
 * Earnings Calculator — provider-facing transparent math
 * ──────────────────────────────────────────────────────────────────────────── */
function EarningsCalculator() {
  const { currency } = useAppStore();
  const [orders, setOrders] = React.useState(30);
  const [avgPrice, setAvgPrice] = React.useState(50);
  const [tier, setTier] = React.useState<LoyaltyTier>('Bronze');
  const [kind, setKind] = React.useState<'doctor' | 'lab'>('doctor');

  const feePct = kind === 'doctor'
    ? effectiveFeePct(DOCTOR_BASE_FEE_PCT, tier)
    : effectiveFeePct(LAB_BASE_FEE_PCT, tier);
  const gross = orders * avgPrice;
  const fee = platformFee(gross, feePct);
  const takeHome = partnerKeeps(gross, feePct);

  return (
    <Card className="mt-6 border-emerald-500/20 bg-gradient-to-br from-emerald-500/5 to-teal-500/5">
      <CardContent className="p-5 sm:p-6">
        <div className="flex items-start gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
            <Calculator className="h-4 w-4" />
          </div>
          <div>
            <h3 className="text-sm font-semibold">Earnings calculator</h3>
            <p className="text-xs text-muted-foreground mt-0.5">
              See what you could keep at each loyalty tier.
            </p>
          </div>
        </div>

        <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <Label className="text-xs">Partner type</Label>
            <Select value={kind} onValueChange={(v: 'doctor' | 'lab') => setKind(v)}>
              <SelectTrigger aria-label="Partner type" className="mt-1.5 min-h-11">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="doctor">Doctor</SelectItem>
                <SelectItem value="lab">Lab</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label className="text-xs">Loyalty tier</Label>
            <Select value={tier} onValueChange={(v: LoyaltyTier) => setTier(v)}>
              <SelectTrigger aria-label="Loyalty tier" className="mt-1.5 min-h-11">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {(Object.keys(LOYALTY_TIERS) as LoyaltyTier[]).map(t => (
                  <SelectItem key={t} value={t}>{t}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label htmlFor="orders" className="text-xs">Orders / month</Label>
            <Input
              id="orders"
              type="number"
              min={1}
              max={1000}
              value={orders}
              onChange={e => setOrders(Math.max(1, Math.min(1000, Number(e.target.value) || 1)))}
              className="mt-1.5 min-h-11"
            />
          </div>
          <div>
            <Label htmlFor="avg-price" className="text-xs">Average order value</Label>
            <Input
              id="avg-price"
              type="number"
              min={1}
              max={100000}
              value={avgPrice}
              onChange={e => setAvgPrice(Math.max(1, Math.min(100000, Number(e.target.value) || 1)))}
              className="mt-1.5 min-h-11"
            />
          </div>
        </div>

        <div className="mt-6 grid grid-cols-3 gap-3 rounded-xl border bg-background/80 p-4 text-center">
          <div>
            <p className="text-xs text-muted-foreground">Gross</p>
            <p className="mt-1 text-lg font-bold">{formatPrice(gross, currency)}</p>
          </div>
          <div>
            <p className="text-xs text-muted-foreground">Platform fee ({feePct}%)</p>
            <p className="mt-1 text-lg font-bold text-rose-600">-{formatPrice(fee, currency)}</p>
          </div>
          <div>
            <p className="text-xs text-muted-foreground">You keep</p>
            <p className="mt-1 text-lg font-bold text-emerald-600">{formatPrice(takeHome, currency)}</p>
          </div>
        </div>

        <div className="mt-4 flex items-start gap-2 text-[0.6875rem] text-muted-foreground">
          <Info className="h-3.5 w-3.5 shrink-0 mt-0.5" />
          <p>
            Projection only. Actual earnings depend on case mix and cancellations. Payouts are{' '}
            {PAYOUT_POLICY.cadence}; minimum {formatPrice(PAYOUT_POLICY.minPayoutUsd, currency)}.
          </p>
        </div>
      </CardContent>
    </Card>
  );
}
