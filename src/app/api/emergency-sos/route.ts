import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { createRecordsAtomically } from '@/lib/supabase-db'
import { requireAuthWithCsrf, requireAuth, jsonError, readJson, isUserMinor } from '@/lib/api-helpers'
import { logAudit } from '@/lib/auth'
import { sanitizeText, rateLimit } from '@/lib/security'
import { emergencySosSchema } from '@/lib/schemas/security'
import { sendSMSReal, isSMSEnabled } from '@/lib/integrations'
import { logger } from '@/lib/logger'
import { getEmergencyCountryFromPhone } from '@/lib/emergency-client'
import { sendNotification } from '@/lib/notifications'
import { canAccessFeature } from '@/lib/entitlements'
import {
  resolveSosLocation,
  summarizeSosDelivery,
  SOS_DEDUPE_WINDOW_MS,
  type SosRecipientResult,
} from '@/lib/sos'
export const dynamic = 'force-dynamic'

// POST /api/emergency-sos — Trigger SOS alert to family members
// GET /api/emergency-sos — Get active SOS alerts for user's family
// PATCH /api/emergency-sos — Acknowledge an SOS alert as a recipient
//
// H13 honesty rules: location is only included when the client provides
// real geolocation (or explicit text); delivery is reported per recipient
// from actual push/SMS results; repeat taps inside the dedupe window reuse
// the existing alert instead of spamming the family; a family owner with
// no member row can still send. SOS is never paywalled (see entitlements).

interface SosFamily {
  familyId: string
  familyMemberId: string | null
  owner: { id: string; name: string | null; phone: string | null } | null
}

