'use client'

export function initConsentAwareTelemetry() {
  if (typeof window === 'undefined') return

  try {
    const raw = localStorage.getItem('kynthai-consent')
    if (!raw) return
    const consent = JSON.parse(raw)
    const analyticsEnabled = !!consent.analytics
    // Browser diagnostics are initialized separately by instrumentation-client.

    if (analyticsEnabled) {
      import('./analytics').then(({ analytics }) => analytics.init()).catch(() => {})
    }
  } catch {
    // ignore storage/parse errors
  }
}
