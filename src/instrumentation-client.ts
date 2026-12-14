import { browserErrorConsent, COOKIE_CONSENT_KEY } from './lib/error-privacy'

function startIfAllowed() {
  if (!process.env.NEXT_PUBLIC_SENTRY_DSN || !browserErrorConsent()) return
  void import('./lib/sentry').then(({ initSentry }) => initSentry()).catch(() => {})
}

if (typeof window !== 'undefined' && process.env.NODE_ENV === 'production') {
  startIfAllowed()
  window.addEventListener('kynthai-consent-change', startIfAllowed)
  window.addEventListener('storage', event => {
    if (event.key === COOKIE_CONSENT_KEY) startIfAllowed()
  })
}
