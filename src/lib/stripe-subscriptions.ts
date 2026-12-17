/**
 * Stripe Subscriptions wiring (H9) — pure helpers, no Stripe SDK calls.
 *
 * Prices themselves stay canonical in src/lib/currency.ts. Raj must
 * create NEW Stripe Prices at the 2026-12-17 amounts and put their IDs
 * in env (do not reuse old-price IDs):
 *   Plus/Family monthly+yearly amounts from currency.ts (USD).
 * Founder IDs are only for grandfathered renewals, not new checkouts:
 *
 *   STRIPE_PRICE_PLUS_MONTHLY          STRIPE_PRICE_PLUS_YEARLY
 *   STRIPE_PRICE_FAMILY_MONTHLY        STRIPE_PRICE_FAMILY_YEARLY
 *   STRIPE_PRICE_PLUS_FOUNDER_MONTHLY  (legacy/founder rate, optional)
 *   STRIPE_PRICE_FAMILY_FOUNDER_MONTHLY
 *   STRIPE_PRICE_PLUS_FOUNDER_YEARLY   (optional)
 *   STRIPE_PRICE_FAMILY_FOUNDER_YEARLY (optional)
 *
 * Missing IDs fail safe: checkout returns a clear 503 naming the missing
 * variable instead of creating a broken/one-time charge. Set
 * STRIPE_SUBSCRIPTIONS_ENABLED=false to disable subscription checkout
 * entirely (legacy PaymentIntent path remains for existing flows).
 *
 * The webhook is the sole writer of subscriptionTier. These helpers
 * decide, from a webhook payload, which tier (if any) it proves.
 */
import {
  amountMatchesTier,
  legacyAmountMatchesTier,
  tierFromClaim,
  type TierKey,
} from './currency'

export type BillingCycle = 'monthly' | 'yearly'

export function parseBillingCycle(value: unknown): BillingCycle | null {
  if (value === 'monthly' || value === 'month') return 'monthly'
  if (value === 'yearly' || value === 'annual' || value === 'annually' || value === 'year') {
    return 'yearly'
  }
  return null
}

type Env = Record<string, string | undefined>

const PRICE_ENV: Record<TierKey, Record<BillingCycle, string>> = {
  plus: { monthly: 'STRIPE_PRICE_PLUS_MONTHLY', yearly: 'STRIPE_PRICE_PLUS_YEARLY' },
  family_pro: { monthly: 'STRIPE_PRICE_FAMILY_MONTHLY', yearly: 'STRIPE_PRICE_FAMILY_YEARLY' },
}
const FOUNDER_PRICE_ENV: Record<TierKey, Record<BillingCycle, string>> = {
  plus: {
    monthly: 'STRIPE_PRICE_PLUS_FOUNDER_MONTHLY',
    yearly: 'STRIPE_PRICE_PLUS_FOUNDER_YEARLY',
  },
  family_pro: {
    monthly: 'STRIPE_PRICE_FAMILY_FOUNDER_MONTHLY',
    yearly: 'STRIPE_PRICE_FAMILY_FOUNDER_YEARLY',
  },
}

export function priceEnvName(tier: TierKey, cycle: BillingCycle, founder = false): string {
  return founder ? FOUNDER_PRICE_ENV[tier][cycle] : PRICE_ENV[tier][cycle]
}

export function subscriptionsEnabled(env: Env = process.env): boolean {
  return env.STRIPE_SUBSCRIPTIONS_ENABLED !== 'false'
}

export interface PriceResolution {
  priceId: string | null
  /** Env var that must be set when priceId is null. */
  missingEnv: string | null
}

export function resolvePriceId(
  tier: TierKey,
  cycle: BillingCycle,
  founder = false,
  env: Env = process.env,
): PriceResolution {
  const name = priceEnvName(tier, cycle, founder)
  const value = env[name]?.trim()
  if (value && /^price_[A-Za-z0-9_]+$/.test(value)) {
    return { priceId: value, missingEnv: null }
  }
  return { priceId: null, missingEnv: name }
}

export interface PriceIdentity {
  tier: TierKey
  cycle: BillingCycle
  founder: boolean
}

