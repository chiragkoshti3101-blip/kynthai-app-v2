import { NextRequest } from 'next/server';
import { db } from '@/lib/db';
import { logAudit } from '@/lib/auth';
import { jsonError, jsonOk } from '@/lib/api-helpers';
import { logger } from '@/lib/logger';
import { processStripeEvent } from '@/lib/stripe-webhook-handler';
import Stripe from 'stripe';

export const dynamic = 'force-dynamic';

/**
 * Stripe webhook — sole writer of subscriptionTier (H9).
 * Signature verification here; all state transitions (idempotency,
 * ordering guard, legacy/founder proof, period-end handling) live in
 * src/lib/stripe-webhook-handler.ts where they are unit-tested.
 * A processing failure returns 500 so Stripe retries the event; the
 * event is only recorded as processed after it applies cleanly.
 */
export async function POST(req: NextRequest) {
  if (!process.env.STRIPE_SECRET_KEY || !process.env.STRIPE_WEBHOOK_SECRET) {
    return jsonError('Stripe is not configured', 503);
  }
  const stripe = new Stripe(process.env.STRIPE_SECRET_KEY, {
    apiVersion: '2026-08-26.dahlia',
  });

  const sig = req.headers.get('stripe-signature');
  const body = await req.text();

  let event: Stripe.Event;
  try {
    if (!sig) return jsonError('Missing Stripe signature', 400);
    event = stripe.webhooks.constructEvent(body, sig, process.env.STRIPE_WEBHOOK_SECRET);
  } catch (err) {
    logger.phiSafeError(err, 'stripe.webhook.verify');
    return jsonError('Invalid webhook signature', 400);
  }

  try {
    const outcome = await processStripeEvent(
      event as unknown as Parameters<typeof processStripeEvent>[0],
      {
        db,
        logAudit: async (userId, action, details) => {
          await logAudit(userId, action, details);
        },
      },
    );
    return jsonOk({ received: true, outcome: outcome.status });
  } catch (err) {
    logger.phiSafeError(err, 'stripe.webhook.process');
    return jsonError('Webhook processing failed', 500);
  }
}
