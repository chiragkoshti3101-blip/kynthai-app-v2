import { NextRequest } from 'next/server';
// import type { Prisma } from '@prisma/client';
import { db } from '@/lib/db';
import { logAudit } from '@/lib/auth';
import { sanitizeText, rateLimit } from '@/lib/security';
import { parseTimes } from '@/lib/parse-times'
import { ensureTodayRemindersForMed, localReminderDate } from '@/lib/ensure-reminders';
import {
  requireAuth,
  requireAuthWithCsrf,
  jsonError,
  jsonOk,
  readJson,
  audit,
  checkConsent,
  jsonPage,
} from '@/lib/api-helpers';
import { createMedicationSchema, medicationsQuerySchema } from '@/lib/schemas';
import { scheduleDataForWrite, isMedicationDueOnDate } from '@/lib/medication-schedule';
import { canAddMedicationCount, entitlementsFor } from '@/lib/entitlements';
import { resolvePatientTimezone } from '@/lib/reminder-clock';
import { isIllegibleDosage } from '@/lib/scan-review';
export const dynamic = 'force-dynamic';

// SECURITY: cap the number of reminder times per medication to prevent
// runaway reminder creation (each time → a daily Reminder row per med).
const MAX_TIMES_PER_MED = 12;
const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;

// GET /api/medications?userId=...&familyMemberId=...
// Returns medications for the session user (or a family member they own).
export async function GET(req: NextRequest) {
  const limited = rateLimit(req);
  if (limited) return limited;

  const { response, user } = await requireAuth(req);
  if (response || !user) return response!;
  const u = user!;

  const consentErr = checkConsent(u);
  if (consentErr) return consentErr;

  const sp = req.nextUrl.searchParams;
  const userId = sp.get('userId')?.trim();
  const familyMemberId = sp.get('familyMemberId')?.trim();
  const activeParam = sp.get('active')?.trim();

  // Validate query with Zod
  const qpResult = medicationsQuerySchema.safeParse({
    userId: userId || undefined,
    familyMemberId: familyMemberId || undefined,
    active: activeParam || undefined,
    cursor: sp.get('cursor')?.trim() || undefined,
    limit: sp.get('limit') || undefined,
    fields: sp.get('fields')?.trim() || undefined,
  });
  if (!qpResult.success) {
    const issues = qpResult.error.issues.map((i: any) => ({
      field: i.path.join('.'),
      message: i.message,
    }));
    return jsonError('Invalid query parameters', 400, 'VALIDATION_ERROR', { issues });
  }
  const { cursor, limit, fields: _fields } = qpResult.data;
  const _active = qpResult.data.active;

  if (userId && userId !== u.id) {
    return jsonError('Forbidden — userId must match session', 403);
  }

  // Family reads must use the same ownership policy as writes (IDOR guard).
  if (familyMemberId) {
    const member = await db.familyMember.findUnique({
      where: { id: familyMemberId }, include: { family: true },
    });
    if (!member || member.family?.ownerId !== u.id) {
      return jsonError('Forbidden — family member does not belong to your family', 403);
    }
  }
  try {
    const meds = await db.medication.findMany({
      where: {
        ...(familyMemberId ? { familyMemberId } : { userId: u.id }),
        ...(_active === 'all' ? {} : { active: _active === 'true' }),
      },
      orderBy: { createdAt: 'desc' }, take: limit,
      ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
    });
    return jsonOk(meds.map((m: any) => ({ ...m, times: parseTimes(m.times) })));
  } catch {
    return jsonError('Failed to fetch medications', 500);
  }
}

