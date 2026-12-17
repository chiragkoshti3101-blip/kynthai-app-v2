import { describe, expect, it, vi } from 'vitest'
import { processStripeEvent, type StripeEventLike } from '@/lib/stripe-webhook-handler'
import { LEGACY_PRICING, PRICING } from '@/lib/currency'

function makeDeps(userOverrides: Record<string, unknown> = {}) {
  const user = {
    id: 'user-1',
    subscriptionTier: 'free',
    stripeCustomerId: 'cus_1',
    stripeSubscriptionId: null as string | null,
    stripeLastEventCreated: null as number | null,
    ...userOverrides,
  }
  const events = new Map<string, unknown>()
  const userUpdates: Array<Record<string, unknown>> = []
  const deps = {
    db: {
      stripeWebhookEvent: {
        findUnique: vi.fn(async ({ where }: any) => events.get(where.id) ?? null),
        create: vi.fn(async ({ data }: any) => {
          if (events.has(data.id)) throw Object.assign(new Error('dup'), { code: 'P2002' })
          events.set(data.id, data)
          return data
        }),
      },
      user: {
        findUnique: vi.fn(async ({ where }: any) => (where.id === user.id ? user : null)),
        findFirst: vi.fn(async ({ where }: any) => {
          if (where.stripeSubscriptionId) {
            return user.stripeSubscriptionId === where.stripeSubscriptionId ? user : null
          }
          if (where.stripeCustomerId) {
            return user.stripeCustomerId === where.stripeCustomerId ? user : null
          }
          return null
        }),
        update: vi.fn(async ({ data }: any) => {
          userUpdates.push(data)
          Object.assign(user, data)
          return user
        }),
      },
      payment: {
        findFirst: vi.fn(async () => ({ id: 'pay-1', status: 'pending' })),
        update: vi.fn(async () => ({})),
      },
    },
    logAudit: vi.fn(async () => undefined),
    env: {
      STRIPE_PRICE_PLUS_MONTHLY: 'price_plus_m',
      STRIPE_PRICE_FAMILY_YEARLY: 'price_fam_y',
      STRIPE_PRICE_FAMILY_FOUNDER_MONTHLY: 'price_fam_founder_m',
    },
  }
  return { deps: deps as any, user, userUpdates, events }
}

const subEvent = (
  id: string,
  created: number,
  sub: Record<string, unknown>,
  type = 'customer.subscription.updated',
): StripeEventLike => ({ id, type, created, data: { object: sub } })

const activeSub = (over: Record<string, unknown> = {}) => ({
  id: 'sub_1',
  customer: 'cus_1',
  status: 'active',
  cancel_at_period_end: false,
  current_period_end: 1_800_000_000,
  metadata: { userId: 'user-1', tier: 'family_pro', cycle: 'yearly' },
  items: {
    data: [
      {
        price: {
          id: 'price_fam_y',
          unit_amount: Math.round(PRICING.USD.family_pro.yearly * 100),
          currency: 'usd',
        },
      },
    ],
  },
  ...over,
})

