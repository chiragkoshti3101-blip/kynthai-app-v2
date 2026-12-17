/**
 * Single source of truth for consumer plan entitlements + fair-use caps.
 *
 * Prices live in src/lib/currency.ts (approved 2026-12-17 after
 * unit-economics calculation).
 * Caps below are what make those prices non-loss-making: AI web search
 * (~$0.0256/call) and SMS segments are the expensive units, so every
 * tier has a monthly ceiling. Normal families never see these limits.
 *
 * Published plans:
 *   Free       1 profile, up to 10 medications, 3 AI chats/day,
 *              missed-dose alert to 1 caregiver, AI search 10/mo.
 *   Plus       1 profile, unlimited medications, missed-dose alerts to
 *              1 caregiver, scan/pill-ID, AI chat 300/mo, vision 30/mo,
 *              AI search 30/mo, SMS 30 segments/mo, storage 2GB.
 *   Family Pro up to 4 profiles, unlimited caregivers/siblings,
 *              dashboard/reports, AI chat 600/mo pooled, vision 60/mo,
 *              AI search 60/mo, SMS 100 segments/mo, storage 10GB.
 *
 * Decisions:
 *   - Missed-dose escalation is on every tier (the hook must be
 *     experienced free); Free/Plus cap alert recipients at 1 caregiver,
 *     Family Pro is unlimited. Consent still required.
 *   - SOS is deliberately NOT paywalled (safety override).
 *   - Prescription scan / pill identifier are Plus and above.
 *   - Legacy tier 'pro' = Plus. Unknown tiers fail closed to Free.
 *   - Never market "unlimited AI"; market unlimited reminders/medicines.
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
  /** AI chat operations per local day; null = governed by monthly cap. */
  aiChatsPerDay: number | null
  /** Fair-use monthly caps (per account; Family pooled). */
  monthlyCaps: {
    aiChat: number
    vision: number
    aiSearch: number
    smsSegments: number
    storageBytes: number
  }
  /** Missed-dose alert caregiver recipients; null = unlimited. */
  maxAlertCaregivers: number | null
  features: Record<EntitlementFeature, boolean>
}

export const PLAN_ENTITLEMENTS: Record<PlanTier, PlanEntitlements> = {
  free: {
    tier: 'free',
    maxMemberProfiles: 1,
    maxMedications: 10,
    aiChatsPerDay: 3,
    monthlyCaps: { aiChat: 90, vision: 0, aiSearch: 10, smsSegments: 0, storageBytes: 250 * 1024 * 1024 },
    maxAlertCaregivers: 1,
    features: {
      prescription_scan: false,
      pill_identifier: false,
      caregiver_dashboard: false,
      family_analytics: false,
      missed_dose_escalation: true,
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
    monthlyCaps: { aiChat: 300, vision: 30, aiSearch: 30, smsSegments: 30, storageBytes: 2 * 1024 * 1024 * 1024 },
    maxAlertCaregivers: 1,
    features: {
      prescription_scan: true,
      pill_identifier: true,
      caregiver_dashboard: false,
      family_analytics: false,
      missed_dose_escalation: true,
      weekly_adherence_summary: true,
      sos: true,
    },
  },
  family_pro: {
    tier: 'family_pro',
    maxMemberProfiles: 4,
    maxMedications: null,
    aiChatsPerDay: null,
    monthlyCaps: { aiChat: 600, vision: 60, aiSearch: 60, smsSegments: 100, storageBytes: 10 * 1024 * 1024 * 1024 },
    maxAlertCaregivers: null,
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
