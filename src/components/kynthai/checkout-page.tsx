'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { ArrowLeft, Check, Lock, Loader2, ShieldCheck, Sparkles } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { useAppStore } from '@/lib/store';
import { useToast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';
import { logger } from '@/lib/logger';
import { KynthaiBrand } from './logo';
import { FadeIn } from './animations';
import { installGlobalCsrf } from '@/lib/client-fetch';
installGlobalCsrf();
import { PRICING, LEGACY_PRICING, formatPrice } from '@/lib/currency';

interface TierInfo {
  id: 'plus' | 'family_pro';
  name: string;
  tagline: string;
  features: string[];
}

const TIER_INFO: Record<'plus' | 'family_pro', TierInfo> = {
  plus: {
    id: 'plus',
    name: 'Plus',
    tagline: 'Unlimited AI · 1 member',
    features: [
      'Unlimited medications',
      'Unlimited AI Health Chat',
      'Drug & food interaction checks',
      'AI symptom analyzer',
      'Weekly AI insights report',
      'Priority support',
    ],
  },
  family_pro: {
    id: 'family_pro',
    name: 'Family Pro',
    tagline: 'Up to 4 members · everything in Plus',
    features: [
      'Up to 4 member profiles',
      'Everything in Plus',
      'Caretaker dashboard & live alerts',
      'Shared lab reports',
      'Family adherence leaderboard',
      'Early access to new AI features',
    ],
  },
};

/**
 * H9: checkout is a real Stripe Subscription. This page collects the
 * tier + billing cycle (yearly chosen on pricing arrives here via the
 * store and is sent to the server as yearly), then redirects to
 * Stripe-hosted Checkout. The tier is granted by the Stripe webhook
 * after payment — never by this page. If subscription checkout isn't
 * configured on the server, the API returns a clear 503 and we show it
 * instead of a broken card form.
 */
export function CheckoutPage({ tier }: { tier: 'plus' | 'family_pro' }) {
  const { currency, checkoutFounder, checkoutCycle, setCheckoutCycle, user } = useAppStore();
  const router = useRouter();
  const { toast } = useToast();
  const info = TIER_INFO[tier];

  // Founder checkout is explicitly monthly-only.
  const cycle = checkoutFounder ? 'monthly' : checkoutCycle;
  const safeCurrency = PRICING[currency] ? currency : 'USD';
  const total = checkoutFounder
    ? LEGACY_PRICING[safeCurrency][tier].monthly
    : PRICING[safeCurrency][tier][cycle];
  const renewalTotal = PRICING[safeCurrency][tier][cycle];

  const [processing, setProcessing] = React.useState(false);

  async function startSubscriptionCheckout() {
    if (!user) {
      toast({
        title: 'Sign in required',
        description: 'Please sign in first so your subscription attaches to your account.',
      });
      router.push('/login');
      return;
    }
    setProcessing(true);
    try {
      const csrfRes = await fetch('/api/auth/csrf', { credentials: 'include' });
      const csrfData = await csrfRes.json().catch(() => ({}));
      const csrf = csrfData.token || '';
      const res = await fetch('/api/payments/subscription', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(csrf ? { 'X-CSRF-Token': csrf } : {}),
        },
        credentials: 'include',
        body: JSON.stringify({ tier, cycle, checkoutFounder }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.url) {
        throw new Error(data.error || 'Checkout could not be started. Please try again.');
      }
      window.location.href = data.url;
    } catch (err) {
      logger.warn('Subscription checkout failed', err instanceof Error ? err.message : err);
      toast({
        title: 'Checkout unavailable',
        description: err instanceof Error ? err.message : 'Please try again.',
        variant: 'destructive',
      });
      setProcessing(false);
    }
  }

  return (
    <div className="min-h-screen bg-background">
      {checkoutFounder && (
        <div className="bg-emerald-500/10 border-b border-emerald-500/20 px-4 py-2 text-center text-[0.6875rem] font-medium text-emerald-700 dark:text-emerald-300">
          Launch pricing applied — monthly-only introductory rate; standard pricing begins after the launch period
        </div>
      )}
      <header className="sticky top-0 z-40 border-b border-border/60 bg-background/80 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <button
            onClick={() => router.push('/pricing')}
            className="inline-flex items-center gap-2 rounded-md p-2 -m-2 text-sm text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to pricing
          </button>
          <KynthaiBrand />
          <Badge variant="outline" className="border-emerald-500/30 text-emerald-700 dark:text-emerald-300">
            <Lock className="h-3 w-3" />
            {checkoutFounder ? 'Launch Member' : 'Secure checkout'}
          </Badge>
        </div>
      </header>

      <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
        <div className="grid gap-8 lg:grid-cols-5">
          <div className="lg:col-span-3">
            <FadeIn>
              <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">Checkout</h1>
              <p className="mt-1 text-sm text-muted-foreground">
                You&apos;re upgrading to the{' '}
                <span className="font-semibold text-foreground">{info.name}</span> plan, billed{' '}
                {cycle === 'yearly' ? 'yearly' : 'monthly'}.
              </p>
            </FadeIn>

            <Card className="mt-6 border-emerald-500/20">
              <CardContent className="space-y-5 p-6">
                {!checkoutFounder && (
                  <div className="grid grid-cols-2 gap-2" role="group" aria-label="Billing cycle">
                    {(['monthly', 'yearly'] as const).map(c => (
                      <button
                        key={c}
                        type="button"
                        aria-pressed={cycle === c}
                        onClick={() => setCheckoutCycle(c)}
                        className={cn(
                          'rounded-lg border p-3 text-left text-sm transition-colors',
                          cycle === c
                            ? 'border-emerald-500 bg-emerald-500/10 font-semibold'
                            : 'border-border text-muted-foreground hover:border-emerald-500/40',
                        )}
                      >
                        <span className="block capitalize">{c}</span>
                        <span className="block text-xs font-normal">
                          {formatPrice(PRICING[safeCurrency][tier][c], safeCurrency)}/
                          {c === 'yearly' ? 'year' : 'month'}
                        </span>
                      </button>
                    ))}
                  </div>
                )}

                <div className="flex items-start gap-3 rounded-lg border border-border p-4 text-sm text-muted-foreground">
                  <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
                  <p>
                    Payment is handled by Stripe on its secure checkout page — Kynthai never sees
                    your card number. Your subscription renews automatically{' '}
                    {cycle === 'yearly' ? 'each year' : 'each month'} until you cancel; cancelling
                    keeps your plan until the end of the paid period.
                  </p>
                </div>

                <Button
                  onClick={startSubscriptionCheckout}
                  disabled={processing}
                  className="w-full gap-2 bg-gradient-to-r from-emerald-500 to-teal-600 text-white shadow-lg shadow-emerald-600/25 hover:from-emerald-600 hover:to-teal-700"
                >
                  {processing ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" /> Redirecting to Stripe…
                    </>
                  ) : (
                    <>
                      <Lock className="h-4 w-4" /> Continue to secure checkout —{' '}
                      {formatPrice(total, safeCurrency)}/{cycle === 'yearly' ? 'year' : 'month'}
                    </>
                  )}
                </Button>
              </CardContent>
            </Card>
          </div>

          <div className="lg:col-span-2">
            <FadeIn delay={0.1}>
              <Card className="sticky top-24 border-emerald-500/20 bg-gradient-to-br from-emerald-500/5 via-card to-teal-500/5">
                <CardContent className="p-6">
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-500 to-teal-600 text-white shadow">
                      <Sparkles className="h-5 w-5" />
                    </div>
                    <div>
                      <p className="text-sm font-semibold">Kynthai {info.name}</p>
                      <p className="text-xs text-muted-foreground">{info.tagline}</p>
                    </div>
                  </div>
                  <Separator className="my-5" />
                  <dl className="space-y-2 text-sm">
                    <div className="flex items-center justify-between text-base font-semibold">
                      <dt>Plan price</dt>
                      <dd>
                        {formatPrice(total, safeCurrency)}/{cycle === 'yearly' ? 'year' : 'month'}
                      </dd>
                    </div>
                    {checkoutFounder && (
                      <div className="flex items-center justify-between pt-1 text-xs text-muted-foreground">
                        <dt>Launch rate</dt>
                        <dd>
                          Monthly-only · then {formatPrice(renewalTotal, safeCurrency)}/month
                        </dd>
                      </div>
                    )}
                    <div className="flex items-center justify-between pt-1 text-xs text-muted-foreground">
                      <dt>Renews</dt>
                      <dd>{cycle === 'yearly' ? 'Yearly' : 'Monthly'} · cancel anytime</dd>
                    </div>
                    <div className="flex items-center justify-between pt-1 text-xs text-muted-foreground">
                      <dt>Note</dt>
                      <dd>Doctor consults charged separately</dd>
                    </div>
                  </dl>
                  <Separator className="my-5" />
                  <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                    What&apos;s included
                  </p>
                  <ul className="mt-3 space-y-2">
                    {info.features.map(f => (
                      <li key={f} className="flex items-start gap-2 text-sm">
                        <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
                        <span className="text-muted-foreground">{f}</span>
                      </li>
                    ))}
                  </ul>
                </CardContent>
              </Card>
            </FadeIn>
          </div>
        </div>
      </div>
    </div>
  );
}
