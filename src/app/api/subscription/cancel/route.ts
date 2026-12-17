import { NextRequest } from 'next/server'
import { db } from '@/lib/db'
import { logAudit } from '@/lib/auth'
import { requireAuthWithCsrf, jsonError, jsonOk } from '@/lib/api-helpers'
import { logger } from '@/lib/logger'
import { subscriptionPeriodEnd } from '@/lib/stripe-subscriptions'
export const dynamic = 'force-dynamic'

/**
 * POST /api/subscription/cancel — cancel at period end (H9).
 *
 * Sets cancel_at_period_end on the Stripe subscription; the user keeps
 * their tier until the paid period ends, when Stripe deletes the
 * subscription and the webhook (sole tier writer) downgrades them.
 * This endpoint never writes subscriptionTier itself.
 */
export async function POST(req: NextRequest) {
  const { response, user } = await requireAuthWithCsrf(req)
  if (response || !user) return response!
  const u = user

  const stripeSecretKey = process.env.STRIPE_SECRET_KEY
  if (!stripeSecretKey || !/^sk_(live|test)_[A-Za-z0-9]{24,}$/.test(stripeSecretKey)) {
    return jsonError(
      'Billing is not configured, so there is no Stripe subscription to cancel. Please contact support.',
      503,
      'STRIPE_NOT_CONFIGURED',
    )
  }
  if (!u.stripeCustomerId && !(u as { stripeSubscriptionId?: string | null }).stripeSubscriptionId) {
    return jsonError('No active subscription found for this account.', 404, 'NO_SUBSCRIPTION')
  }

  try {
    const Stripe = (await import('stripe')).default
    const stripe = new Stripe(stripeSecretKey)

    let subscriptionId = (u as { stripeSubscriptionId?: string | null }).stripeSubscriptionId ?? null
    if (!subscriptionId && u.stripeCustomerId) {
      const subs = await stripe.subscriptions.list({
        customer: u.stripeCustomerId,
        status: 'active',
        limit: 1,
      })
      subscriptionId = subs.data[0]?.id ?? null
    }
    if (!subscriptionId) {
      // Legacy one-time-payment tier with no Stripe subscription: the
      // webhook owns tier changes, so don't downgrade here — surface it
      // for support instead of silently revoking paid access.
      await logAudit(u.id, 'subscription.cancel', 'no_stripe_subscription')
      return jsonError(
        'No active Stripe subscription found. If you paid previously, please contact support so we can close your plan correctly.',
        409,
        'NO_STRIPE_SUBSCRIPTION',
      )
    }

    const updated = await stripe.subscriptions.update(subscriptionId, {
      cancel_at_period_end: true,
    })
    const periodEnd = subscriptionPeriodEnd(updated)

    // Reflect the pending cancellation locally for display; tier and
    // status remain webhook-owned.
    await db.user.update({
      where: { id: u.id },
      data: {
        subscriptionCancelAtPeriodEnd: true,
        ...(periodEnd ? { subscriptionCurrentPeriodEnd: periodEnd } : {}),
      },
    }).catch(() => undefined)

    await logAudit(u.id, 'subscription.cancel_at_period_end', `stripe_sub=${subscriptionId}`)
    return jsonOk({
      cancelled: true,
      cancelAtPeriodEnd: true,
      currentPeriodEnd: periodEnd?.toISOString() ?? null,
      message: periodEnd
        ? `Your plan stays active until ${periodEnd.toISOString().slice(0, 10)}, then it will not renew.`
        : 'Your plan will not renew at the end of the current billing period.',
    })
  } catch (error) {
    logger.phiSafeError(error, 'subscription.cancel')
    return jsonError('Failed to cancel subscription. Please contact support.', 500, 'CANCEL_FAILED')
  }
}
