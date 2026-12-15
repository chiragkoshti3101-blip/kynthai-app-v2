import * as Sentry from '@sentry/nextjs'
import { browserErrorConsent, errorOptions } from './error-privacy'

let started = false

export function initSentry() {
  try {
    (window as unknown as Record<string, unknown>).__sentryDiag = {
      called: true,
      started,
      env: process.env.NODE_ENV,
      consent: browserErrorConsent(),
      hasDsn: Boolean(process.env.NEXT_PUBLIC_SENTRY_DSN),
    };
  } catch { /* diag only */ }
  if (started || process.env.NODE_ENV !== 'production' || !browserErrorConsent()) return
  const dsn = process.env.NEXT_PUBLIC_SENTRY_DSN
  if (!dsn || dsn === 'your-sentry-dsn-here') return
  try { (window as unknown as Record<string, unknown>).__sentryDiagPost = { aboutToCallInit: true }; } catch { /* diag only */ }
  Sentry.init({
    dsn,
    environment: 'production',
    ...errorOptions('browser'),
    replaysSessionSampleRate: 0,
    replaysOnErrorSampleRate: 0,
    integrations: defaults => defaults.filter(integration =>
      !['BrowserSession', 'Replay', 'Breadcrumbs', 'BrowserTracing', 'HttpClient'].includes(integration.name)),
    ignoreErrors: [
      'ResizeObserver loop limit exceeded',
      'ResizeObserver loop completed with undelivered notifications',
    ],
  })
  started = true
  try { (window as unknown as Record<string, unknown>).__sentryDiagPost = Object.assign((window as unknown as Record<string, unknown>).__sentryDiagPost || {}, { initialized: true }); } catch { /* diag only */ }
}

// No raw values or caller-supplied context in the manual reporting path.
export function captureError(error: Error | string, _context?: Record<string, unknown>): void {
  if (!started || !browserErrorConsent()) return
  const safe = new Error('Application error')
  if (error instanceof TypeError) safe.name = 'TypeError'
  else if (error instanceof RangeError) safe.name = 'RangeError'
  Sentry.captureException(safe)
}

export function captureMessage(_message: string, level: 'info' | 'warning' | 'error' = 'info'): void {
  if (!started || !browserErrorConsent()) return
  Sentry.captureMessage('Application error', level)
}
