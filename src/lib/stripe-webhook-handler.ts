/**
 * Stripe webhook processing (H9 + Low idempotency/ordering).
 *
 * The webhook is the SOLE writer of users.subscriptionTier (checkout and
 * cancel endpoints never write it). Guarantees:
 * - Event-id idempotency: a redelivered event is a no-op.
 * - Ordering guard: an event older than the last applied for that user
 *   cannot move their tier (replayed deletion vs. re-subscription).
 * - A deleted/ended subscription only downgrades the user if it is the
 *   subscription currently on their record.
 * - Tier is granted only on proof: configured Price ID (current or
 *   founder/legacy), current amount, or legacy amount with a server-set
 *   founder claim (see stripe-subscriptions.verifiedTier).
 * - past_due keeps access during dunning; downgrade happens on
 *   subscription deletion / terminal status, i.e. at period end for
 *   cancel-at-period-end.
 *
 * Processing errors throw BEFORE the event is recorded, so the route
 * returns 500 and Stripe retries; a recorded event is never re-applied.
 */
import {
  isStaleEvent,
  subscriptionPeriodEnd,
  subscriptionPrice,
  verifiedTier,
  TIER_ENDING_STATUSES,
  TIER_KEEPING_STATUSES,
} from './stripe-subscriptions'

export interface StripeEventLike {
  id: string
  type: string
  created?: number
  data: { object: Record<string, any> }
}

export interface WebhookDeps {
  db: {
    stripeWebhookEvent: {
      findUnique: (args: any) => Promise<any>
      create: (args: any) => Promise<any>
    }
    user: {
      findUnique: (args: any) => Promise<any>
      findFirst: (args: any) => Promise<any>
      update: (args: any) => Promise<any>
    }
    payment: {
      findFirst: (args: any) => Promise<any>
      update: (args: any) => Promise<any>
    }
  }
  logAudit: (userId: string, action: string, details?: string) => Promise<void>
  env?: Record<string, string | undefined>
}

export type WebhookOutcome =
  | { status: 'processed'; action: string }
  | { status: 'duplicate' }
  | { status: 'stale' }
  | { status: 'ignored'; reason: string }

const USER_SELECT = {
  id: true,
  subscriptionTier: true,
  stripeCustomerId: true,
  stripeSubscriptionId: true,
  stripeLastEventCreated: true,
}

export async function processStripeEvent(
  event: StripeEventLike,
  deps: WebhookDeps,
): Promise<WebhookOutcome> {
  const { db } = deps
  const existing = await db.stripeWebhookEvent.findUnique({ where: { id: event.id } })
  if (existing) return { status: 'duplicate' }

  const outcome = await applyEvent(event, deps)

  // Record only after successful application. A concurrent duplicate
  // insert is fine — the other delivery already recorded it.
  try {
    await db.stripeWebhookEvent.create({
      data: { id: event.id, type: event.type, eventCreated: event.created ?? null },
    })
  } catch (error: any) {
    if (error?.code !== 'P2002' && error?.code !== '23505') throw error
  }
  return outcome
}

async function resolveUser(
  deps: WebhookDeps,
  hints: { userId?: string | null; subscriptionId?: string | null; customerId?: string | null },
): Promise<any | null> {
  const { db } = deps
  if (hints.userId) {
    const user = await db.user.findUnique({ where: { id: hints.userId }, select: USER_SELECT })
    if (user) return user
  }
  if (hints.subscriptionId) {
    const user = await db.user.findFirst({
      where: { stripeSubscriptionId: hints.subscriptionId },
      select: USER_SELECT,
    })
    if (user) return user
  }
  if (hints.customerId) {
    return db.user.findFirst({
      where: { stripeCustomerId: hints.customerId },
      select: USER_SELECT,
    })
  }
  return null
}

async function updateUser(
  deps: WebhookDeps,
  event: StripeEventLike,
  userId: string,
  data: Record<string, unknown>,
): Promise<void> {
  await deps.db.user.update({
    where: { id: userId },
    data: {
      ...data,
      stripeLastEventId: event.id,
      ...(event.created ? { stripeLastEventCreated: event.created } : {}),
    },
  })
}

