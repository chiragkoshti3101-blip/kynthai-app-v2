import { describe, expect, it } from 'vitest'
import { PRICING, LEGACY_PRICING } from '@/lib/currency'
import {
  identityForPriceId,
  isStaleEvent,
  parseBillingCycle,
  resolvePriceId,
  subscriptionPeriodEnd,
  verifiedTier,
} from '@/lib/stripe-subscriptions'

const ENV = {
  STRIPE_PRICE_PLUS_MONTHLY: 'price_plus_m',
  STRIPE_PRICE_PLUS_YEARLY: 'price_plus_y',
  STRIPE_PRICE_FAMILY_MONTHLY: 'price_fam_m',
  STRIPE_PRICE_FAMILY_YEARLY: 'price_fam_y',
  STRIPE_PRICE_PLUS_FOUNDER_MONTHLY: 'price_plus_founder_m',
  STRIPE_PRICE_FAMILY_FOUNDER_MONTHLY: 'price_fam_founder_m',
}

describe('env-driven Stripe price IDs (H9)', () => {
  it('resolves yearly distinctly from monthly', () => {
    expect(resolvePriceId('plus', 'yearly', false, ENV).priceId).toBe('price_plus_y')
    expect(resolvePriceId('family_pro', 'monthly', false, ENV).priceId).toBe('price_fam_m')
    expect(parseBillingCycle('annual')).toBe('yearly')
    expect(parseBillingCycle('weekly')).toBeNull()
  })

  it('missing/invalid price ID fails safe naming the env var', () => {
    const r = resolvePriceId('plus', 'monthly', false, {})
    expect(r.priceId).toBeNull()
    expect(r.missingEnv).toBe('STRIPE_PRICE_PLUS_MONTHLY')
    expect(resolvePriceId('plus', 'monthly', false, { STRIPE_PRICE_PLUS_MONTHLY: 'sk_live_x' }).priceId).toBeNull()
  })

  it('identifies founder/legacy price IDs', () => {
    expect(identityForPriceId('price_fam_founder_m', ENV)).toEqual({
      tier: 'family_pro',
      cycle: 'monthly',
      founder: true,
    })
    expect(identityForPriceId('price_unknown', ENV)).toBeNull()
  })
})

describe('webhook tier proof (H9)', () => {
  it('configured price ID is authoritative, incl. legacy', () => {
    expect(verifiedTier({ priceId: 'price_fam_founder_m', env: ENV })).toBe('family_pro')
    expect(verifiedTier({ priceId: 'price_plus_y', claimedTier: 'family_pro', env: ENV })).toBe('plus')
  })

  it('current amount matching claimed tier grants; mismatched amount does not', () => {
    expect(
      verifiedTier({ amountDollars: PRICING.USD.family_pro.yearly, currency: 'usd', claimedTier: 'family', env: {} }),
    ).toBe('family_pro')
    expect(
      verifiedTier({ amountDollars: PRICING.USD.plus.monthly, currency: 'usd', claimedTier: 'family_pro', env: {} }),
    ).toBeNull()
  })

  it('legacy amount grants only with a server-set founder claim (underpay guard)', () => {
    const legacyFamily = LEGACY_PRICING.USD.family_pro.yearly
    // Legacy yearly differs from every current amount — bare legacy
    // acceptance would grant Family at a non-current price.
    expect(legacyFamily).not.toBe(PRICING.USD.family_pro.yearly)
    expect(
      verifiedTier({ amountDollars: legacyFamily, currency: 'usd', claimedTier: 'family_pro', env: {} }),
    ).toBeNull()
    expect(
      verifiedTier({
        amountDollars: legacyFamily,
        currency: 'usd',
        claimedTier: 'family_pro',
        founderClaim: true,
        env: {},
      }),
    ).toBe('family_pro')
    expect(
      verifiedTier({
        amountDollars: LEGACY_PRICING.USD.plus.yearly,
        currency: 'usd',
        claimedTier: 'plus',
        founderClaim: true,
        env: {},
      }),
    ).toBe('plus')
  })

  it('no claim and no price ID grants nothing', () => {
    expect(verifiedTier({ amountDollars: 999, env: {} })).toBeNull()
  })
})

describe('period end + ordering guard (H9/Low)', () => {
  it('reads current_period_end from subscription or item', () => {
    expect(subscriptionPeriodEnd({ current_period_end: 1_800_000_000 })?.getTime()).toBe(1_800_000_000_000)
    expect(
      subscriptionPeriodEnd({ items: { data: [{ current_period_end: 1_800_000_000 }] } })?.getTime(),
    ).toBe(1_800_000_000_000)
    expect(subscriptionPeriodEnd({})).toBeNull()
  })

  it('older events are stale; equal/newer are not', () => {
    expect(isStaleEvent(100, 200)).toBe(true)
    expect(isStaleEvent(200, 200)).toBe(false)
    expect(isStaleEvent(300, 200)).toBe(false)
    expect(isStaleEvent(null, 200)).toBe(false)
  })
})
