import { db } from '@/lib/db'
import { clockParts, DEFAULT_TZ } from '@/lib/reminder-clock'
import { isMedicationDueOnDate, type MedicationScheduleFields } from '@/lib/medication-schedule'
import { SCHEDULE_SELECT } from '@/lib/ensure-reminders'
import { sendNotification } from '@/lib/notifications'
import { inEscalationWindow } from '@/lib/reminder-staleness'

const GROUP = 50
const ACCOUNT_FIELDS = {
  id: true, timezone: true, role: true, notificationPrefs: true, isDemo: true,
  verificationLevel: true, deletedAt: true, consentAccepted: true, dataProcessingConsent: true,
}
type Account = {
  id: string; timezone: string | null; role: string; notificationPrefs: string | null
  isDemo: boolean; deletedAt: Date | null; verificationLevel: string; consentAccepted: boolean; dataProcessingConsent: boolean
}
type Dose = {
  id: string; date: Date; time: string; medicationId: string; reminderCount: number
}
type Medicine = {
  id: string; userId: string | null; familyMemberId: string | null
  /** Resolved owner: userId, or the family owner for legacy null rows (C4). */
  ownerId: string
} & MedicationScheduleFields

/**
 * Owner account for a medication. Family-path meds were historically stored
 * with userId null (C4); their owner is the family owner, resolved via
 * familyMember -> family. Returns null when neither exists.
 */
export function resolveMedicationOwnerId(
  med: { userId: string | null; familyMemberId: string | null },
  familyOwnerId?: string | null,
): string | null {
  return med.userId ?? familyOwnerId ?? null
}
type Outcome = 'escalated' | 'skipped' | 'failed'

function settings(user: Account) {
  if (user.deletedAt || user.isDemo || user.verificationLevel === 'blocked' ||
      !user.consentAccepted || !user.dataProcessingConsent) return null
  try {
    const prefs = JSON.parse(user.notificationPrefs ?? '{}')
    if (!prefs || typeof prefs !== 'object' || Array.isArray(prefs) || prefs.reminders === false) return null
    return prefs
  } catch { return null }
}

// Sharing needs a separate, affirmative choice on both sides. Neither setting
// authorizes a backlog of events from before the person turned it on.
export function allowsFollowUp(user: Account, dueAt: number, shared: boolean) {
  const prefs = settings(user)
  return prefs?.doseFollowUp === true && prefs.reminders === true &&
    typeof prefs.doseFollowUpSince === 'string' && Date.parse(prefs.doseFollowUpSince) <= dueAt &&
    (!shared || (prefs.family === true && prefs.shareFollowUp === true &&
      typeof prefs.shareFollowUpSince === 'string' && Date.parse(prefs.shareFollowUpSince) <= dueAt))
}

function dueTime(dose: Dose, owner: Account, now: Date) {
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(dose.time)) return null
  const zone = owner.timezone || DEFAULT_TZ
  const clock = clockParts(zone, now)
  const scheduled = Date.parse(dose.date.toISOString().slice(0, 10) + 'T' + dose.time + ':00Z')
  const current = Date.parse(clock.dateStr + 'T' + clock.timeStr + ':00Z')
  const minutes = (current - scheduled) / 60_000
  // H11: escalation catch-up window is 15-240 min (was 15-60), so a worker
  // outage longer than an hour no longer loses the escalation forever.
  // Dedupe is the escalated flag CAS in recordAcceptedFollowUp.
  if (!Number.isFinite(minutes) || !inEscalationWindow(minutes)) return null
  const at = Math.floor(now.getTime() / 60_000) * 60_000 - minutes * 60_000
  // Skip a nonexistent local time instead of inferring a dose across a clock change.
  const local = clockParts(zone, new Date(at))
  return local.dateStr === dose.date.toISOString().slice(0, 10) && local.timeStr === dose.time ? at : null
}

export async function recordAcceptedFollowUp(dose: Dose) {
  const count = dose.reminderCount
  if (!Number.isSafeInteger(count) || count < 0 || count >= 2147483647) return false
  // PostgREST accepts a scalar. Check the old count in the same write so a
  // second worker, edit, deletion or concurrent confirmation cannot overwrite it.
  const result = await db.reminder.updateMany({
    where: { id: dose.id, medicationId: dose.medicationId, status: 'pending', deletedAt: null,
      escalated: false, reminderCount: count, date: dose.date, time: dose.time },
    data: { escalated: true, escalatedAt: new Date(), reminderCount: count + 1 },
  })
  return result.count === 1
}

async function account(id: string): Promise<Account | null> {
  return db.user.findUnique({ where: { id }, select: ACCOUNT_FIELDS })
}