export async function POST(req: NextRequest) {
  // Rate limit: an SOS button must not become a spam cannon, while leaving
  // room for genuine retries.
  const limited = rateLimit(req, 5, 60_000)
  if (limited) return limited

  const { response, user } = await requireAuthWithCsrf(req)
  if (response || !user) return response!
  const u = user!

  // Entitlement helper applied explicitly: SOS is granted to every tier as
  // a safety override, so this never blocks an emergency alert.
  const gate = canAccessFeature(u.subscriptionTier, 'sos')
  if (!gate.allowed) return jsonError(gate.reason!, 403, 'PLAN_LIMIT_REACHED')

  const isMinor = isUserMinor(u)
  await logAudit(user.id, 'emergency_sos.create', { resourceType: 'EmergencyAlert', outcome: 'success' })

  try {
    const rawBody = await readJson(req)
    if (!rawBody) return jsonError('Invalid JSON', 400, 'INVALID_JSON')
    const parsed = emergencySosSchema.safeParse(rawBody)
    if (!parsed.success) {
      const fields: Record<string, string> = {}
      for (const issue of parsed.error.issues) {
        fields[String(issue.path.join('.') || 'body')] = issue.message
      }
      return jsonError('Validation failed', 422, 'VALIDATION_ERROR', { fields })
    }
    const body = parsed.data

    const notes = sanitizeText(body.notes, 1000)
    const medicalInfo = sanitizeText(body.medicalInfo, 1000)
    const location = resolveSosLocation({
      location: sanitizeText(body.location, 300),
      latitude: body.latitude,
      longitude: body.longitude,
      accuracyMeters: body.accuracyMeters,
    })
    const emergencyCountry = getEmergencyCountryFromPhone(user.phone)
    const emergencyNumber = emergencyCountry.dialNumber || null
    const emergencyContactText = emergencyNumber
      ? `Contact emergency services at ${emergencyNumber}`
      : 'Contact your local emergency services'

    // Families the caller belongs to, plus families they own. An owner
    // without a member row (legacy families) can still send SOS.
    const [memberships, ownedFamilies] = await Promise.all([
      db.familyMember.findMany({
        where: { userId: user.id, inviteStatus: 'accepted' },
        include: { family: { include: { owner: { select: { id: true, name: true, phone: true } } } } },
      }),
      db.family.findMany({
        where: { ownerId: user.id, deletedAt: null },
        select: { id: true },
      }),
    ])

    const families = new Map<string, SosFamily>()
    for (const membership of memberships) {
      if (!families.has(membership.familyId)) {
        families.set(membership.familyId, {
          familyId: membership.familyId,
          familyMemberId: membership.id,
          owner: membership.family?.owner ?? null,
        })
      }
    }
    for (const owned of ownedFamilies) {
      if (!families.has(owned.id)) {
        families.set(owned.id, {
          familyId: owned.id,
          familyMemberId: null,
          owner: { id: user.id, name: user.name, phone: user.phone ?? null },
        })
      }
    }

    if (families.size === 0) {
      return jsonError(
        `No family found. Please create or join a family first. ${emergencyContactText} if this is an emergency.`,
        400,
      )
    }

    // Caretaker-initiated SOS for a specific member: validate the member
    // belongs to one of the caller's families and name them, not the caller.
    let subjectName = user.name
    let subjectMemberId: string | null = null
    if (body.familyMemberId) {
      const subject = await db.familyMember.findUnique({
        where: { id: body.familyMemberId },
        select: { id: true, familyId: true, name: true, inviteStatus: true },
      })
      if (!subject || subject.inviteStatus !== 'accepted' || !families.has(subject.familyId)) {
        return jsonError('Family member not found in your family', 404)
      }
      subjectName = subject.name || user.name
      subjectMemberId = subject.id
      // Only alert the subject's family.
      for (const familyId of [...families.keys()]) {
        if (familyId !== subject.familyId) families.delete(familyId)
      }
    }

    // Dedupe: a repeat SOS from the same reporter inside the window reuses
    // the active alert and does not re-notify everyone.
    const recent = await db.emergencyAlert.findFirst({
      where: {
        reporterId: user.id,
        familyId: { in: [...families.keys()] },
        status: 'active',
        createdAt: { gte: new Date(Date.now() - SOS_DEDUPE_WINDOW_MS) },
      },
      orderBy: { createdAt: 'desc' },
      select: { id: true, createdAt: true },
    })
    if (recent) {
      return NextResponse.json({
        success: true,
        deduped: true,
        alertId: recent.id,
        alertCount: 1,
        message: 'SOS already sent moments ago — your family was already alerted. We did not send a duplicate.',
        emergencyNumber,
        emergencyCountry: emergencyCountry.code,
        locationShared: location.shared,
        notifiedDoctors: [],
        notifiedContacts: [],
        recipients: [],
        smsSent: 0,
        summary: `SOS already sent moments ago. ${emergencyContactText} if this is life-threatening.`,
      })
    }

    // Collect recipients per family and build the atomic records.
    const recipientMap = new Map<string, { id: string; name: string; phone: string | null }>()
    const records: { model: string; data: Record<string, unknown> }[] = []
    const alertNotes = [notes, medicalInfo ? `Medical info: ${medicalInfo}` : '']
      .filter(Boolean)
      .join('\n') || null
    for (const family of families.values()) {
      records.push({ model: 'emergencyAlert', data: {
        familyId: family.familyId,
        familyMemberId: subjectMemberId ?? family.familyMemberId,
        memberName: subjectName, reporterId: user.id, type: 'sos', tier: 'critical',
        location: location.text, notes: alertNotes, status: 'active',
      } })
      // family_health_alerts.memberId is required; an owner without a
      // member row still gets the emergency alert + notifications.
      if (subjectMemberId ?? family.familyMemberId) records.push({ model: 'familyHealthAlert', data: {
        familyId: family.familyId,
        memberId: subjectMemberId ?? family.familyMemberId,
        type: 'emergency',
        title: `SOS: ${subjectName} needs help`,
        message: alertNotes || `${subjectName} has triggered an SOS. Please check on them immediately.`,
        severity: 'critical',
      } })
      const familyMembers = await db.familyMember.findMany({
        where: { familyId: family.familyId, userId: { not: user.id }, inviteStatus: 'accepted' },
        include: { user: { select: { id: true, name: true, phone: true } } },
      })
      const candidates = [...familyMembers.map((fm: { user: unknown }) => fm.user), family.owner]
      for (const candidate of candidates) {
        const recipient = candidate as { id: string; name: string | null; phone: string | null } | null
        if (!recipient || recipient.id === user.id || recipientMap.has(recipient.id)) continue
        recipientMap.set(recipient.id, {
          id: recipient.id,
          name: recipient.name || 'A family member',
          phone: recipient.phone ?? null,
        })
      }
    }
    const committed = await createRecordsAtomically(records)
    const alerts = committed.filter((_, index) => records[index].model === 'emergencyAlert')
    const alertId = alerts[0]?.id ?? null

    // Deliver and record the honest per-recipient result.
    const results = new Map<string, SosRecipientResult>()
    for (const recipient of recipientMap.values()) {
      results.set(recipient.id, {
        name: recipient.name, pushDelivered: false, smsDelivered: false, delivered: false,
      })
    }
    await Promise.all([...recipientMap.values()].map(async (recipient) => {
      try {
        const result = await sendNotification(
          { userId: recipient.id },
          {
            title: `SOS Alert: ${subjectName} needs help!`,
            // Lock-screen safe: no notes/medical info in the push body.
            body: `${subjectName} has triggered an emergency SOS alert. Please check on them immediately.${location.shared ? ' Location was shared in the app.' : ''}`,
            type: 'emergency_sos',
            data: { url: '/caretaker', alertId: alertId ?? '', location: location.text ?? '' },
            dedupeKey: `emergency:${alertId || user.id}:recipient:${recipient.id}`,
          },
        )
        const entry = results.get(recipient.id)!
        entry.pushDelivered = Boolean(
          result?.delivered ||
          result?.results?.some((r: { result?: { ok?: boolean } }) => r.result?.ok),
        )
      } catch (notificationError) {
        logger.phiSafeError(notificationError, 'emergency-sos.notify')
      }
    }))

    // Best-effort SMS. Content stays non-sensitive (no notes/medical info).
    let smsSent = 0
    if (isSMSEnabled()) {
      const base = `Kynthai SOS alert: ${subjectName} needs help.`
      const where = location.text ? ` Location: ${location.text}.` : ' Location was not shared.'
      const tail = ` Please check on them right away. Kynthai cannot dispatch responders — contact local emergency services if needed.`
      const seenPhones = new Set<string>()
      for (const recipient of recipientMap.values()) {
        if (!recipient.phone || seenPhones.has(recipient.phone)) continue
        seenPhones.add(recipient.phone)
        try {
          const r = await sendSMSReal({ to: recipient.phone, body: base + where + tail })
          if (r.ok) {
            smsSent += 1
            results.get(recipient.id)!.smsDelivered = true
            await db.notificationLog
              .create({
                data: {
                  userId: undefined as never,
                  channel: 'sms',
                  type: 'emergency_sos',
                  title: `SOS reminder to ${recipient.name}`,
                  body: base + where + tail,
                  recipient: recipient.phone,
                  status: 'sent',
                  cost: 0,
                },
              })
              .catch(() => { /* analytics row is best-effort */ })
          } else {
            logger.warn('emergency-sos.sms_failed', { contact: recipient.name })
          }
        } catch (e) {
          logger.phiSafeError(e, 'emergency-sos.sms_exception')
        }
      }
    }
    for (const entry of results.values()) {
      entry.delivered = entry.pushDelivered || entry.smsDelivered
    }
    const recipientResults = [...results.values()]
    const summary = summarizeSosDelivery(recipientResults, location.shared)

    return NextResponse.json({
      success: true,
      deduped: false,
      alertId,
      alertCount: alerts.length,
      message: summary.message,
      emergencyNumber,
      emergencyCountry: emergencyCountry.code,
      locationShared: location.shared,
      locationSource: location.source,
      notifiedDoctors: [],
      // Only people actually delivered to — never the whole family by claim.
      notifiedContacts: recipientResults.filter((r) => r.delivered).map((r) => ({ name: r.name })),
      recipients: recipientResults,
      deliveredCount: summary.deliveredCount,
      recipientCount: summary.recipientCount,
      smsSent,
      summary: `${summary.message} ${emergencyContactText} if this is life-threatening.`,
      ...(isMinor
        ? { minorNotice: 'Guardian notification attempted. A minor has triggered a SOS alert — guardian should respond immediately and contact emergency services if needed.' }
        : {}),
    })
  } catch (error) {
    logger.phiSafeError(error, 'emergency-sos.POST')
    return jsonError('Failed to send SOS', 500, 'SOS_ERROR')
  }
}