/** Which tier/cycle a configured Stripe Price ID belongs to, if any. */
export function identityForPriceId(
  priceId: string | null | undefined,
  env: Env = process.env,
): PriceIdentity | null {
  if (!priceId) return null
  for (const tier of ['plus', 'family_pro'] as TierKey[]) {
    for (const cycle of ['monthly', 'yearly'] as BillingCycle[]) {
      if (env[PRICE_ENV[tier][cycle]]?.trim() === priceId) {
        return { tier, cycle, founder: false }
      }
      if (env[FOUNDER_PRICE_ENV[tier][cycle]]?.trim() === priceId) {
        return { tier, cycle, founder: true }
      }
    }
  }
  return null
}

export interface TierProofInput {
  /** Stripe Price ID on the subscription/payment, if known. */
  priceId?: string | null
  /** Unit amount actually charged, in dollars. */
  amountDollars?: number | null
  currency?: string | null
  /** Tier claimed in metadata (server-set at checkout creation). */
  claimedTier?: string | null
  /** Server-set founder/legacy flag from checkout metadata. */
  founderClaim?: boolean
  env?: Env
}

/**
 * Decide which tier a Stripe object proves, or null to grant nothing.
 *
 * Authority order:
 * 1. A configured Price ID (current or founder/legacy) — unambiguous.
 * 2. Amount matching the claimed tier's current price.
 * 3. Amount matching the claimed tier's legacy/founder price, but ONLY
 *    with a server-set founder claim. This matters because the legacy
 *    Family monthly amount equals the current Plus monthly amount:
 *    accepting legacy amounts bare would let a Plus payment satisfy a
 *    Family claim (see currency.ts legacyAmountMatchesTier).
 */
export function verifiedTier(input: TierProofInput): TierKey | null {
  const env = input.env ?? process.env
  const byPrice = identityForPriceId(input.priceId, env)
  if (byPrice) return byPrice.tier

  const claimed = tierFromClaim(input.claimedTier)
  if (!claimed) return null
  if (input.amountDollars == null || !Number.isFinite(input.amountDollars)) return null
  const currency = (input.currency || 'usd').toUpperCase()
  if (amountMatchesTier(input.amountDollars, currency, claimed)) return claimed
  if (input.founderClaim && legacyAmountMatchesTier(input.amountDollars, currency, claimed)) {
    return claimed
  }
  return null
}

/** current_period_end lives on the subscription or (newer API) its item. */
export function subscriptionPeriodEnd(sub: unknown): Date | null {
  const s = sub as {
    current_period_end?: number | null
    items?: { data?: Array<{ current_period_end?: number | null }> }
  } | null
  const seconds =
    s?.current_period_end ?? s?.items?.data?.[0]?.current_period_end ?? null
  if (!seconds || !Number.isFinite(seconds)) return null
  return new Date(seconds * 1000)
}

export function subscriptionPrice(sub: unknown): {
  priceId: string | null
  amountDollars: number | null
  currency: string | null
} {
  const s = sub as {
    items?: {
      data?: Array<{
        price?: { id?: string; unit_amount?: number | null; currency?: string }
      }>
    }
  } | null
  const price = s?.items?.data?.[0]?.price
  return {
    priceId: price?.id ?? null,
    amountDollars: price?.unit_amount != null ? price.unit_amount / 100 : null,
    currency: price?.currency ?? null,
  }
}

/**
 * Ordering guard: an event older than the last one applied for this user
 * must not move their tier (e.g. a replayed subscription.deleted
 * downgrading someone who already re-subscribed). Equal timestamps are
 * allowed — Stripe emits distinct events within the same second, and
 * exact replays are caught by event-id idempotency.
 */
export function isStaleEvent(
  eventCreatedSeconds: number | null | undefined,
  lastAppliedCreatedSeconds: number | null | undefined,
): boolean {
  if (!eventCreatedSeconds || !lastAppliedCreatedSeconds) return false
  return eventCreatedSeconds < lastAppliedCreatedSeconds
}

/** Statuses that keep the paid tier. past_due keeps access during dunning
 *  until Stripe cancels; the period-end/deleted events do the downgrade. */
export const TIER_KEEPING_STATUSES = new Set(['active', 'trialing', 'past_due'])
export const TIER_ENDING_STATUSES = new Set(['canceled', 'unpaid', 'incomplete_expired'])
