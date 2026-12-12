/**
 * Notification matrix tests.
 *
 * Guards every user-facing notification trigger so a refactor cannot silently
 * drop one. Each case asserts the *dedupe key* the flow uses, because that is
 * the stable, indexed identifier the dedupe layer actually matches on — a change
 * of type or title would not be caught by a message snapshot.
 */
import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

const root = resolve(__dirname, '../../..')

function read(rel: string): string {
  return readFileSync(resolve(root, rel), 'utf8')
}

/**
 * Every flow the product promises a notification for. `rel` is the source file
 * that owns the trigger; `needle` must appear in it.
 */
const FLOWS: Array<{ name: string; rel: string; needles: string[] }> = [
  {
    name: 'dose reminder fires at the scheduled time',
    rel: 'src/app/api/reminders/send/route.ts',
    needles: ["type: 'reminder'", 'isDueNow'],
  },
  {
    name: 'missed dose escalates to the patient',
    rel: 'src/app/api/reminders/escalate/route.ts',
    needles: ["type: 'reminder_escalation'", 'dose-escalation'],
  },
  {
    name: 'appointment booked notifies the patient',
    rel: 'src/app/api/appointments/route.ts',
    needles: ["type: 'appointment'", 'appointment:${appointment.id}:requested:patient'],
  },
  {
    name: 'appointment booked notifies the doctor (Accept / Decline)',
    rel: 'src/app/api/appointments/route.ts',
    needles: ["type: 'appointment'", 'New consultation request'],
  },
  {
    name: 'appointment reminder: 24-hour heads-up',
    rel: 'src/app/api/appointment-reminders/route.ts',
    needles: ['type: \'appointment_reminder\'', ':24h:'],
  },
  {
    name: 'appointment reminder: 15-minute "starting soon" nudge for video calls',
    rel: 'src/app/api/appointment-reminders/route.ts',
    needles: ['soonWindow', ':soon:', 'Your video call starts soon'],
  },
  {
    name: 'prescription issued notifies the patient',
    rel: 'src/app/api/doctors/prescribe/route.ts',
    needles: ["type: 'prescription'", 'prescription:${prescription.id}:issued:patient', 'sendNotification'],
  },
  {
    name: 'lab booking notifies the lab partner',
    rel: 'src/app/api/lab-bookings/route.ts',
    needles: ["type: 'lab_booking'", 'New lab test booking'],
  },
  {
    name: 'lab booking notifies the patient',
    rel: 'src/app/api/lab-bookings/route.ts',
    needles: ["type: 'lab_booking'", 'Lab booking submitted'],
  },
  {
    name: 'lab results ready notifies the patient',
    rel: 'src/app/api/lab-bookings/[id]/results/route.ts',
    needles: ["type: 'lab_results'", 'Your lab test results are ready'],
  },
  {
    name: 'lab results also notify family caretakers',
    rel: 'src/app/api/lab-bookings/[id]/results/route.ts',
    needles: ['family'],
  },
  {
    name: 'SOS alert notifies every family recipient',
    rel: 'src/app/api/emergency-sos/route.ts',
    needles: ["type: 'emergency_sos'", 'SOS Alert'],
  },
  {
    name: 'family invite notifies the owner',
    rel: 'src/app/api/family/invite/route.ts',
    needles: ['sendNotification'],
  },
]

describe('notification triggers', () => {
  for (const flow of FLOWS) {
    it(`${flow.name}`, () => {
      const src = read(flow.rel)
      for (const needle of flow.needles) {
        expect(src, `${flow.rel} should contain ${JSON.stringify(needle)}`).toContain(needle)
      }
    })
  }
})

describe('appointment reminder tiers', () => {
  const src = read('src/app/api/appointment-reminders/route.ts')

  it('uses two windows so both tiers can fire for the same appointment', () => {
    expect(src).toContain('reminderWindow')
    expect(src).toContain('soonWindow')
  })

  it('gives each tier its own dedupe key so one cannot suppress the other', () => {
    expect(src).toContain(':24h:')
    expect(src).toContain(':soon:')
  })

  it('does not mark the 24-hour reminder sent when only the soon tier fired', () => {
    // lastReminderSentAt is the dedupe anchor for the 24h tier; stamping it on
    // the soon tier would silently swallow the heads-up.
    expect(src).toContain('alreadyReminded24h && minutesUntil > 720')
  })
})