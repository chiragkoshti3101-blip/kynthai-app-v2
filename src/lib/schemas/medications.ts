import { z } from 'zod'
import { dbId, dbIdOptional } from './ids'

const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/

const medicationBase = {
  name:             z.string().min(1, 'Medication name is required').max(120),
  dosage:           z.string().min(1, 'Dosage is required').max(60),
  frequency:        z.string().max(60).optional().default('Daily'),
  instructions:     z.string().max(500).optional().nullable(),
  notes:            z.string().max(500).optional().nullable(),
  color:            z.string().max(30).optional().default('emerald'),
  active:           z.boolean().optional().default(true),
  stockRemaining:   z.number().int().nonnegative().optional().nullable(),
}

// H14: dose times are mandatory and explicit. There is no silent 09:00
// default — an unreadable prescription must be completed by a human.
const timeSchema = z.preprocess(
  (v) => (Array.isArray(v) ? v : v === undefined ? undefined : [v]),
  z.array(z.string().regex(TIME_RE, 'Time must be HH:MM format'))
    .min(1, 'At least one dose time is required — no default time is substituted')
)

/**
 * Structured schedule (C5). All optional: when omitted the server derives
 * them from the legacy `frequency` string (see medication-schedule.ts).
 * 'custom' is an alias resolved server-side (days -> weekly,
 * intervalDays -> interval). Dates are calendar dates, YYYY-MM-DD.
 */
const scheduleDate = z.string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be YYYY-MM-DD')
  .refine((v) => {
    const [y, m, d] = v.split('-').map(Number)
    const date = new Date(Date.UTC(y, m - 1, d))
    return date.getUTCFullYear() === y && date.getUTCMonth() === m - 1 && date.getUTCDate() === d
  }, 'Date must be a real calendar date')

export const medicationScheduleSchema = {
  scheduleType: z.enum(['daily', 'weekly', 'interval', 'prn', 'custom']).optional(),
  daysOfWeek:   z.array(z.number().int().min(0).max(6)).max(7).optional(),
  intervalDays: z.number().int().min(1).max(365).optional(),
  startDate:    scheduleDate.optional().nullable(),
  endDate:      scheduleDate.optional().nullable(),
}

function refineSchedule<T extends { startDate?: string | null; endDate?: string | null }>(
  schema: z.ZodType<T>,
) {
  return schema.refine(
    (v) => !v.startDate || !v.endDate || v.endDate >= v.startDate,
    { message: 'endDate must be on or after startDate', path: ['endDate'] },
  )
}

/** H-H:MM string like 09:00 — used by the timeWindowEnd field */
const hmString = z.preprocess(
  (v) => (typeof v === 'string' && TIME_RE.test(v) ? v : '09:00'),
  z.string().regex(TIME_RE)
)

/** POST /api/medications — create a new medication */
export const createMedicationSchema = refineSchedule(z.object({
  ...medicationBase,
  ...medicationScheduleSchema,
  times:            timeSchema,
  familyMemberId:   dbIdOptional,
  timeWindowEnd:    hmString,
  reminderInterval: z.number().int().min(1).max(1440).optional().default(10),
}))

/** PUT /api/medications/[id] — update (all fields optional, partial) */
export const updateMedicationSchema = refineSchedule(z.object({
  ...medicationScheduleSchema,
  name:             z.string().min(1).max(120).optional(),
  dosage:           z.string().min(1).max(60).optional(),
  times:            z.array(z.string().regex(TIME_RE)).optional(),
  frequency:        z.string().max(60).optional(),
  instructions:     z.string().max(500).optional().nullable(),
  notes:            z.string().max(500).optional().nullable(),
  color:            z.string().max(30).optional(),
  active:           z.boolean().optional(),
  stockRemaining:   z.number().int().nonnegative().optional().nullable(),
}))

/** GET /api/medications — query parameters */
export const medicationsQuerySchema = z.object({
  userId:         dbIdOptional,
  familyMemberId: dbId.optional(),
  active:         z.enum(['true','false','all']).optional().default('all'),
  cursor:         z.string().optional(),
  limit:          z.coerce.number().int().min(1).max(100).optional().default(20),
  fields:         z.string().optional(),
})
