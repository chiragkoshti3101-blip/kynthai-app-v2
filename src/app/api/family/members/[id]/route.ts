import { NextRequest } from 'next/server'
import { db } from '@/lib/db'
import { logAudit } from '@/lib/auth'
import { sanitizeText, rateLimit } from '@/lib/security'
import { parseTimes } from '@/lib/parse-times'
import { requireAuth, requireAuthWithCsrf, jsonError, jsonOk, readJson, audit, parseJsonCol, checkConsent, validateBody, isResponseError } from '@/lib/api-helpers'
import { createMedicationSchema } from '@/lib/schemas'
import { scheduleDataForWrite, isMedicationDueOnDate } from '@/lib/medication-schedule'
import { ensureTodayRemindersForMed, localReminderDate } from '@/lib/ensure-reminders'
import { todayStr } from '@/lib/utils'
import { canAddMedicationCount, entitlementsFor } from '@/lib/entitlements'
import { isValidIanaTimezone, resolvePatientTimezone } from '@/lib/reminder-clock'
import { isIllegibleDosage } from '@/lib/scan-review'
import { canAccessMemberProfile } from '@/lib/family-auth'
export const dynamic = 'force-dynamic'

async function assertMemberOwned(memberId: string, callerId: string) {
  const member = await db.familyMember.findUnique({
    where: { id: memberId },
    include: { family: true },
  })
  if (!member) return { error: 'Member not found' as const, member: null }
  const callerMembership = await db.familyMember.findFirst({
    where: { familyId: member.familyId, userId: callerId, inviteStatus: 'accepted' },
    select: { role: true },
  })
  // H3 central consent check: pending linked accounts grant no access to
  // anyone (owner included) until they accept the invite.
  const allowed = canAccessMemberProfile({
    callerId,
    familyOwnerId: member.family.ownerId,
    memberUserId: member.userId,
    inviteStatus: member.inviteStatus,
    callerMembershipRole: callerMembership?.role ?? null,
  })
  if (allowed) return { error: null, member }
  return { error: 'Forbidden' as const, member: null }
}

// GET /api/family/members/[id] — member detail + meds + today's reminders.
export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const limited = rateLimit(req)
  if (limited) return limited

  const { response, user } = await requireAuth(req)
  if (response || !user) return response!
  const u = user!

  const consentErr = checkConsent(u)
  if (consentErr) return consentErr

  const { id } = await params
  const { error, member } = await assertMemberOwned(id, u.id)
  if (error || !member) return jsonError(error, error === 'Forbidden' ? 403 : 404)

  const meds = await db.medication.findMany({ where: { familyMemberId: id }, orderBy: { createdAt: 'desc' } })
  const medIds = meds.map((m) => m.id)
  const todayReminders = medIds.length
    ? await db.reminder.findMany({
        where: { medicationId: { in: medIds }, date: todayStr() },
        include: { medication: true },
        orderBy: { time: 'asc' },
      })
    : []

  return jsonOk({
    id: member.id,
    name: member.name,
    relation: member.relation,
    age: member.age,
    role: member.role,
    color: member.color,
    conditions: parseJsonCol(member.conditions, []),
    photoUrl: member.photoUrl,
    timezone: member.timezone ?? null,
    medications: meds.map((m) => ({ ...m, times: parseTimes(m.times) })),
    reminders: todayReminders,
  })
}