function founderClaim(metadata: Record<string, any> | undefined): boolean {
  return metadata?.founder === 'true' || metadata?.legacy === 'true' || metadata?.checkoutFounder === 'true'
}

async function applyEvent(event: StripeEventLike, deps: WebhookDeps): Promise<WebhookOutcome> {
  const obj = event.data.object ?? {}
  switch (event.type) {
    case 'checkout.session.completed':
      return applyCheckoutCompleted(event, deps, obj)
    case 'customer.subscription.created':
    case 'customer.subscription.updated':
    case 'customer.subscription.deleted':
      return applySubscription(event, deps, obj)
    case 'invoice.paid':
    case 'invoice.payment_succeeded':
      return applyInvoicePaid(event, deps, obj)
    case 'invoice.payment_failed':
      return applyInvoiceFailed(event, deps, obj)
    case 'payment_intent.succeeded':
      return applyPaymentIntentSucceeded(event, deps, obj)
    case 'payment_intent.payment_failed':
      return applyPaymentIntentFailed(event, deps, obj)
    default:
      return { status: 'ignored', reason: `unhandled ${event.type}` }
  }
}

async function guardStale(
  event: StripeEventLike,
  user: any,
): Promise<WebhookOutcome | null> {
  if (isStaleEvent(event.created, user?.stripeLastEventCreated)) {
    return { status: 'stale' }
  }
  return null
}

async function applyCheckoutCompleted(
  event: StripeEventLike,
  deps: WebhookDeps,
  session: Record<string, any>,
): Promise<WebhookOutcome> {
  if (session.mode !== 'subscription') {
    return { status: 'ignored', reason: 'non-subscription checkout session' }
  }
  const user = await resolveUser(deps, {
    userId: session.metadata?.userId ?? session.client_reference_id,
    subscriptionId: typeof session.subscription === 'string' ? session.subscription : null,
    customerId: typeof session.customer === 'string' ? session.customer : null,
  })
  if (!user) return { status: 'ignored', reason: 'user not found' }
  const stale = await guardStale(event, user)
  if (stale) return stale

  const data: Record<string, unknown> = {
    ...(typeof session.customer === 'string' ? { stripeCustomerId: session.customer } : {}),
    ...(typeof session.subscription === 'string'
      ? { stripeSubscriptionId: session.subscription }
      : {}),
  }
  // Grant immediately only when Stripe says the first invoice is paid
  // and the amount proves the claimed tier; the subscription events
  // that follow set status + period end authoritatively.
  if (session.payment_status === 'paid') {
    const tier = verifiedTier({
      amountDollars: session.amount_total != null ? session.amount_total / 100 : null,
      currency: session.currency,
      claimedTier: session.metadata?.tier,
      founderClaim: founderClaim(session.metadata),
      env: deps.env,
    })
    if (tier) {
      data.subscriptionTier = tier
      data.stripeSubscriptionStatus = 'active'
      data.subscriptionCancelAtPeriodEnd = false
    }
  }
  await updateUser(deps, event, user.id, data)
  await deps.logAudit(user.id, 'subscription.checkout_completed', `session=${session.id}`)
  return { status: 'processed', action: 'checkout_completed' }
}

