import { NextRequest, NextResponse } from 'next/server'
import { requireAuthWithCsrf, jsonError, jsonOk, audit } from '@/lib/api-helpers'
import { logAudit } from '@/lib/auth'
import { db } from '@/lib/db'
import { logger } from '@/lib/logger'
import { sanitizeText, isValidE164 } from '@/lib/security'
import { z } from 'zod'
import { eraseUserScopedData, cancelStripeSubscriptions } from '@/lib/account-erasure'
import { verifyStepUp } from '@/lib/step-up'
import { deleteSupabaseAuthUser } from '@/lib/supabase-admin'
import { revokeAllLocalSessions } from '@/lib/local-session-revocation'
import { isSecureRequest } from '@/lib/csrf'
import { rateLimit } from '@/lib/security'
export const dynamic = 'force-dynamic'

const UpdateProfileSchema = z.object({
  name: z.string().min(1).max(120).optional(),
  phone: z.string().max(30).optional().nullable(),
  dateOfBirth: z.string().optional().nullable(),
  state: z.string().length(2).optional().nullable(),
})

// PATCH /api/user/account — update profile info
export async function PATCH(req: NextRequest) {
  const { response, user } = await requireAuthWithCsrf(req)
  if (response || !user) return response!

  const body = await req.json().catch(() => null)
  const parsed = UpdateProfileSchema.safeParse(body)
  if (!parsed.success) {
    return jsonError('Invalid input', 400, 'VALIDATION_ERROR')
  }

  const updates: Record<string, unknown> = {}

  if (parsed.data.name !== undefined) {
    updates.name = sanitizeText(parsed.data.name, 120)
  }
  if (parsed.data.phone !== undefined) {
    if (parsed.data.phone && !isValidE164(parsed.data.phone)) {
      return jsonError('Phone must be in E.164 format (e.g. +15551234567)', 400)
    }
    updates.phone = parsed.data.phone || null
  }
  if (parsed.data.state !== undefined) {
    if (parsed.data.state) {
      const st = parsed.data.state.toUpperCase()
      if (!/^[A-Z]{2}$/.test(st)) return jsonError('State must be a 2-letter US state code', 400)
      updates.state = st
    } else {
      updates.state = null
    }
  }

  if (parsed.data.dateOfBirth !== undefined) {
    if (parsed.data.dateOfBirth) {
      const dob = new Date(parsed.data.dateOfBirth)
      if (isNaN(dob.getTime())) return jsonError('Invalid date of birth', 400)
      updates.dateOfBirth = dob
    } else {
      updates.dateOfBirth = null
    }
  }

  if (Object.keys(updates).length === 0) {
    return jsonError('No valid fields to update', 400)
  }

  // Self-heal: ensure the state column exists (raw SQL, idempotent) so this
  // typed write works even before migrations run in production.
  if (updates.state !== undefined) {
    try {
      await db.$executeRawUnsafe(`ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "state" TEXT`)
    } catch {
      return jsonError('Could not update profile right now', 500)
    }
  }

  try {
    const updated = await db.user.update({
      where: { id: user.id },
      data: updates,
    })

    await logAudit(user.id, 'profile.update', `fields=${Object.keys(updates).join(',')}`)

    return jsonOk({
      id: updated.id,
      name: updated.name,
      email: updated.email,
      phone: updated.phone,
      dateOfBirth: updated.dateOfBirth?.toISOString() ?? null,
      state: updated.state,
    })
  } catch (error) {
    logger.phiSafeError(error, 'user.account.PATCH')
    return jsonError('Failed to update profile', 500)
  }
}