// For an unlinked managed profile the schedule stays with its owner.
// Accepted patient memberships never grant access to another patient's reminders.
async function recipients(med: Medicine, owner: Account, dueAt: number) {
  const targets = new Map<string, boolean>()
  const managed = !!med.familyMemberId
  if (!managed) targets.set(owner.id, owner.role === 'caretaker')
  const shared = allowsFollowUp(owner, dueAt, true)
  if (!managed && !shared) return targets

  const links: { familyId: string; userId: string | null; role: string }[] = await db.familyMember.findMany({
    where: {
      ...(managed ? { id: med.familyMemberId } : { userId: owner.id, role: 'patient' }),
      inviteStatus: 'accepted', createdAt: { lte: new Date(dueAt) },
    },
    select: { familyId: true, userId: true, role: true },
  })
  for (const link of links) {
    if (link.role !== 'patient') continue
    const family = await db.family.findFirst({
      where: { id: link.familyId, deletedAt: null }, select: { ownerId: true },
    })
    if (!family || (managed && family.ownerId !== owner.id)) continue
    if (managed) {
      if (!link.userId || link.userId === owner.id) {
        if (settings(owner)?.family !== false) targets.set(owner.id, true)
        continue
      }
      if (!shared) continue
      const patient = await account(link.userId)
      if (!patient || !allowsFollowUp(patient, dueAt, true)) continue
      targets.set(owner.id, true)
      targets.set(patient.id, false)
    } else if (family.ownerId !== owner.id) {
      const caretaker = await account(family.ownerId)
      if (caretaker?.role === 'caretaker' && allowsFollowUp(caretaker, dueAt, true)) targets.set(caretaker.id, true)
    }
    const carers: { userId: string | null }[] = await db.familyMember.findMany({
      where: { familyId: link.familyId, inviteStatus: 'accepted', role: 'caretaker',
        userId: { not: null }, createdAt: { lte: new Date(dueAt) } },
      select: { userId: true },
    })
    for (const carer of carers) {
      if (!carer.userId || targets.has(carer.userId)) continue
      const recipient = await account(carer.userId)
      if (recipient && allowsFollowUp(recipient, dueAt, true)) targets.set(recipient.id, true)
    }
  }
  return targets
}

async function processDose(dose: Dose, med: Medicine, background: boolean, now: Date): Promise<Outcome> {
  const owner = await account(med.ownerId)
  if (!owner || !settings(owner)) return 'skipped'
  const due = dueTime(dose, owner, now)
  if (due === null || (background && !allowsFollowUp(owner, due, false))) return 'skipped'
  const targets = await recipients(med, owner, due)
  if (!targets.size) return 'skipped'
  let accepted = 0
  for (const [userId, caregiver] of targets) {
    const dedupeKey = `dose-escalation:${dose.id}:${userId}`
    const sent = await db.notificationLog.findFirst({
      where: { userId, channel: 'push', dedupeKey, status: 'sent' }, select: { id: true },
    })
    if (sent) { accepted++; continue }
    const [pending, active] = await Promise.all([
      db.reminder.findFirst({
        where: { id: dose.id, medicationId: med.id, status: 'pending', deletedAt: null,
          escalated: false, date: dose.date, time: dose.time, reminderCount: dose.reminderCount },
        select: { id: true },
      }),
      db.medication.findFirst({
        where: { id: med.id, userId: med.userId, familyMemberId: med.familyMemberId,
          active: true, deletedAt: null }, select: { id: true },
      }),
    ])
    if (!pending || !active) return 'skipped'
    // Check for revoked consent and removed links immediately before sharing.
    if (userId !== owner.id || med.familyMemberId) {
      const latest = await account(owner.id)
      if (!latest || !settings(latest) || (background && !allowsFollowUp(latest, due, false)) ||
          !(await recipients(med, latest, due)).has(userId)) return 'skipped'
    }
    const result = await sendNotification({ userId }, {
      type: 'reminder_escalation',
      title: 'Reminder needs attention',
      body: 'Open Kynthai to review a pending reminder.',
      data: { type: 'pending_review', url: caregiver ? '/caretaker' : '/patient' },
      dedupeKey,
    }).catch(() => null)
    if (result?.results.some(entry => entry.channel === 'push' && entry.result.ok)) accepted++
  }
  // An in-app entry alone is not a push receipt. Retry partial failures
  // without repeating a push already accepted for a different recipient.
  if (accepted !== targets.size) return 'failed'
  return await recordAcceptedFollowUp(dose) ? 'escalated' : 'skipped'
}

