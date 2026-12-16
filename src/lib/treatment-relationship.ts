import { db } from './db'

/**
 * Doctor–patient treatment relationship (audit C2).
 *
 * A doctor adding an existing patient by email/ID/phone creates an
 * *invitation*, not a treatment relationship. The invitation appointment
 * carries `pending_patient_acceptance` until the patient explicitly accepts
 * (POST /api/doctors/patients/invitations/:appointmentId), at which point it
 * becomes an ordinary `pending` appointment awaiting doctor confirmation.
 *
 * Only patient-consented appointments count as a treatment link:
 *  - `pending`      — booked by the patient (their act of booking is consent
 *                     to this doctor), or a doctor invitation the patient has
 *                     accepted;
 *  - `confirmed` / `rescheduled` / `completed` — established care.
 *
 * `pending_patient_acceptance`, `cancelled` and `no_show` never grant chart,
 * document, prescription-history, notes, nudge or prescribing access. Every
 * relationship check must go through these constants/helpers — an unfiltered
 * "any appointment exists" query re-opens C2 (and also leaks via cancelled
 * appointments).
 */
export const DOCTOR_INVITATION_STATUS = 'pending_patient_acceptance' as const

export const TREATMENT_LINK_APPOINTMENT_STATUSES = [
  'pending',
  'confirmed',
  'rescheduled',
  'completed',
] as const

export type TreatmentLinkAppointmentStatus =
  (typeof TREATMENT_LINK_APPOINTMENT_STATUSES)[number]

export function isTreatmentLinkStatus(status: string | null | undefined): boolean {
  return (TREATMENT_LINK_APPOINTMENT_STATUSES as readonly string[]).includes(
    status ?? '',
  )
}

export function isDoctorInvitationStatus(status: string | null | undefined): boolean {
  return status === DOCTOR_INVITATION_STATUS
}

/** Prisma/adapter `where` fragment for a consented appointment link. */
export function treatmentLinkAppointmentWhere(doctorProfileId: string, patientId: string) {
  return {
    doctorId: doctorProfileId,
    patientId,
    status: { in: [...TREATMENT_LINK_APPOINTMENT_STATUSES] },
    deletedAt: null,
  }
}

/**
 * True when the doctor may access the patient's clinical data: a consented
 * appointment link, or (legacy) a prescription this doctor already issued.
 * Prescribing itself requires the appointment link — see
 * `hasConsentedAppointmentLink` — so a prescription can no longer be minted
 * from an unaccepted invitation to bootstrap access.
 */
export async function hasTreatmentRelationship(
  doctorProfileId: string,
  patientId: string,
): Promise<boolean> {
  const [appointment, prescription] = await Promise.all([
    db.appointment.findFirst({
      where: treatmentLinkAppointmentWhere(doctorProfileId, patientId),
      select: { id: true },
    }),
    db.prescription.findFirst({
      where: { doctorId: doctorProfileId, patientId },
      select: { id: true },
    }),
  ])
  return Boolean(appointment || prescription)
}

/** Appointment-only link; required before prescribing. */
export async function hasConsentedAppointmentLink(
  doctorProfileId: string,
  patientId: string,
): Promise<boolean> {
  const appointment = await db.appointment.findFirst({
    where: treatmentLinkAppointmentWhere(doctorProfileId, patientId),
    select: { id: true },
  })
  return Boolean(appointment)
}
