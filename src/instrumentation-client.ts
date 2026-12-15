import { initSentry } from './lib/sentry'
import { browserErrorConsent, COOKIE_CONSENT_KEY } from './lib/error-privacy'

function startIfAllowed() {
  if (!browserErrorConsent()) return
  // Static import on purpose. The previous `void import('./lib/sentry')` let
  // webpack split this into three chunks, one of which never resolved at
  // runtime, so the whole promise silently rejected into a `.catch(() => {})`
  // and the browser SDK was never initialised. The SDK chunk is already part
  // of every page load, so this removes a failure mode without adding weight.
  initSentry()
}

if (typeof window !== 'undefined' && process.env.NODE_ENV === 'production') {
  startIfAllowed()
  window.addEventListener('kynthai-consent-change', startIfAllowed)
  window.addEventListener('storage', event => {
    if (event.key === COOKIE_CONSENT_KEY) startIfAllowed()
  })
}
