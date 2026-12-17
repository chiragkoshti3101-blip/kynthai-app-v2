/**
 * Free-tier usage tracking (audit M3).
 *
 * All limits come from the single entitlement source in
 * src/lib/entitlements.ts, which mirrors the published pricing page:
 *   - Free: 1 member profile, up to 10 active medications (total, not
 *     per day), 3 AI chats per local day.
 *   - Plus / Family Pro: unlimited medications and AI chat.
 * Prescription scanning and pill identification are Plus features and are
 * gated through canAccessFeature, not a free weekly allowance.
 *
 * The AI daily window is the user's local calendar day (their stored IANA
 * timezone, falling back to America/New_York), not UTC midnight, which fell
 * in the US evening. The atomic counter RPC
 * (kynthai_record_usage / kynthai_reserve_ai_usage) applies the same
 * local-day rule server-side; see the Batch B migration.
 */

import { db } from './db'
import { recordUsageAtomically } from './supabase-db'
import { clockParts, DEFAULT_TZ, isValidIanaTimezone, resolveLocalInstant } from './reminder-clock'
import {
  canAccessFeature,
  canAddMedicationCount,
  entitlementsFor,
  normalizeTier,
  type EntitlementFeature,
} from './entitlements'

export { canAccessFeature }
export type { EntitlementFeature }

export const FREE_TIER = 'free' as const
/** Tiers with unlimited AI/medications (legacy 'pro' counts as Plus). */
export const TIERS_UNLOCKED = new Set(['plus', 'pro', 'family_pro'])

/** Published free-tier limits, derived from entitlements (single source). */
export const FREE_TIER_MEDICINE_LIMIT = entitlementsFor('free').maxMedications ?? 10
export const FREE_TIER_AI_LIMIT = entitlementsFor('free').aiChatsPerDay ?? 3

const FEATURE_AI_CHAT = 'ai_chat'

function safeZone(timezone?: string | null): string {
  return isValidIanaTimezone(timezone) ? timezone : DEFAULT_TZ
}

/**
 * Start of the user's current local calendar day as a UTC instant.
 * free_tier_usage rows are keyed by this instant (see the RPC migration).
 */
export function localDayStart(timezone?: string | null, now = new Date()): Date {
  const zone = safeZone(timezone)
  const { dateStr } = clockParts(zone, now)
  return new Date(resolveLocalInstant(dateStr, '00:00', zone))
}

export function localDayEnd(timezone?: string | null, now = new Date()): Date {
  const zone = safeZone(timezone)
  const { dateStr } = clockParts(zone, now)
  const next = new Date(`${dateStr}T00:00:00.000Z`)
  next.setUTCDate(next.getUTCDate() + 1)
  return new Date(resolveLocalInstant(next.toISOString().slice(0, 10), '00:00', zone))
}

/** @deprecated UTC helpers kept for callers that have no user timezone. */
export function todayUtcStart(): Date {
  const d = new Date()
  d.setUTCHours(0, 0, 0, 0)
  return d
}

export function todayUtcEnd(): Date {
  const d = new Date()
  d.setUTCHours(23, 59, 59, 999)
  return d
}

async function accountTierAndZone(userId: string): Promise<{ tier: string; timezone: string | null }> {
  const user = await db.user.findUnique({
    where: { id: userId },
    select: { subscriptionTier: true, timezone: true },
  })
  return { tier: user?.subscriptionTier ?? 'free', timezone: user?.timezone ?? null }
}

/**
 * Current free-tier usage: active medication count (against the 10-med
 * total cap) and AI chats used in the current local day.
 */