export async function GET(req: NextRequest) {
  const { response, user } = await requireAuth(req)
  if (response || !user) return response!

  try {
    const [memberships, ownedFamilies] = await Promise.all([
      db.familyMember.findMany({
        where: { userId: user.id, inviteStatus: 'accepted' },
      }),
      db.family.findMany({ where: { ownerId: user.id, deletedAt: null }, select: { id: true } }),
    ])
    const familyIds = [...new Set([
      ...memberships.map((m: { familyId: string }) => m.familyId),
      ...ownedFamilies.map((f: { id: string }) => f.id),
    ])]
    const alerts = familyIds.length
      ? await db.emergencyAlert.findMany({
          where: { familyId: { in: familyIds }, status: { in: ['active', 'acknowledged'] } },
          orderBy: { createdAt: 'desc' },
          take: 20,
        })
      : []
    return NextResponse.json({ alerts })
  } catch (error) {
    logger.phiSafeError(error, 'emergency-sos.GET')
    return jsonError('Failed', 500, 'INTERNAL_ERROR')
  }
}

/**
 * PATCH /api/emergency-sos — acknowledge an SOS as a family recipient.
 * Acknowledgement stops the unacknowledged re-alert.
 */
export async function PATCH(req: NextRequest) {
  const { response, user } = await requireAuthWithCsrf(req)
  if (response || !user) return response!

  try {
    const body = await readJson<{ alertId?: string }>(req)
    if (!body?.alertId) return jsonError('alertId is required', 400)
    const alert = await db.emergencyAlert.findUnique({ where: { id: body.alertId } })
    if (!alert) return jsonError('Alert not found', 404)
    if (alert.reporterId === user.id) {
      return jsonError('The person who sent the SOS cannot acknowledge it', 403)
    }
    const [membership, owned] = await Promise.all([
      db.familyMember.findFirst({
        where: { familyId: alert.familyId, userId: user.id, inviteStatus: 'accepted' },
        select: { id: true },
      }),
      db.family.findFirst({
        where: { id: alert.familyId, ownerId: user.id },
        select: { id: true },
      }),
    ])
    if (!membership && !owned) return jsonError('Not authorized for this family', 403)
    if (alert.acknowledgedAt) {
      return NextResponse.json({
        acknowledged: true, alreadyAcknowledged: true,
        acknowledgedAt: alert.acknowledgedAt, acknowledgedById: alert.acknowledgedById,
      })
    }
    const now = new Date()
    const updated = await db.emergencyAlert.updateMany({
      where: { id: alert.id, acknowledgedAt: null },
      data: { acknowledgedAt: now, acknowledgedById: user.id, status: 'acknowledged' },
    })
    await logAudit(user.id, 'emergency_sos.acknowledge', `alert=${alert.id}`)
    return NextResponse.json({
      acknowledged: updated.count === 1,
      acknowledgedAt: now.toISOString(),
      acknowledgedById: user.id,
    })
  } catch (error) {
    logger.phiSafeError(error, 'emergency-sos.PATCH')
    return jsonError('Failed to acknowledge SOS', 500, 'SOS_ERROR')
  }
}
