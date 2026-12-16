import { NextRequest } from 'next/server';
import { db } from '@/lib/db';
import { logAudit } from '@/lib/auth';
import { rateLimit, rateLimitProduction } from '@/lib/security';
import { requireAuthWithCsrf, jsonError, jsonOk, readJson } from '@/lib/api-helpers';
import { logger } from '@/lib/logger';
import { tierFromClaim } from '@/lib/currency';
import {
  parseBillingCycle,
  resolvePriceId,
  subscriptionsEnabled,
} from '@/lib/stripe-subscriptions';

export const dynamic = 'force-dynamic';

/**
 * POST /api/payments/subscription — new checkout (H9).
 *
 * Creates a Stripe Checkout Session in subscription mode using the
 * env-configured Price ID for tier+cycle (yearly really sends yearly).
 * Returns { url } for the browser to redirect to Stripe-hosted checkout.
 *
 * Fail-safe: when Stripe or the Price ID env var is missing, returns a
 * clear 503 naming what to configure — never a broken checkout, never a
 * silent fallback to a one-time charge or the wrong price. Tier is
 * granted only by the webhook after payment.
 *
 * Body: { tier: 'plus'|'family_pro'|'family', cycle: 'monthly'|'yearly',
 *         checkoutFounder?: boolean }
 * Founder checkout is monthly-only and requires the founder Price ID.
 */
export async function POST(req: NextRequest) {
  const limited = rateLimit(req);
  if (limited) return limited;
  const distributed = await rateLimitProduction(req);
  if (distributed) return distributed;

  const { response, user } = await requireAuthWithCsrf(req);
  if (response || !user) return response!;
  const u = user!;

  try {
    const body = await readJson<{
      tier?: string;
      type?: string;
      cycle?: string;
      billingCycle?: string;
      checkoutFounder?: boolean;
    }>(req);
    if (!body) return jsonError('Invalid JSON', 400);

    const tier = tierFromClaim(body.tier ?? body.type);
    if (!tier) return jsonError('tier must be plus or family_pro', 400);

    const founder = body.checkoutFounder === true;
    // Founder/launch pricing is monthly-only; never silently bill yearly
    // at a founder monthly price or vice versa.
    const cycle = founder ? 'monthly' : parseBillingCycle(body.cycle ?? body.billingCycle);
    if (!cycle) return jsonError('cycle must be monthly or yearly', 400);

    if (!subscriptionsEnabled()) {
      return jsonError(
        'Subscription checkout is temporarily disabled. Please try again later or contact support.',
        503,
        'STRIPE_SUBSCRIPTIONS_DISABLED',
      );
    }

    const stripeSecretKey = process.env.STRIPE_SECRET_KEY;
    if (!stripeSecretKey || !/^sk_(live|test)_[A-Za-z0-9]{24,}$/.test(stripeSecretKey)) {
      return jsonError(
        'Subscription checkout is not configured yet (Stripe secret key missing). Please contact support.',
        503,
        'STRIPE_NOT_CONFIGURED',
      );
    }

    const { priceId, missingEnv } = resolvePriceId(tier, cycle, founder);
    if (!priceId) {
      logger.warn(`Stripe price ID not configured: ${missingEnv}`);
      return jsonError(
        `Subscription checkout is not configured yet for this plan (${missingEnv} is not set). Please contact support — you have not been charged.`,
        503,
        'STRIPE_PRICE_NOT_CONFIGURED',
      );
    }

    const Stripe = (await import('stripe')).default;
    const stripe = new Stripe(stripeSecretKey);

    // Reuse the linked Stripe customer when we have one so renewals,
    // invoices, and the customer portal all attach to the same record.
    let customerId = u.stripeCustomerId ?? undefined;
    if (!customerId) {
      const customer = await stripe.customers.create({
        email: u.email,
        name: u.name ?? '',
        metadata: { userId: u.id },
      });
      customerId = customer.id;
      await db.user.update({
        where: { id: u.id },
        data: { stripeCustomerId: customerId },
      });
    }

    const origin =
      process.env.NEXT_PUBLIC_APP_URL?.replace(/\/$/, '') || req.nextUrl.origin;
    const metadata = {
      userId: u.id,
      tier,
      cycle,
      founder: founder ? 'true' : 'false',
    };

    const session = await stripe.checkout.sessions.create(
      {
        mode: 'subscription',
        customer: customerId,
        client_reference_id: u.id,
        line_items: [{ price: priceId, quantity: 1 }],
        metadata,
        subscription_data: { metadata },
        success_url: `${origin}/pricing?checkout=success&session_id={CHECKOUT_SESSION_ID}`,
        cancel_url: `${origin}/checkout?checkout=cancelled`,
        allow_promotion_codes: false,
      },
      {
        // Collapse double-clicks / retries within a 10-minute window
        // into one Checkout Session instead of parallel subscriptions.
        idempotencyKey: `sub_checkout_${u.id}_${tier}_${cycle}_${founder ? 'founder' : 'standard'}_${Math.floor(Date.now() / 600_000)}`,
      },
    );

    if (!session.url) {
      return jsonError('Could not start checkout. Please try again.', 502);
    }

    await logAudit(
      u.id,
      'subscription.checkout_started',
      `tier=${tier} cycle=${cycle} founder=${founder} session=${session.id}`,
    );
    return jsonOk({ url: session.url, sessionId: session.id, tier, cycle, founder });
  } catch (error) {
    logger.phiSafeError(error, 'payments.subscription');
    return jsonError('Could not start checkout. Please try again.', 502);
  }
}