// POST /api/family/members/[id] — add a medication for this family member.
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const limited = rateLimit(req)
  if (limited) return limited

  const { response, user } = await requireAuthWithCsrf(req)
  if (response || !user) return response!
  const u = user!

  const consentErr = checkConsent(u)
  if (consentErr) return consentErr

  const { id } = await params
  const { error, member } = await assertMemberOwned(id, u.id)
  if (error || !member) return jsonError(error, error === 'Forbidden' ? 403 : 404)

  // Validate body with Zod schema — use the family-member variant (no
  // familyMemberId in request; it's taken from the URL param).
  const rawBody = await readJson(req)
  if (!rawBody) return jsonError('Invalid JSON', 400, 'INVALID_JSON')
  const parsed = createMedicationSchema.safeParse({ ...rawBody, familyMemberId: id })
  if (!parsed.success) {
    const fields: Record<string, string> = {}
    for (const issue of parsed.error.issues) {
      fields[String(issue.path.join('.') || 'body')] = issue.message
    }
    return jsonError('Validation failed', 422, 'VALIDATION_ERROR', { fields })
  }
  const body = parsed.data
  if (isIllegibleDosage(body.dosage)) {
    return jsonError(
      'Dosage was not legible. Enter the exact strength from the prescription or ask a pharmacist — it will not be guessed.',
      422,
      'ILLEGIBLE_DOSAGE',
    )
  }

  // C4: owner is the family owner (not null, not the calling caretaker) —
  // the follow-up sweep loads meds by owner and requires
  // family.ownerId === owner for managed profiles, so this is the only
  // value under which missed-dose escalation can fire.
  const owner = await db.user.findUnique({
    where: { id: member.family.ownerId },
    select: { timezone: true, subscriptionTier: true },
  })
  const linked = member.userId
    ? await db.user.findUnique({ where: { id: member.userId }, select: { timezone: true } })
    : null
  // H7: schedule/reminders use the patient's zone, not the owner's.
  const patientTimezone = resolvePatientTimezone(member.timezone, linked?.timezone, owner?.timezone)

  // H10/M3: medication cap follows the family owner's published plan
  // (Free 10 active total, Plus/Family Pro unlimited). The old hard-coded
  // 3-per-member cap blocked paying Family Pro families.
  if (entitlementsFor(owner?.subscriptionTier).maxMedications !== null) {
    const existingCount = await db.medication.count({
      where: { userId: member.family.ownerId, active: true, deletedAt: null },
    })
    if (!canAddMedicationCount(owner?.subscriptionTier, existingCount)) {
      return jsonError(
        'Free tier allows up to 10 medications. Upgrade to Plus for unlimited medications.',
        403,
        'PLAN_LIMIT_REACHED',
      )
    }
  }
  const frequency = sanitizeText(body.frequency, 60) || 'Daily'
  const schedule = scheduleDataForWrite(
    { ...body, frequency },
    localReminderDate(patientTimezone).slice(0, 10),
  )

  const med = await db.medication.create({
    data: {
      familyMemberId: id,
      userId: member.family.ownerId,
      name:       sanitizeText(body.name, 120),
      dosage:     sanitizeText(body.dosage, 60),
      times:      JSON.stringify(body.times),
      frequency,
      ...schedule,
      instructions: body.instructions || null,
      color:      sanitizeText(body.color, 30) || 'emerald',
      active:     true,
    },
  })

  try {
    const todayIso = localReminderDate(patientTimezone)
    if (isMedicationDueOnDate(schedule, todayIso)) {
      await ensureTodayRemindersForMed(med.id, body.times, todayIso, schedule)
    }
  } catch {
    /* reminder rows are best-effort; cron backfills */
  }

  await logAudit(u.id, 'family.member.med.add', `member=${id} med=${med.id}`)
  return jsonOk({ ...med, times: parseTimes(med.times) })
}

// PATCH /api/family/members/[id] — update the member's timezone (H7).
export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const limited = rateLimit(req)
  if (limited) return limited

  const { response, user } = await requireAuthWithCsrf(req)
  if (response || !user) return response!
  const u = user!

  const consentErr = checkConsent(u)
  if (consentErr) return consentErr

  const { id } = await params
  const { error, member } = await assertMemberOwned(id, u.id)
  if (error || !member) return jsonError(error, error === 'Forbidden' ? 403 : 404)

  const body = await readJson<{ timezone?: unknown }>(req)
  if (!body || !isValidIanaTimezone(body.timezone)) {
    return jsonError('A valid IANA timezone is required', 422, 'VALIDATION_ERROR')
  }
  const updated = await db.familyMember.update({
    where: { id },
    data: { timezone: body.timezone },
  })
  await logAudit(u.id, 'family.member.timezone', `member=${id} timezone=${body.timezone}`)
  return jsonOk({ id: updated.id, timezone: updated.timezone })
}

// DELETE /api/family/members/[id]
export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const limited = rateLimit(req)
  if (limited) return limited

  const { response, user } = await requireAuthWithCsrf(req)
  if (response || !user) return response!
  const u = user!

  const consentErr = checkConsent(u)
  if (consentErr) return consentErr

  const { id } = await params
  const { error, member } = await assertMemberOwned(id, u.id)
  if (error || !member) return jsonError(error, error === 'Forbidden' ? 403 : 404)

  // Only the family owner may remove a member — the owner purchases and
  // manages the Family Pro plan.
  if (member.family.ownerId !== u.id) {
    return jsonError('Only the family owner can remove a member', 403)
  }

  if (member.userId === member.family.ownerId) {
    return jsonError('The family owner cannot be removed', 409)
  }

  // Removal is a hard revoke for the removed member's linked account:
  //  1) sign out all Supabase sessions (kills every device immediately),
  //  2) insert a revoked_sessions row (7-day TTL) so the local
  //     kynthai-session cookie is invalidated too and their next login
  //     shows the "removed from Family Pro" screen,
  //  3) drop their subscriptionTier to free if it was family_pro.
  if (member.userId) {
    try {
      const { getSupabaseAdmin } = await import('@/lib/storage')
      await getSupabaseAdmin().auth.admin.signOut(member.userId)
    } catch (e) {
      console.error('[family] admin signOut failed for removed member:', e)
    }
    try {
      await db.revokedSession.create({
        data: {
          userId: member.userId,
          sessionJti: `family-removed-${member.id}-${Date.now()}`,
          reason: 'family_removed',
          expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
        },
      })
    } catch (e) {
      console.error('[family] revokedSession insert failed for removed member:', e)
    }
    try {
      await db.$executeRawUnsafe(
        `UPDATE "users" SET "subscriptionTier" = 'free' WHERE id = $1 AND "subscriptionTier" = 'family_pro'`,
        member.userId
      )
    } catch (e) {
      console.error('[family] subscription downgrade failed for removed member:', e)
    }
  }

  await db.familyMember.delete({ where: { id } })
  await logAudit(u.id, 'family.member.delete', `member=${id} removedUserId=${member.userId ?? 'none'}`)
  return jsonOk({ success: true })
}
