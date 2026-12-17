/**
 * SOS honesty helpers (audit H13): real geolocation only when the client
 * actually provides it, placeholder "locations" are dropped, and delivery
 * summaries never claim someone was notified when they were not.
 */

const PLACEHOLDER_LOCATIONS = new Set([
  'patient app',
  'caretaker app',
  'unknown',
  'n/a',
])

export interface SosLocationInput {
  location?: string | null
  latitude?: number | null
  longitude?: number | null
  accuracyMeters?: number | null
}

export interface SosLocation {
  /** Human/shareable location text, or null when none was shared. */
  text: string | null
  shared: boolean
  source: 'geolocation' | 'client_text' | 'none'
}

export function resolveSosLocation(input: SosLocationInput): SosLocation {
  const { latitude, longitude } = input
  if (
    typeof latitude === 'number' && Number.isFinite(latitude) &&
    latitude >= -90 && latitude <= 90 &&
    typeof longitude === 'number' && Number.isFinite(longitude) &&
    longitude >= -180 && longitude <= 180
  ) {
    const accuracy =
      typeof input.accuracyMeters === 'number' &&
      Number.isFinite(input.accuracyMeters) && input.accuracyMeters > 0
        ? ` (accurate to about ${Math.round(input.accuracyMeters)} m)`
        : ''
    return {
      text: `https://maps.google.com/?q=${latitude},${longitude}${accuracy}`,
      shared: true,
      source: 'geolocation',
    }
  }
  const text = typeof input.location === 'string' ? input.location.trim() : ''
  if (text && !PLACEHOLDER_LOCATIONS.has(text.toLowerCase()) &&
      !/^caretaker app\b/i.test(text)) {
    return { text, shared: true, source: 'client_text' }
  }
  return { text: null, shared: false, source: 'none' }
}

export interface SosRecipientResult {
  name: string
  pushDelivered: boolean
  smsDelivered: boolean
  delivered: boolean
}

export function summarizeSosDelivery(
  recipients: SosRecipientResult[],
  locationShared: boolean,
): { message: string; deliveredCount: number; recipientCount: number } {
  const deliveredCount = recipients.filter((r) => r.delivered).length
  const recipientCount = recipients.length
  const locationNote = locationShared
    ? 'Your location was included.'
    : 'Location was not shared.'
  if (recipientCount === 0) {
    return {
      deliveredCount,
      recipientCount,
      message: `SOS recorded, but no family members with accounts could be notified. ${locationNote} Contact local emergency services yourself if this is an emergency.`,
    }
  }
  if (deliveredCount === 0) {
    return {
      deliveredCount,
      recipientCount,
      message: `SOS recorded, but delivery to your ${recipientCount} family contact${recipientCount === 1 ? '' : 's'} could not be confirmed. ${locationNote} Contact local emergency services yourself if this is an emergency.`,
    }
  }
  if (deliveredCount < recipientCount) {
    return {
      deliveredCount,
      recipientCount,
      message: `SOS delivered to ${deliveredCount} of ${recipientCount} family contacts. ${locationNote}`,
    }
  }
  return {
    deliveredCount,
    recipientCount,
    message: `SOS delivered to all ${recipientCount} family contact${recipientCount === 1 ? '' : 's'}. ${locationNote}`,
  }
}

/** Minutes after which an unacknowledged SOS is re-alerted once. */
export const SOS_RE_ALERT_AFTER_MINUTES = 10
/** Dedupe window: repeat SOS taps within this window reuse the alert. */
export const SOS_DEDUPE_WINDOW_MS = 2 * 60 * 1000