// DELETE /api/user/account
// US privacy right to erasure — permanently deletes the user's account and all associated data.
// Requires CSRF protection + explicit confirmation in the body.
// Deletes in dependency order (children first). Cascade rules handle most FKs,
// but we delete explicitly to ensure complete erasure.
export async function DELETE(req: NextRequest) {
  const limited = rateLimit(req, 5, 60 * 60_000)
  if (limited) return limited
  const { response, user } = await requireAuthWithCsrf(req)
  if (response || !user) return response!
  const u = user!

  const body = await req.json().catch(() => null)
  if (!body || body.confirm !== 'DELETE_MY_ACCOUNT') {
    return jsonError('Confirmation required: send { confirm: "DELETE_MY_ACCOUNT" }', 400)
  }

  // M9 step-up: a bare session cookie must never erase an account.
  const stepUp = await verifyStepUp(
    u.id,
    { password: body.password, mfaCode: body.mfaCode },
    'account_delete',
  )
  if (stepUp.ok === false) return jsonError(stepUp.message, 403, stepUp.code)

  try {
    const userId = u.id

    // M9: cancel Stripe subscriptions BEFORE destructive deletion; a
    // billing failure aborts erasure rather than charging a deleted user.
    const profile = await db.user.findUnique({
      where: { id: userId },
      select: { stripeCustomerId: true, email: true },
    })
    const stripeResult = await cancelStripeSubscriptions(profile?.stripeCustomerId)
    if (stripeResult.failed) {
      return jsonError(stripeResult.note, 503, 'ACCOUNT_ERASURE_INCOMPLETE', { retryable: true })
    }

    // Revoke sessions up front so no other device keeps acting mid-erasure.
    await revokeAllLocalSessions(userId, 'account_delete').catch(() => {})

    const { storageWarnings, stripeNote } = await eraseUserScopedData(userId)
    if (storageWarnings.length) {
      logger.phiSafeError(new Error(storageWarnings.join('; ')), 'account.delete.storage')
      return jsonError(
        'Account erasure is incomplete because associated files could not all be removed. Please retry or contact support; deletion has not been confirmed.',
        503,
        'ACCOUNT_ERASURE_INCOMPLETE',
        { retryable: true }
      )
    }

    // Delete in dependency order (children first due to FK constraints).
    await db.chatMessage.deleteMany({ where: { userId } })
    await db.notificationLog.deleteMany({ where: { userId } })
    await db.reminder.deleteMany({
      where: { medication: { userId } },
    })
    await db.medicineInventory.deleteMany({ where: { userId } })
    await db.medication.deleteMany({ where: { userId } })
    await db.medicineOrder.deleteMany({ where: { patientId: userId } })
    await db.appointment.deleteMany({ where: { patientId: userId } })
    await db.labBooking.deleteMany({ where: { patientId: userId } })
    await db.prescription.deleteMany({ where: { patientId: userId } })
    await db.chronicCondition.deleteMany({ where: { patientId: userId } })
    await db.payment.deleteMany({ where: { userId } })
    await db.consultationNote.deleteMany({ where: { OR: [{ patientId: userId }, { doctorId: userId }] } })
    await db.healthScore.deleteMany({ where: { userId } })
    await db.healthJournal.deleteMany({ where: { userId } })
    await db.userStreak.deleteMany({ where: { userId } })
    await db.userBadge.deleteMany({ where: { userId } })
    await db.prescriptionIntelligence.deleteMany({ where: { userId } })
    await db.emergencyAlert.deleteMany({ where: { reporterId: userId } })

    // FamilyHealthAlert is not FK-cascaded; delete manually before family cleanup.
    const ownedFamilyIds = await db.family.findMany({ where: { ownerId: userId }, select: { id: true } }).then((f) => f.map((f) => f.id))
    const memberIds = await db.familyMember.findMany({ where: { userId }, select: { id: true } }).then((m) => m.map((m) => m.id))
    if (ownedFamilyIds.length || memberIds.length) {
      await db.familyHealthAlert.deleteMany({
        where: {
          OR: [
            { familyId: { in: ownedFamilyIds } },
            { memberId: { in: memberIds } },
          ],
        },
      })
    }

    // Family (M9): erasing the owner must not delete other people's data.
    // Ownership transfers to an accepted member (caretakers first); the
    // family is deleted only when nobody else has accepted membership.
    // The erasing user's own membership rows are removed either way.
    const ownedFamilies = await db.family.findMany({ where: { ownerId: userId } })
    for (const ownedFamily of ownedFamilies) {
      const acceptedOthers = await db.familyMember.findMany({
        where: {
          familyId: ownedFamily.id,
          inviteStatus: 'accepted',
          userId: { not: null },
          NOT: { userId },
        },
      })
      const successor =
        acceptedOthers.find((m) => m.role === 'caretaker') ?? acceptedOthers[0]
      if (successor?.userId) {
        await db.family.update({
          where: { id: ownedFamily.id },
          data: { ownerId: successor.userId },
        })
        await db.familyMember.deleteMany({
          where: { familyId: ownedFamily.id, userId },
        })
      } else {
        await db.family.delete({ where: { id: ownedFamily.id } })
      }
    }
    // Memberships in other people's families: remove only the user's row.
    const memberships = await db.familyMember.findMany({ where: { userId } })
    for (const m of memberships) {
      await db.familyMember.delete({ where: { id: m.id } })
    }

    // Prescription templates key on the doctor profile id — remove them
    // before the profile itself.
    const doctorProfileRow = await db.doctorProfile.findFirst({
      where: { userId },
      select: { id: true },
    })
    if (doctorProfileRow) {
      await db.prescriptionTemplate.deleteMany({ where: { doctorId: doctorProfileRow.id } })
    }

    // Delete doctor/lab profiles if user has one.
    await db.doctorProfile.deleteMany({ where: { userId } })
    await db.labProfile.deleteMany({ where: { userId } })

    // Delete referral activity linked to this user (as referrer or referred).
    await db.referralUsage.deleteMany({ where: { OR: [{ usedById: userId }, { referrerId: userId }] } })
    await db.referral.deleteMany({ where: { referrerId: userId } })

    // M9 completeness: tables the old erasure missed.
    await db.freeTierUsage.deleteMany({ where: { userId } })
    await db.freeTierUsageAudit.deleteMany({ where: { userId } })
    await db.refund.deleteMany({ where: { userId } })
    await db.payout.deleteMany({ where: { userId } })
    if (profile?.email) {
      await db.feedback.deleteMany({ where: { email: profile.email } })
      await db.newsletterSubscriber.deleteMany({ where: { email: profile.email } })
    }
    await db.revokedSession.deleteMany({ where: { userId } })

    // Operational audit logs — included to satisfy right to erasure.
    await db.auditLog.deleteMany({ where: { userId } })

    // Finally delete the user record.
    await db.user.delete({ where: { id: userId } })

    // M9: delete the Supabase Auth identity too — otherwise the same
    // credentials sign in again and profile sync resurrects the account.
    const supabaseDelete = await deleteSupabaseAuthUser(userId)
    if (supabaseDelete.status === 'error' || supabaseDelete.status === 'not-configured') {
      // Local data is gone; flag for ops with a system-actor audit row
      // (the user's own audit rows were erased above).
      await logAudit('system', 'account.delete.supabase_failed', `userId=${userId}`, 'security')
      return jsonError(
        'Your data was deleted, but removing your sign-in identity needs support follow-up. Contact support@kynthai.app.',
        503,
        'ACCOUNT_ERASURE_INCOMPLETE',
        { retryable: false },
      )
    }

    await logAudit('system', 'account.delete', 'full-erasure completed', 'security')
    const res = jsonOk({
      success: true,
      message: 'Account and all associated data permanently deleted.',
      notes: stripeResult.note || stripeNote,
    })
    const secure = isSecureRequest(req)
    for (const name of ['kynthai-session', 'kynthai-mfa-pending', 'kynthai-role']) {
      res.cookies.set(name, '', { httpOnly: true, secure, sameSite: 'strict', maxAge: 0, path: '/' })
    }
    for (const cookie of req.cookies.getAll()) {
      if (cookie.name.startsWith('sb-')) {
        res.cookies.set(cookie.name, '', { httpOnly: true, secure, sameSite: 'strict', maxAge: 0, path: '/' })
      }
    }
    return res
  } catch (error) {
    logger.phiSafeError(error)
    return jsonError('Failed to delete account', 500)
  }
}