export async function getFreeTierUsage(
  userId: string,
  timezone?: string | null,
): Promise<{
  medicinesAdded: number
  medicationsActive: number
  aiChatsUsed: number
}> {
  const zone = timezone === undefined
    ? (await accountTierAndZone(userId)).timezone
    : timezone
  const dayStart = localDayStart(zone)
  const [medicationsActive, aiRow] = await Promise.all([
    db.medication.count({ where: { userId, active: true, deletedAt: null } }),
    db.freeTierUsage.findFirst({
      where: {
        userId,
        feature: FEATURE_AI_CHAT,
        date: { gte: dayStart, lt: localDayEnd(zone) },
      },
    }),
  ])
  return {
    // Historical field name; now the active-medication total, matching the
    // published "up to 10 medications" cap rather than adds per day.
    medicinesAdded: medicationsActive,
    medicationsActive,
    aiChatsUsed: aiRow?.count ?? 0,
  }
}

/**
 * Can the account add another active medication under its plan cap?
 * Paid tiers are unlimited; Free is capped at 10 active medications total.
 */
export async function canAddMedication(
  userId: string,
  tier?: string | null,
): Promise<boolean> {
  const resolvedTier = tier === undefined
    ? (await accountTierAndZone(userId)).tier
    : tier
  if (entitlementsFor(resolvedTier).maxMedications === null) return true
  const count = await db.medication.count({
    where: { userId, active: true, deletedAt: null },
  })
  return canAddMedicationCount(resolvedTier, count)
}

export async function getRemainingMedicineAdds(
  userId: string,
  tier?: string | null,
): Promise<number> {
  const resolvedTier = tier === undefined
    ? (await accountTierAndZone(userId)).tier
    : tier
  const limit = entitlementsFor(resolvedTier).maxMedications
  if (limit === null) return Number.POSITIVE_INFINITY
  const count = await db.medication.count({
    where: { userId, active: true, deletedAt: null },
  })
  return Math.max(0, limit - count)
}

/** Can the user send an AI chat message today (3/local day on Free)? */
export async function canUseAI(userId: string, tier?: string | null): Promise<boolean> {
  const account = tier === undefined ? await accountTierAndZone(userId) : null
  const resolvedTier = tier ?? account?.tier
  const limit = entitlementsFor(resolvedTier).aiChatsPerDay
  if (limit === null) return true
  const { aiChatsUsed } = await getFreeTierUsage(userId, account?.timezone)
  return aiChatsUsed < limit
}

export async function getRemainingAiChats(
  userId: string,
  tier?: string | null,
): Promise<number> {
  const account = tier === undefined ? await accountTierAndZone(userId) : null
  const resolvedTier = tier ?? account?.tier
  const limit = entitlementsFor(resolvedTier).aiChatsPerDay
  if (limit === null) return Number.POSITIVE_INFINITY
  const { aiChatsUsed } = await getFreeTierUsage(userId, account?.timezone)
  return Math.max(0, limit - aiChatsUsed)
}

/**
 * Increment today's usage counter. Medication adds no longer consume a
 * daily counter (the cap is the active total), so only AI chat is recorded.
 */
export async function incrementUsage(
  userId: string,
  action: 'medicine_add' | 'ai_chat',
): Promise<void> {
  if (action === 'medicine_add') return
  await recordUsageAtomically(userId, FEATURE_AI_CHAT, action)
}

// ── Client-side helpers (no DB access — UI gating only) ─────────────────────

export function isFreeTier(tier: string | undefined): boolean {
  return normalizeTier(tier) === FREE_TIER
}

export interface FreeTierStatus {
  isFree: boolean
  medicinesUsed: number
  medicinesLimit: number
  aiChatsUsed: number
  aiChatsLimit: number
  medicineRemaining: number
  aiRemaining: number
}

export function makeFreeTierStatus(medicationsActive: number, aiChatsUsed: number): FreeTierStatus {
  return {
    isFree: true,
    medicinesUsed: medicationsActive,
    medicinesLimit: FREE_TIER_MEDICINE_LIMIT,
    aiChatsUsed,
    aiChatsLimit: FREE_TIER_AI_LIMIT,
    medicineRemaining: Math.max(0, FREE_TIER_MEDICINE_LIMIT - medicationsActive),
    aiRemaining: Math.max(0, FREE_TIER_AI_LIMIT - aiChatsUsed),
  }
}
