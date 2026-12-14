// Shared browser/edge/server policy. Reconstruct events from a fixed set of
// fields instead of trying to detect health data in arbitrary SDK objects.
export const COOKIE_CONSENT_KEY = 'kynthai-cookie-consent-v1'
export const COOKIE_CONSENT_LIFETIME = 365 * 24 * 60 * 60 * 1000

export function browserErrorConsent(): boolean {
  if (typeof window === 'undefined') return false
  try {
    const consent = JSON.parse(window.localStorage.getItem(COOKIE_CONSENT_KEY) || 'null')
    const age = Date.now() - consent?.timestamp
    return consent?.accepted === true && consent?.errorTracking === true &&
      Number.isSafeInteger(consent.timestamp) && age >= 0 && age < COOKIE_CONSENT_LIFETIME
  } catch { return false }
}

type Site = 'browser' | 'server' | 'edge'
type EventFields = {
  event_id?: string
  timestamp?: number
  exception?: { values?: Array<{ type?: string }> }
}
const classes = new Set(['TypeError', 'RangeError', 'ReferenceError', 'SyntaxError', 'URIError', 'AbortError', 'TimeoutError'])

export function errorOptions(site: Site) {
  return {
    sendDefaultPii: false,
    sendClientReports: false,
    enableLogs: false,
    maxBreadcrumbs: 0,
    attachStacktrace: false,
    tracesSampleRate: 0,
    profilesSampleRate: 0,
    tracePropagationTargets: [],
    beforeBreadcrumb: () => null,
    beforeSendTransaction: () => null,
    beforeSend(event: EventFields) {
      // A previously initialized browser can lose consent at any time.
      if (site === 'browser' && !browserErrorConsent()) return null
      const candidate = event.exception?.values?.[0]?.type
      const category = candidate && classes.has(candidate) ? candidate : 'Error'
      return {
        ...(event.event_id && /^[a-f0-9]{32}$/i.test(event.event_id) ? { event_id: event.event_id } : {}),
        ...(Number.isFinite(event.timestamp) ? { timestamp: event.timestamp } : {}),
        // Sentry represents exception events with an undefined discriminator.
        type: undefined,
        message: `Kynthai ${site} ${category}`,
        level: 'error' as const,
        environment: 'production',
        tags: { runtime: site, category },
        fingerprint: ['kynthai', site, category],
      }
    },
  }
}
