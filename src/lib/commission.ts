/**
 * Kynthai Commission System — single source of truth
 * --------------------------------------------------
 * Owner-level model:
 *  - Doctors pay a 12% platform fee on every consult and medicine order
 *    routed through their practice (doctor keeps 88%).
 *  - Labs pay a 15% platform fee on every test booking fulfilled through
 *    Kynthai's network (lab keeps 85%).
 *  - Loyalty tiers reduce the platform fee as partners grow with us.
 *
 * NOTE: previous versions used stale base-fee numbers; always import from
 * this file so the numbers never drift again.
 */

import { getDoctorTierConfig } from './doctor-subscription'
import { PRICING, LEGACY_PRICING, EARLY_ADOPTER_PRICING } from './currency'

export type LoyaltyTier = 'Bronze' | 'Silver' | 'Gold' | 'Platinum'

export interface TierConfig {
  /** Minimum lifetime fulfilled orders required to enter this tier. */
  min: number
  /** Next tier to graduate to, if any. */
  next: LoyaltyTier | null
  /** Platform-fee discount applied on top of the base rate (in percentage points). */
  feeDiscountPct: number
  /** Tailwind gradient for the tier card. */
  tint: string
  /** Emoji badge. */
  icon: string
  /** Short blurb shown to partners. */
  blurb: string
}

export const DOCTOR_BASE_FEE_PCT = 12 // platform fee on consults + medicine orders
export const DOCTOR_MIN_CONSULTATION_FEE_USD = 40 // Minimum consultation fee $40
export const DOCTOR_MIN_FEE_PCT = 7 // floor enforced by effectiveFeePct
export const LAB_BASE_FEE_PCT = 15 // platform fee on test bookings
export const LAB_MIN_FEE_PCT = 10 // floor enforced by effectiveFeePct

export const LOYALTY_TIERS: Record<LoyaltyTier, TierConfig> = {
  Bronze: {
    min: 0,
    next: 'Silver',
    feeDiscountPct: 0,
    tint: 'from-amber-600 to-amber-800',
    // WGL4 glyphs (not emoji): render identically on every platform.
    icon: '●',
    blurb: 'Welcome aboard — base platform fee applies.',
  },
  Silver: {
    min: 50,
    next: 'Gold',
    feeDiscountPct: 2,
    tint: 'from-slate-400 to-slate-600',
    icon: '○',
    blurb: '50+ fulfilled orders — 2% fee discount unlocked.',
  },
  Gold: {
    min: 150,
    next: 'Platinum',
    feeDiscountPct: 3,
    tint: 'from-amber-400 to-amber-600',
    icon: '★',
    blurb: '150+ fulfilled orders — 3% fee discount unlocked.',
  },
  Platinum: {
    min: 300,
    next: null,
    feeDiscountPct: 5,
    tint: 'from-violet-400 via-fuchsia-400 to-emerald-400',
    icon: '◆',
    blurb: '300+ fulfilled orders — top tier, 5% fee discount.',
  },
}

/** Resolve the loyalty tier for a given number of lifetime fulfilled orders. */
export function resolveTier(lifetimeFulfilled: number): LoyaltyTier {
  const tiers = Object.entries(LOYALTY_TIERS).reverse() as [LoyaltyTier, TierConfig][]
  for (const [name, cfg] of tiers) {
    if (lifetimeFulfilled >= cfg.min) return name
  }
  return 'Bronze'
}

/** Effective platform fee for a doctor at a given loyalty tier. */
export function doctorFeePct(lifetimeFulfilled: number): number {
  return effectiveFeePct(DOCTOR_BASE_FEE_PCT, resolveTier(lifetimeFulfilled))
}

/** Effective platform fee for a lab at a given loyalty tier. */
export function labFeePct(lifetimeFulfilled: number): number {
  return effectiveFeePct(LAB_BASE_FEE_PCT, resolveTier(lifetimeFulfilled))
}

/** Effective platform-fee percentage for a partner at a given tier.
 *  Enforces the documented minimums: 7% for doctors, 10% for labs. */
export function effectiveFeePct(base: number, tier: LoyaltyTier): number {
  const discount = LOYALTY_TIERS[tier].feeDiscountPct
  const floor = base === LAB_BASE_FEE_PCT ? LAB_MIN_FEE_PCT : DOCTOR_MIN_FEE_PCT
  return Math.max(floor, base - discount)
}

