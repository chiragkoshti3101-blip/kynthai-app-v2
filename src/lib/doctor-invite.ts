import { randomBytes } from 'node:crypto'

/** Shareable doctor invite slug: dr-<name>-<random>, URL-safe. */
export function makeDoctorInviteSlug(name: string | null | undefined): string {
  const base = (name || 'doctor')
    .toLowerCase()
    .replace(/^dr\.?\s+/, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 32) || 'doctor'
  return `dr-${base}-${randomBytes(4).toString('hex')}`
}

export function isDoctorInviteSlug(value: string): boolean {
  return /^dr-[a-z0-9-]{3,48}$/.test(value)
}

export function doctorInviteUrl(origin: string, slug: string): string {
  return `${origin.replace(/\/$/, '')}/dr/${slug}`
}

/**
 * SMS/WhatsApp invite templates — prepared but NOT sent: no configured
 * SMS/WhatsApp escalation path exists yet (notifications keep those
 * channels disabled). When enabled, reserve segments via
 * reserveSmsSegments (Plus 30/mo, Family 100/mo) before sending.
 * Keep under 160 chars = 1 segment.
 */
export const DOCTOR_INVITE_SMS_TEMPLATE =
  'Your doctor recommended Kynthai for medication reminders. Join free: {url} Reply STOP to opt out'
export const DOCTOR_INVITE_WHATSAPP_TEMPLATE =
  'Your doctor recommended Kynthai for medication reminders and family missed-dose alerts. Join free: {url}'
