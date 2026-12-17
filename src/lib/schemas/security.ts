import { z } from 'zod'
import { dbId, dbIdOptional } from './ids'
import { isValidTimeZone } from '../doctor-availability'

// ── Lab bookings ─────────────────────────────────────────────────────

export const createLabBookingSchema = z.object({
  labId:       dbId,
  patientId:   dbIdOptional,
  scheduledAt: z.string().datetime('scheduledAt must be an ISO date/time'),
  tests: z.array(
    z.object({
      name:  z.string().min(1).max(200),
      price: z.number().positive('Test price must be positive'),
    })
  ).min(1, 'At least one test is required'),
  homeCollection: z.boolean().optional().default(false),
})

// ── Emergency / SOS ──────────────────────────────────────────────────

export const emergencySosSchema = z.object({
  location:    z.string().max(300).optional().nullable(),
  // H13: real device geolocation, only when the client actually has it.
  latitude:    z.number().min(-90).max(90).optional().nullable(),
  longitude:   z.number().min(-180).max(180).optional().nullable(),
  accuracyMeters: z.number().min(0).max(100000).optional().nullable(),
  notes:       z.string().max(1000).optional().nullable(),
  medicalInfo: z.string().max(1000).optional().nullable(),
  // Caretaker-initiated SOS on behalf of a family member.
  familyMemberId: dbIdOptional,
})

// ── Doctor: notes ────────────────────────────────────────────────────

export const createDoctorNoteSchema = z.object({
  patientId: dbId,
  content:   z.string().min(1, 'content is required').max(5000),
  type:      z.enum(['observation', 'diagnosis', 'follow-up']).default('observation'),
})

// ── Doctor: availability ─────────────────────────────────────────────

const timeRegex = /^([01]\d|2[0-3]):[0-5]\d$/

// A single wall-clock window. Zero-length and inverted windows are rejected.
const availabilityWindowSchema = z.object({
  start: z.string().regex(timeRegex, 'start must be HH:MM'),
  end:   z.string().regex(timeRegex, 'end must be HH:MM'),
}).refine(
  (window) => window.start < window.end,
  { message: 'end must be after start', path: ['end'] }
)

export const availabilityUpdateSchema = z.object({
  // The zone the weekly windows below are wall-clock times in. Null clears it
  // and the clinic falls back to America/New_York.
  timeZone: z
    .string()
    .trim()
    .max(64)
    .refine(isValidTimeZone, 'timeZone must be an IANA zone, e.g. America/New_York')
    .nullable()
    .optional(),
  schedule: z.array(
    z.object({
      day:   z.enum(['monday','tuesday','wednesday','thursday','friday','saturday','sunday']),
      slots: z.array(availabilityWindowSchema),
    }).refine(
      (entry) => {
        const sorted = [...entry.slots].sort((a, b) => a.start.localeCompare(b.start))
        for (let i = 1; i < sorted.length; i++) {
          if (sorted[i].start < sorted[i - 1].end) return false
        }
        return true
      },
      { message: 'availability windows must not overlap', path: ['slots'] }
    )
  ).min(1, 'Schedule array must not be empty'),
})

// ── Doctor: prescribe ────────────────────────────────────────────────

export const prescribeSchema = z.object({
  patientId:    dbIdOptional,
  patientEmail: z.string().email().max(254).optional().nullable(),
  medications: z.array(
    z.object({
      name:        z.string().min(1).max(200),
      dosage:      z.string().min(1).max(100),
      times:       z.array(z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/)).min(1),
      frequency:   z.string().max(60).optional().default('Daily'),
      instructions: z.string().max(500).optional().nullable(),
    })
  ).min(1, 'At least one medication is required'),
  notes:         z.string().max(2000).optional().nullable(),
  followUpDate:  z.string().datetime().optional().nullable(),
})

// ── Admin: doctor/lab actions ────────────────────────────────────────

export const adminActionSchema = z.object({
  id:     z.string().min(1, 'id is required'),
  action: z.enum(['approve', 'reject']),
  reason: z.string().max(500).optional().nullable(),
}).refine(
  data => data.action === 'approve' || (data.action === 'reject' && data.reason && data.reason.trim().length > 0),
  { message: 'reason is required for rejection', path: ['reason'] }
)

// ── Consult messages ─────────────────────────────────────────────────

export const consultMessageSchema = z.object({
  appointmentId: dbId,
  content:       z.string().min(1, 'content is required').max(5000),
})

// ── Prescription scan / identify-medicine ────────────────────────────

export const prescriptionScanSchema = z.object({
  image: z.string().min(1, 'image is required').max(10 * 1024 * 1024),
})

export const identifyMedicineSchema = z.object({
  image: z.string().min(1, 'image is required').max(10 * 1024 * 1024),
})