export async function runFollowUps(scope: { userId: string } | { background: true; offset?: number }) {
  const background = 'background' in scope
  const stats = { checked: 0, escalated: 0, skipped: 0, failed: 0 }
  const now = new Date()
  // Finish a whole account page before yielding. An offset counts opted-in
  // accounts, not pending rows, so successful writes never shrink the cursor.
  // A fresh tick starts at zero to recover from consent changes mid-sweep.
  const deadline = now.getTime() + 30_000
  let offset = background ? scope.offset ?? 0 : 0
  let after: string | undefined
  for (;;) {
    const owners: Account[] = await db.user.findMany({
      where: {
        ...(background ? { notificationPrefs: { contains: 'doseFollowUpSince' }, isDemo: false }
          : { id: scope.userId }),
        ...(after ? { id: { gt: after } } : {}),
      },
      ...(!after && offset ? { skip: offset } : {}),
      orderBy: { id: 'asc' }, take: GROUP, select: ACCOUNT_FIELDS,
    })
    const eligible = owners.filter(u => settings(u) && (!background || allowsFollowUp(u, now.getTime(), false)))
    if (eligible.length) {
      let cursor: string | undefined
      for (;;) {
        // C4: also load legacy family meds stored with userId null; their
        // owner is resolved via familyMember -> family below and only
        // processed on the page that contains that owner, so escalation
        // works even before the backfill migration runs.
        const rows: (Omit<Medicine, 'ownerId'>)[] = await db.medication.findMany({
          where: {
            OR: [
              { userId: { in: eligible.map(u => u.id) } },
              { userId: null, familyMemberId: { not: null } },
            ],
            active: true, deletedAt: null,
            ...(cursor ? { id: { gt: cursor } } : {}) },
          select: { id: true, userId: true, familyMemberId: true, ...SCHEDULE_SELECT },
          orderBy: { id: 'asc' }, take: GROUP,
        })
        if (!rows.length) break
        const eligibleIds = new Set(eligible.map(u => u.id))
        const unresolved = rows.filter(m => !m.userId && m.familyMemberId)
        const familyOwners = new Map<string, string>()
        if (unresolved.length) {
          const members: { id: string; family: { ownerId: string; deletedAt: Date | null } | null }[] =
            await db.familyMember.findMany({
              where: { id: { in: [...new Set(unresolved.map(m => m.familyMemberId!))] } },
              select: { id: true, family: { select: { ownerId: true, deletedAt: true } } },
            })
          for (const member of members) {
            if (member.family && !member.family.deletedAt) {
              familyOwners.set(member.id, member.family.ownerId)
            }
          }
        }
        const meds: Medicine[] = rows.flatMap(m => {
          const ownerId = resolveMedicationOwnerId(
            m, m.familyMemberId ? familyOwners.get(m.familyMemberId) : null)
          return ownerId && eligibleIds.has(ownerId) ? [{ ...m, ownerId }] : []
        })
        const byId = new Map(meds.map(m => [m.id, m]))
        const byOwner = new Map(eligible.map(u => [u.id, u]))
        const doses: Dose[] = await db.reminder.findMany({
          where: { medicationId: { in: meds.map(m => m.id) }, status: 'pending', deletedAt: null,
            escalated: false, date: { gte: new Date(now.getTime() - 2 * 86400000), lte: new Date(now.getTime() + 86400000) } },
          select: { id: true, medicationId: true, reminderCount: true, date: true, time: true },
          orderBy: { id: 'asc' },
        })
        for (let i = 0; i < doses.length; i += 8) {
          await Promise.all(doses.slice(i, i + 8).map(async dose => {
            stats.checked++
            try {
              const med = byId.get(dose.medicationId)
              const owner = med && byOwner.get(med.ownerId)
              // C5: never escalate a dose on a non-due date (PRN, weekly /
              // interval off-day, outside the course) even if a legacy
              // reminder row exists for it.
              if (!med || !owner || !isMedicationDueOnDate(med, dose.date) ||
                  dueTime(dose, owner, now) === null) { stats.skipped++; return }
              const outcome = await processDose(dose, med, background, now)
              stats[outcome]++
            } catch { stats.failed++ }
          }))
        }
        if (rows.length < GROUP) break
        const last = rows[rows.length - 1].id
        if (last === cursor) throw new Error('Medication page did not advance')
        cursor = last
      }
    }
    if (!background || owners.length < GROUP) break
    offset += owners.length
    if (Date.now() >= deadline) return { ...stats, nextOffset: offset }
    const last = owners[owners.length - 1].id
    if (last === after) throw new Error('Follow-up page did not advance')
    after = last
  }
  return stats
}