async function applySubscription(
  event: StripeEventLike,
  deps: WebhookDeps,
  sub: Record<string, any>,
): Promise<WebhookOutcome> {
  const user = await resolveUser(deps, {
    userId: sub.metadata?.userId,
    subscriptionId: sub.id,
    customerId: typeof sub.customer === 'string' ? sub.customer : null,
  })
  if (!user) return { status: 'ignored', reason: 'user not found' }
  const stale = await guardStale(event, user)
  if (stale) return stale

  const periodEnd = subscriptionPeriodEnd(sub)
  const base: Record<string, unknown> = {
    stripeSubscriptionId: sub.id,
    stripeSubscriptionStatus: sub.status ?? null,
    subscriptionCancelAtPeriodEnd: sub.cancel_at_period_end === true,
    ...(periodEnd ? { subscriptionCurrentPeriodEnd: periodEnd } : {}),
    ...(typeof sub.customer === 'string' ? { stripeCustomerId: sub.customer } : {}),
  }

  const deleted = event.type === 'customer.subscription.deleted'
  const ending = deleted || TIER_ENDING_STATUSES.has(sub.status)

  if (ending) {
    // Only the subscription currently on record can end the tier — an
    // old subscription's deletion must not downgrade a re-subscriber.
    const isCurrent = !user.stripeSubscriptionId || user.stripeSubscriptionId === sub.id
    if (isCurrent) {
      await updateUser(deps, event, user.id, {
        ...base,
        subscriptionTier: 'free',
        stripeSubscriptionStatus: 'canceled',
        subscriptionCancelAtPeriodEnd: false,
      })
      await deps.logAudit(user.id, 'subscription.cancelled', `subscription=${sub.id}`)
      return { status: 'processed', action: 'subscription_ended' }
    }
    await updateUser(deps, event, user.id, {
      stripeLastEventId: event.id,
    })
    return { status: 'ignored', reason: 'ended subscription is not the current one' }
  }

  if (TIER_KEEPING_STATUSES.has(sub.status)) {
    const price = subscriptionPrice(sub)
    const tier = verifiedTier({
      priceId: price.priceId,
      amountDollars: price.amountDollars,
      currency: price.currency,
      claimedTier: sub.metadata?.tier ?? priceClaimTier(sub),
      founderClaim: founderClaim(sub.metadata),
      env: deps.env,
    })
    if (!tier) {
      // Store state but grant nothing on unproven price/amount.
      await updateUser(deps, event, user.id, base)
      await deps.logAudit(user.id, 'subscription.tier_unproven', `subscription=${sub.id} status=${sub.status}`)
      return { status: 'processed', action: 'subscription_state_only' }
    }
    await updateUser(deps, event, user.id, { ...base, subscriptionTier: tier })
    await deps.logAudit(
      user.id,
      'subscription.updated',
      `tier=${tier} status=${sub.status} cancel_at_period_end=${sub.cancel_at_period_end === true}`,
    )
    return { status: 'processed', action: 'subscription_active' }
  }

  // incomplete / paused / etc.: record state, don't move the tier.
  await updateUser(deps, event, user.id, base)
  return { status: 'processed', action: 'subscription_state_only' }
}

function priceClaimTier(sub: Record<string, any>): string | null {
  return sub.items?.data?.[0]?.price?.metadata?.tier ?? null
}

async function applyInvoicePaid(
  event: StripeEventLike,
  deps: WebhookDeps,
  invoice: Record<string, any>,
): Promise<WebhookOutcome> {
  const subscriptionId =
    typeof invoice.subscription === 'string'
      ? invoice.subscription
      : invoice.parent?.subscription_details?.subscription ?? null
  const user = await resolveUser(deps, {
    userId: invoice.metadata?.userId,
    subscriptionId,
    customerId: typeof invoice.customer === 'string' ? invoice.customer : null,
  })
  if (!user) return { status: 'ignored', reason: 'user not found' }
  const stale = await guardStale(event, user)
  if (stale) return stale
  if (!subscriptionId) return { status: 'ignored', reason: 'invoice has no subscription' }

  const line = invoice.lines?.data?.[0]
  const price = line?.price ?? line?.pricing?.price_details
  const tier = verifiedTier({
    priceId: typeof price === 'string' ? price : price?.id ?? null,
    amountDollars: invoice.amount_paid != null ? invoice.amount_paid / 100 : null,
    currency: invoice.currency,
    claimedTier: invoice.metadata?.tier,
    founderClaim: founderClaim(invoice.metadata),
    env: deps.env,
  })
  const periodEndSeconds = line?.period?.end
  const data: Record<string, unknown> = {
    stripeSubscriptionId: subscriptionId,
    stripeSubscriptionStatus: 'active',
    ...(periodEndSeconds
      ? { subscriptionCurrentPeriodEnd: new Date(periodEndSeconds * 1000) }
      : {}),
    ...(tier ? { subscriptionTier: tier } : {}),
  }
  await updateUser(deps, event, user.id, data)
  await deps.logAudit(user.id, 'subscription.invoice_paid', `invoice=${invoice.id} tier=${tier ?? 'unchanged'}`)
  return { status: 'processed', action: 'invoice_paid' }
}

