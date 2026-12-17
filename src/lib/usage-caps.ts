/**
 * Monthly fair-use caps (Raj-approved 2026-12-17, unit-economics report).
 * Server-side enforcement for the expensive units: AI chat, vision
 * (scan+pill), AI web search, SMS segments. Storage quota is checked
 * against document bytes at upload time.
 *
 * Family Pro caps are pooled on the family owner's account so siblings
 * share one ceiling instead of each getting a full allowance.
 * Reservation is atomic via kynthai_reserve_monthly_usage RPC
 * (migration 20271201000000_pricing_caps_waitlist_doctor_invite).
 * If metering is unavailable we fail closed for paid AI/search/vision:
 * an unmetered month is exactly the loss-making abuse case.
 */
import { NextResponse } from 'next/server'
import { entitlementsFor, normalizeTier, type PlanTier } from './entitlements'

export type UsageKind = 'aiChat' | 'vision' | 'aiSearch' | 'smsSegments'

const FEATURE_KEY: Record<UsageKind, string> = {
  aiChat: 'monthly_ai_chat',
  vision: 'monthly_vision',
  aiSearch: 'monthly_ai_search',
  smsSegments: 'monthly_sms_segments',
}

const LABEL: Record<UsageKind, string> = {
  aiChat: 'AI chat',
  vision: 'prescription scan / pill identification',
  aiSearch: 'AI medicine search',
  smsSegments: 'SMS alerts',
}

export function monthlyCapFor(tier: string | null | undefined, kind: UsageKind): number {
  return entitlementsFor(tier).monthlyCaps[kind]
}

export function capExceededBody(tier: PlanTier, kind: UsageKind) {
  const limit = monthlyCapFor(tier, kind)
  const upgrade = tier === 'free'
    ? 'Upgrade to Plus for a higher monthly allowance.'
    : tier === 'plus'
      ? 'Upgrade to Family Pro for a higher monthly allowance.'
      : 'Your allowance resets next month. Contact support if you need more.'
  return {
    error: `Monthly fair-use limit reached for ${LABEL[kind]} (${limit}/month on your plan). ${upgrade}`,
    code: 'FAIR_USE_LIMIT_REACHED',
    limitReached: true,
    feature: kind,
    monthlyLimit: limit,
    tier,
  }
}

/**
 * Resolve the billing account whose pooled cap applies. A Family Pro
 * member's usage counts against the family owner; everyone else counts
 * against themselves. Lookup failure falls back to the user's own
 * account/tier (still capped, never unlimited).
 */
export async function resolveUsageAccount(user: {
  id: string
  subscriptionTier?: string | null
}): Promise<{ accountId: string; tier: PlanTier }> {
  const ownTier = normalizeTier(user.subscriptionTier)
  if (ownTier === 'family_pro') return { accountId: user.id, tier: ownTier }
  try {
    const { db } = await import('./db')
    const membership = await db.familyMember.findFirst({
      where: { userId: user.id, inviteStatus: 'accepted' },
      select: { family: { select: { ownerId: true, deletedAt: true } } },
    })
    const ownerId = membership?.family?.ownerId
    if (ownerId && ownerId !== user.id && !membership.family.deletedAt) {
      const owner = await db.user.findUnique({
        where: { id: ownerId },
        select: { subscriptionTier: true },
      })
      if (normalizeTier(owner?.subscriptionTier) === 'family_pro') {
        return { accountId: ownerId, tier: 'family_pro' }
      }
    }
  } catch {
    // fall through to own account
  }
  return { accountId: user.id, tier: ownTier }
}

/**
 * Reserve `units` of a monthly-capped feature. Returns null when allowed,
 * or a 429/503 NextResponse to return to the client.
 */
export async function reserveMonthlyCap(
  user: { id: string; subscriptionTier?: string | null },
  kind: UsageKind,
  units = 1,
): Promise<NextResponse | null> {
  const { applyStandardHeaders } = await import('./api-helpers')
  const { accountId, tier } = await resolveUsageAccount(user)
  const limit = monthlyCapFor(tier, kind)
  if (limit <= 0) {
    return applyStandardHeaders(NextResponse.json(capExceededBody(tier, kind), { status: 429 }))
  }
  try {
    const { reserveMonthlyUsage } = await import('./supabase-db')
    const allowed = await reserveMonthlyUsage(accountId, FEATURE_KEY[kind], limit, units)
    if (allowed) return null
    return applyStandardHeaders(NextResponse.json(capExceededBody(tier, kind), { status: 429 }))
  } catch {
    return applyStandardHeaders(NextResponse.json(
      { error: 'Usage metering is temporarily unavailable. Please try again shortly.', code: 'USAGE_METERING_UNAVAILABLE' },
      { status: 503 },
    ))
  }
}

/** SMS segments in a body (GSM-7 160/153, Unicode 70/67 approximation). */
export function smsSegments(body: string): number {
  const unicode = /[^\x00-\x7F]/.test(body)
  const single = unicode ? 70 : 160
  const multi = unicode ? 67 : 153
  if (body.length <= single) return 1
  return Math.ceil(body.length / multi)
}

/**
 * Reserve SMS segments against the monthly cap. Use for reminder/
 * escalation SMS when that channel is enabled. SOS/emergency SMS is
 * deliberately exempt (safety override, like the SOS entitlement).
 */
export async function reserveSmsSegments(
  user: { id: string; subscriptionTier?: string | null },
  body: string,
): Promise<NextResponse | null> {
  return reserveMonthlyCap(user, 'smsSegments', smsSegments(body))
}