// POST /api/medications — create a medication
export async function POST(req: NextRequest) {
  const limited = rateLimit(req);
  if (limited) return limited;

  const { response, user } = await requireAuthWithCsrf(req);
  if (response || !user) return response!;
  const u = user!;

  const consentErr = checkConsent(u);
  if (consentErr) return consentErr;

  const rawBody = await readJson(req);
  if (!rawBody) return jsonError('Invalid JSON', 400, 'INVALID_JSON');
  const schemaResult = createMedicationSchema.safeParse(rawBody);
  if (!schemaResult.success) {
    const fields: Record<string, string> = {};
    for (const issue of schemaResult.error.issues) {
      fields[String(issue.path.join('.') || 'body')] = issue.message;
    }
    return jsonError('Validation failed', 422, 'VALIDATION_ERROR', { fields });
  }
  const body = schemaResult.data as Record<string, unknown>;
  const name = sanitizeText(body.name as string, 120);
  const dosage = sanitizeText(body.dosage as string, 60);
  if (!name) return jsonError('Medication name is required', 400);
  if (!dosage) return jsonError('Dosage is required', 400);
  // H14: never store an illegible/placeholder dosage from a scan.
  if (isIllegibleDosage(dosage)) {
    return jsonError(
      'Dosage was not legible. Enter the exact strength from the prescription or ask a pharmacist — it will not be guessed.',
      422,
      'ILLEGIBLE_DOSAGE',
    );
  }

  // H10/M3: medication cap from the single entitlement source
  // (Free 10 active total; Plus/Family Pro unlimited).
  if (entitlementsFor(u.subscriptionTier).maxMedications !== null) {
    const existingCount = await db.medication.count({
      where: { userId: u.id, active: true, deletedAt: null },
    });
    if (!canAddMedicationCount(u.subscriptionTier, existingCount)) {
      return jsonError(
        'Free tier allows up to 10 medications. Upgrade to Plus for unlimited medications.',
        403,
        'PLAN_LIMIT_REACHED',
      );
    }
  }

  // H14: no silent 09:00 — empty/invalid times are rejected (schema also
  // enforces at least one HH:MM time).
  const times: string[] = Array.isArray(body.times)
    ? body.times
        .slice(0, MAX_TIMES_PER_MED)
        .map((t: any) => sanitizeText(String(t), 10))
        .filter(t => TIME_RE.test(t))
    : [];
  if (times.length === 0) {
    return jsonError(
      'At least one dose time is required — no default time is substituted.',
      422,
      'DOSE_TIME_REQUIRED',
    );
  }

  let familyMemberId: string | null = null;
  let reminderTimezone = u.timezone;
  if (body.familyMemberId) {
    const member = await db.familyMember.findUnique({
      where: { id: body.familyMemberId as string },
      include: { family: true },
    });
    if (!member || member.family.ownerId !== u.id) {
      return jsonError('Forbidden — family member does not belong to your family', 403);
    }
    familyMemberId = member.id;
    const [owner, linked] = await Promise.all([
      db.user.findUnique({
        where: { id: member.family.ownerId },
        select: { timezone: true },
      }),
      member.userId
        ? db.user.findUnique({ where: { id: member.userId }, select: { timezone: true } })
        : Promise.resolve(null),
    ]);
    // H7: patient zone first, then linked account, then owner.
    reminderTimezone = resolvePatientTimezone(member.timezone, linked?.timezone, owner?.timezone);
  }

  // Structured schedule (C5): explicit fields win, otherwise derive from
  // the legacy frequency string anchored at the owner's local today.
  const frequency = sanitizeText(body.frequency, 60) || 'Daily';
  const schedule = scheduleDataForWrite(
    { ...(body as Record<string, unknown>), frequency } as Parameters<typeof scheduleDataForWrite>[0],
    localReminderDate(reminderTimezone).slice(0, 10),
  );

  const med = await db.medication.create({
    data: {
      // Owner is always the creating account (the family owner on the
      // familyMemberId path, enforced above) — never null (C4).
      userId: u.id,
      familyMemberId,
      name,
      dosage,
      times: JSON.stringify(times),
      frequency,
      ...schedule,
      instructions: sanitizeText(body.instructions, 500) || null,
      notes: sanitizeText(body.notes, 500) || null,
      color: sanitizeText(body.color, 30) || 'emerald',
      stockRemaining:
        body.stockRemaining !== undefined ? (Number(body.stockRemaining) ?? null) : undefined,
      timeWindowEnd: (body.timeWindowEnd as string) || '09:00',
      reminderInterval: Number(body.reminderInterval) || 10,
      active: true,
    },
  });

  await logAudit(u.id, 'medication.create', `med=${med.id}`);
  try {
    const todayIso = localReminderDate(reminderTimezone);
    if (isMedicationDueOnDate(schedule, todayIso)) {
      await ensureTodayRemindersForMed(med.id, times, todayIso, schedule);
    }
  } catch {
    /* reminder rows are best-effort; cron backfills */
  }
  return jsonOk({ ...med, times: parseTimes(med.times) });
}
