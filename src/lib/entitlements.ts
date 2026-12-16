/**
 * Single source of truth for consumer plan entitlements (audit H6/H10/M3).
 *
 * Mirrors the published pricing page (src/components/kynthai/pricing-page.tsx).
 * Prices live in src/lib/currency.ts and are NOT defined here.
 *
 * Published plans:
 *   Free       1 member profile, up to 10 medications, 3 AI chats/day,
 *              smart reminders (incl. snooze), interaction screening.
 *   Plus       1 member profile, unlimited medications, unlimited AI chat,
 *              unlimited prescription scanning, pill identifier,
 *              weekly adherence summary.
 *   Family Pro up to 4 member profiles, everything in Plus for all members,
 *              caregiver dashboard, missed-dose alerts (escalation),
 *              family adherence reports, SOS emergency alerts.
 *
 * Explicit gating decisions (2026-12, Batch B):
 *   - Missed-dose escalation is Family Pro only. Consent may be captured on
 *     any plan (so upgrading arms alerts immediately), but alerts are only
 *     sent while the family owner's plan includes them; the dashboard shows
 *     an "alerts not armed" state otherwise.
 *   - SOS is deliberately NOT paywalled: an emergency alert must never be
 *     blocked by billing state. It is listed under Family Pro on the pricing
 *     page, but the helper grants it to every tier as a safety override.
 *     Raj decision needed if he wants the pricing copy aligned to that.
 *   - Prescription scan and pill identifier are Plus and above; the old
 *     free 1-scan/week allowance was not part of the published free tier
 *     and has been removed.
 *   - Legacy tier value 'pro' is treated as Plus (see admin overview mapping).
 *   - Unknown/missing tier values fail closed to Free.
 */

export type PlanTier = 'free' | 'plus' | 'family_pro'

export type EntitlementFeature =
  | 'prescription_scan'
  | 'pill_identifier'
  | 'caregiver_dashboard'
  | 'family_analytics'
  | 'missed_dose_escalation'
  | 'weekly_adherence_summary'
  | 'sos'

export interface PlanEntitlements {
  tier: PlanTier
  /** Member profiles in the family, including the owner's own profile. */
  maxMemberProfiles: number
  /** Active medications for the account; null = unlimited. */
  maxMedications: number | null
  /** AI chat operations per local day; null = unlimited. */
  aiChatsPerDay: number | null
  features: Record<EntitlementFeature, boolean>
}

export const PLAN_ENTITLEMENTS: Record<PlanTier, PlanEntitlements> = {
  free: {
    tier: 'free',
    maxMemberProfiles: 1,
    maxMedications: 10,
    aiChatsPerDay: 3,
    features: {
      prescription_scan: false,
      pill_identifier: false,
      caregiver_dashboard: false,
      family_analytics: false,
      missed_dose_escalation: false,
      weekly_adherence_summary: false,
      // Safety override: never paywall an emergency alert.
      sos: true,
    },
  },
  plus: {
    tier: 'plus',
    maxMemberProfiles: 1,
    maxMedications: null,
    aiChatsPerDay: null,
    features: {
      prescription_scan: true,
      pill_identifier: true,
      caregiver_dashboard: false,
      family_analytics: false,
      missed_dose_escalation: false,
      weekly_adherence_summary: true,
      sos: true,
    },
  },
  family_pro: {
    tier: 'family_pro',
    maxMemberProfiles: 4,
    maxMedications: null,
    aiChatsPerDay: null,
    features: {
      prescription_scan: true,
      pill_identifier: true,
      caregiver_dashboard: true,
      family_analytics: true,
      missed_dose_escalation: true,
      weekly_adherence_summary: true,
      sos: true,
    },
  },
}

const FEATURE_LABELS: Record<EntitlementFeature, string> = {
  prescription_scan: 'Prescription scanning',
  pill_identifier: 'Pill identifier',
  caregiver_dashboard: 'Caregiver dashboard',
  family_analytics: 'Family adherence reports',
  missed_dose_escalation: 'Missed-dose alerts',
  weekly_adherence_summary: 'Weekly adherence summary',
  sos: 'SOS emergency alerts',
}

/** Normalize a stored subscriptionTier value; unknown values fail closed. */
export function normalizeTier(tier: string | null | undefined): PlanTier {
  if (tier === 'family_pro') return 'family_pro'
  if (tier === 'plus' || tier === 'pro') return 'plus'
  return 'free'
}

export function entitlementsFor(tier: string | null | undefined): PlanEntitlements {
  return PLAN_ENTITLEMENTS[normalizeTier(tier)]
}

export function requiredTierFor(feature: EntitlementFeature): PlanTier {
  if (PLAN_ENTITLEMENTS.free.features[feature]) return 'free'
  if (PLAN_ENTITLEMENTS.plus.features[feature]) return 'plus'
  return 'family_pro'
}

export interface EntitlementCheck {
  allowed: boolean
  feature: EntitlementFeature
  tier: PlanTier
  requiredTier: PlanTier
  reason?: string
}

/**
 * Server-side feature gate. Every feature endpoint must call this (or
 * requireEntitlement) instead of open-coding tier string comparisons.
 */
export function canAccessFeature(
  tier: string | null | undefined,
  feature: EntitlementFeature,
): EntitlementCheck {
  const plan = entitlementsFor(tier)
  const requiredTier = requiredTierFor(feature)
  if (plan.features[feature]) {
    return { allowed: true, feature, tier: plan.tier, requiredTier }
  }
  const planName = requiredTier === 'family_pro' ? 'Family Pro' : 'Plus'
  return {
    allowed: false,
    feature,
    tier: plan.tier,
    requiredTier,
    reason: `${FEATURE_LABELS[feature]} requires the ${planName} plan.`,
  }
}

export function hasEntitlement(
  tier: string | null | undefined,
  feature: EntitlementFeature,
): boolean {
  return entitlementsFor(tier).features[feature]
}

/** True when adding one more profile stays within the plan cap. */
export function canAddMemberProfile(
  tier: string | null | undefined,
  currentProfileCount: number,
): boolean {
  return currentProfileCount < entitlementsFor(tier).maxMemberProfiles
}

/** True when adding one more active medication stays within the plan cap. */
export function canAddMedicationCount(
  tier: string | null | undefined,
  currentActiveCount: number,
): boolean {
  const limit = entitlementsFor(tier).maxMedications
  return limit === null || currentActiveCount < limit
}