/** Money math helpers. */
export function platformFee(amount: number, feePct: number): number {
  return Math.round(amount * (feePct / 100))
}

export function partnerKeeps(amount: number, feePct: number): number {
  return amount - platformFee(amount, feePct)
}

/** Payout policy shown to partners. */
export const PAYOUT_POLICY = {
  scheduleLabel: 'Weekly, every Friday',
  cadence: 'Weekly, every Friday',
  minPayoutUsd: 50,
  holdDays: 7,
  methods: ['ACH', 'Wire', 'Direct Deposit'],
  currency: 'USD',
} as const

/** Kynthai subscription tiers — prices in USD per month. */
export const SUBSCRIPTION_TIERS = {
  free: { monthly: 0, yearly: 0 },
  // Canonical consumer pricing (src/lib/currency.ts) — previously this
  // copy carried different yearly numerals, so admin revenue math
  // disagreed with what customers actually pay.
  plus: PRICING.USD.plus,
  family_pro: PRICING.USD.family_pro,
} as const

/**
 * Founding-member rates, honoured permanently for early adopters who
 * subscribed under the published "forever pricing" commitment.
 */
export const LEGACY_SUBSCRIPTION_TIERS = {
  free: { monthly: 0, yearly: 0 },
  plus: LEGACY_PRICING.USD.plus,
  family_pro: LEGACY_PRICING.USD.family_pro,
} as const

/** Promotional intro prices in USD per month (first 3 months, then standard). */
export const EARLY_ADOPTER_TIERS = EARLY_ADOPTER_PRICING.USD

/** Platform commission for appointments — uses DOCTOR_BASE_FEE_PCT as base,
 *  adjusted by patient subscription tier, doctor loyalty, and the doctor's own
 *  Kynthai Pro/Enterprise subscription (the "lower commission" advertised on
 *  /pricing). The 7% floor always applies last. */
export function computeCommission(
  patientTier: string,
  doctorCompletedAppointments: number,
  baseAmount: number,
  doctorSubscriptionTier: string = 'free',
): { commission: number; net: number; ratePct: number } {
  const tierRate = patientTier === 'family_pro' ? 0.1 : patientTier === 'plus' ? 0.08 : DOCTOR_BASE_FEE_PCT / 100
  const loyaltyTier = resolveTier(doctorCompletedAppointments)
  const loyaltyDiscount = LOYALTY_TIERS[loyaltyTier].feeDiscountPct / 100
  const subscriptionDiscount = getDoctorTierConfig(doctorSubscriptionTier).commissionDiscountPct / 100
  const ratePct = Math.max(DOCTOR_MIN_FEE_PCT / 100, tierRate - loyaltyDiscount - subscriptionDiscount)
  const commission = Math.round(baseAmount * ratePct)
  return { commission, net: baseAmount - commission, ratePct }
}

/**
 * No-show / cancellation commission policy — the single explicit rule set.
 * Money values are percentages. Kept next to the rates so the customer-facing
 * copy and the refund engine cannot drift apart.
 */
export const NO_SHOW_POLICY = {
  doctorNoShow: { patientRefundPct: 100, commissionClawbackPct: 100 },
  labNoShow: { patientRefundPct: 100, travelFeeRefunded: true, commissionClawbackPct: 100 },
  patientCancel: {
    fullRefundHoursBefore: 24,
    partialRefundHoursBefore: 2,
    partialRefundPct: 50,
    noRefundWithinHours: 2,
  },
} as const

/** Commission to claw back when a paid booking is reversed. */
export function commissionReversal(commission: number): number {
  const rounded = Math.round(commission)
  return rounded === 0 ? 0 : -Math.abs(rounded)
}

/** Compute doctor loyalty tier from lifetime completed appointments. */
export function doctorLoyaltyTier(completed: number): { tier: LoyaltyTier; nextThreshold: number | null; progress: number } {
  if (completed >= 300) return { tier: 'Platinum', nextThreshold: null, progress: 100 }
  if (completed >= 150) return { tier: 'Gold', nextThreshold: 300, progress: Math.min(100, Math.round(((completed - 150) / 150) * 100)) }
  if (completed >= 50) return { tier: 'Silver', nextThreshold: 150, progress: Math.min(100, Math.round(((completed - 50) / 100) * 100)) }
  return { tier: 'Bronze', nextThreshold: 50, progress: Math.min(100, Math.round((completed / 50) * 100)) }
}