async function applyInvoiceFailed(
  event: StripeEventLike,
  deps: WebhookDeps,
  invoice: Record<string, any>,
): Promise<WebhookOutcome> {
  const subscriptionId = typeof invoice.subscription === 'string' ? invoice.subscription : null
  const user = await resolveUser(deps, {
    userId: invoice.metadata?.userId,
    subscriptionId,
    customerId: typeof invoice.customer === 'string' ? invoice.customer : null,
  })
  if (!user) return { status: 'ignored', reason: 'user not found' }
  const stale = await guardStale(event, user)
  if (stale) return stale
  // Dunning: keep the tier until Stripe ends the subscription.
  await updateUser(deps, event, user.id, { stripeSubscriptionStatus: 'past_due' })
  await deps.logAudit(user.id, 'subscription.payment_failed', `invoice=${invoice.id}`)
  return { status: 'processed', action: 'invoice_payment_failed' }
}

/** Legacy one-time PaymentIntent path — kept working for existing flows. */
async function applyPaymentIntentSucceeded(
  event: StripeEventLike,
  deps: WebhookDeps,
  intent: Record<string, any>,
): Promise<WebhookOutcome> {
  const userId = intent.metadata?.userId
  if (!userId) return { status: 'ignored', reason: 'missing userId metadata' }
  const user = await resolveUser(deps, { userId })
  if (!user) return { status: 'ignored', reason: 'user not found' }
  const stale = await guardStale(event, user)
  if (stale) return stale

  const payment = await deps.db.payment.findFirst({
    where: { providerRef: intent.id, userId },
    orderBy: { createdAt: 'desc' },
  })
  if (payment && payment.status !== 'succeeded') {
    await deps.db.payment.update({
      where: { id: payment.id },
      data: {
        status: 'succeeded',
        provider: 'stripe',
        amount: intent.amount / 100,
        currency: String(intent.currency || 'usd').toUpperCase(),
      },
    })
  }

  const tier = verifiedTier({
    amountDollars: intent.amount != null ? intent.amount / 100 : null,
    currency: intent.currency,
    claimedTier: intent.metadata?.tier,
    founderClaim: founderClaim(intent.metadata),
    env: deps.env,
  })
  if (!tier) {
    await deps.logAudit(
      userId,
      'payment.tier_mismatch',
      `payment=${payment?.id ?? 'none'} amount=${intent.amount / 100} currency=${intent.currency}`,
    )
    return { status: 'processed', action: 'payment_tier_unproven' }
  }
  await updateUser(deps, event, userId, { subscriptionTier: tier })
  await deps.logAudit(
    userId,
    'payment.succeeded',
    `payment=${payment?.id ?? 'none'} amount=${intent.amount / 100} tier=${tier}`,
  )
  return { status: 'processed', action: 'payment_succeeded' }
}

async function applyPaymentIntentFailed(
  event: StripeEventLike,
  deps: WebhookDeps,
  intent: Record<string, any>,
): Promise<WebhookOutcome> {
  const userId = intent.metadata?.userId
  if (!userId) return { status: 'ignored', reason: 'missing userId metadata' }
  const payment = await deps.db.payment.findFirst({
    where: { providerRef: intent.id, userId },
    orderBy: { createdAt: 'desc' },
  })
  if (payment) {
    await deps.db.payment.update({ where: { id: payment.id }, data: { status: 'failed' } })
    await deps.logAudit(userId, 'payment.failed', `payment=${payment.id}`)
  }
  return { status: 'processed', action: 'payment_failed' }
}