describe('Stripe webhook handler (H9)', () => {
  it('grants tier + stores subscription id, status, period end', async () => {
    const { deps, user } = makeDeps()
    const out = await processStripeEvent(subEvent('evt_1', 1000, activeSub()), deps)
    expect(out.status).toBe('processed')
    expect(user.subscriptionTier).toBe('family_pro')
    expect((user as any).stripeSubscriptionId).toBe('sub_1')
    expect((user as any).stripeSubscriptionStatus).toBe('active')
    expect((user as any).subscriptionCurrentPeriodEnd).toEqual(new Date(1_800_000_000_000))
  })

  it('event-id idempotency: redelivery is a no-op', async () => {
    const { deps, userUpdates } = makeDeps()
    await processStripeEvent(subEvent('evt_1', 1000, activeSub()), deps)
    const before = userUpdates.length
    const out = await processStripeEvent(subEvent('evt_1', 1000, activeSub()), deps)
    expect(out.status).toBe('duplicate')
    expect(userUpdates.length).toBe(before)
  })

  it('ordering guard: replayed old deletion cannot downgrade a re-subscriber', async () => {
    const { deps, user } = makeDeps({
      subscriptionTier: 'family_pro',
      stripeSubscriptionId: 'sub_2',
      stripeLastEventCreated: 2000,
    })
    const out = await processStripeEvent(
      subEvent('evt_old_delete', 1000, activeSub({ id: 'sub_1', status: 'canceled' }), 'customer.subscription.deleted'),
      deps,
    )
    expect(out.status).toBe('stale')
    expect(user.subscriptionTier).toBe('family_pro')
  })

  it('deletion of a non-current subscription does not downgrade', async () => {
    const { deps, user } = makeDeps({
      subscriptionTier: 'plus',
      stripeSubscriptionId: 'sub_2',
      stripeLastEventCreated: 1000,
    })
    const out = await processStripeEvent(
      subEvent('evt_del_old', 3000, activeSub({ id: 'sub_1', status: 'canceled' }), 'customer.subscription.deleted'),
      deps,
    )
    expect(out.status).toBe('ignored')
    expect(user.subscriptionTier).toBe('plus')
  })

  it('cancel-at-period-end keeps tier; deletion at period end downgrades', async () => {
    const { deps, user } = makeDeps()
    await processStripeEvent(
      subEvent('evt_1', 1000, activeSub({ cancel_at_period_end: true })),
      deps,
    )
    expect(user.subscriptionTier).toBe('family_pro')
    expect((user as any).subscriptionCancelAtPeriodEnd).toBe(true)

    await processStripeEvent(
      subEvent('evt_2', 2000, activeSub({ status: 'canceled' }), 'customer.subscription.deleted'),
      deps,
    )
    expect(user.subscriptionTier).toBe('free')
    expect((user as any).stripeSubscriptionStatus).toBe('canceled')
  })

  it('past_due keeps tier during dunning', async () => {
    const { deps, user } = makeDeps({ subscriptionTier: 'plus', stripeSubscriptionId: 'sub_1' })
    await processStripeEvent(subEvent('evt_pd', 1000, activeSub({ status: 'past_due' })), deps)
    expect(user.subscriptionTier).not.toBe('free')
  })

  it('founder/legacy price ID grants its tier', async () => {
    const { deps, user } = makeDeps()
    const sub = activeSub({
      metadata: { userId: 'user-1', tier: 'family_pro', founder: 'true' },
      items: {
        data: [
          {
            price: {
              id: 'price_fam_founder_m',
              unit_amount: Math.round(LEGACY_PRICING.USD.family_pro.monthly * 100),
              currency: 'usd',
            },
          },
        ],
      },
    })
    await processStripeEvent(subEvent('evt_founder', 1000, sub), deps)
    expect(user.subscriptionTier).toBe('family_pro')
  })

  it('legacy PaymentIntent with founder metadata grants; without it does not', async () => {
    const intent = (founder: string): StripeEventLike => ({
      id: `evt_pi_${founder}`,
      type: 'payment_intent.succeeded',
      created: 1000,
      data: {
        object: {
          id: 'pi_1',
          amount: Math.round(LEGACY_PRICING.USD.family_pro.monthly * 100),
          currency: 'usd',
          metadata: { userId: 'user-1', tier: 'family_pro', founder },
        },
      },
    })
    const a = makeDeps()
    await processStripeEvent(intent('false'), a.deps)
    expect(a.user.subscriptionTier).toBe('free')

    const b = makeDeps()
    await processStripeEvent(intent('true'), b.deps)
    expect(b.user.subscriptionTier).toBe('family_pro')
  })

  it('unproven amount grants nothing but records state', async () => {
    const { deps, user } = makeDeps()
    const sub = activeSub({
      items: { data: [{ price: { id: 'price_unknown', unit_amount: 100, currency: 'usd' } }] },
    })
    const out = await processStripeEvent(subEvent('evt_bad', 1000, sub), deps)
    expect(out).toEqual({ status: 'processed', action: 'subscription_state_only' })
    expect(user.subscriptionTier).toBe('free')
  })
})
