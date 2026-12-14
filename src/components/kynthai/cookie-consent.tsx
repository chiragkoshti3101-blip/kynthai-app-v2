/**
 * CookieConsent — US privacy compliance banner (CCPA/CPRA + US privacy).
 *
 * Shows on first visit, asks for consent before setting non-essential
 * cookies. Stores the user's choice in localStorage for 12 months.
 *
 * CALIFORNIA CONSUMER RIGHTS: California residents have the right to opt
 * out of the sale or sharing of personal information under CCPA/CPRA.
 * Health data is treated as Protected Health Information (sensitive health data) under
 * US privacy and the HITECH Act, which impose heightened security safeguards.
 *
 * FLOW: "Accept all" is explicit opt-in (enables analytics/marketing
 * cookies). "Essential only" opts the user out of non-essential cookies.
 * "Manage" opens the cookie preferences page. The close/dismiss button
 * acts as a rejection (essential only).
 *
 * Essential cookies (authentication, session, preferences) are always
 * active because they are strictly necessary for the service to function.
 * All non-essential cookies and scripts are gated on hasConsented().
 */

'use client'

import * as React from 'react'
import { Cookie, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { useAppStore } from '@/lib/store'
import { usePathname, useRouter } from 'next/navigation'

import { COOKIE_CONSENT_KEY as CONSENT_KEY, COOKIE_CONSENT_LIFETIME as CONSENT_EXPIRY_MS } from '@/lib/error-privacy'

// Founder P0: the banner must ask ONCE per session, not re-prompt after every
// navigation/tab switch. Until the user answers, this sessionStorage flag
// keeps the banner from re-showing for the rest of the browsing session.
// After an answer, the 12-month localStorage record handles it permanently.
const SESSION_SHOWN_KEY = 'kynthai-cookie-banner-shown-session-v1'

// Public routes where a cookie banner would obscure essential UX.
const PUBLIC_PATHS = ['/login', '/register', '/pricing', '/checkout', '/privacy', '/terms', '/cookies', '/accessibility', '/medical-disclaimer', '/grievance', '/refund-cancellation', '/forgot-password', '/reset-password']

interface ConsentRecord {
  accepted: boolean
  errorTracking?: boolean
  timestamp: number
}

function getStoredConsent(): ConsentRecord | null {
  if (typeof window === 'undefined') return null
  try {
    const raw = localStorage.getItem(CONSENT_KEY)
    if (!raw) return null
    const parsed: ConsentRecord = JSON.parse(raw)
    if (!Number.isSafeInteger(parsed?.timestamp) || typeof parsed?.accepted !== 'boolean' ||
        parsed.timestamp > Date.now() || Date.now() - parsed.timestamp >= CONSENT_EXPIRY_MS) {
      localStorage.removeItem(CONSENT_KEY)
      return null
    }
    return parsed
  } catch {
    return null
  }
}

function setStoredConsent(accepted: boolean) {
  if (typeof window === 'undefined') return
  const record: ConsentRecord = { accepted, errorTracking: accepted, timestamp: Date.now() }
  localStorage.setItem(CONSENT_KEY, JSON.stringify(record))
  window.dispatchEvent(new CustomEvent('kynthai-consent-change', { detail: { accepted } }))
}

/**
 * hasConsented — call this before loading any non-essential (analytics,
 * marketing, advertising) cookies or scripts.
 * Returns true only for accepted=true AND non-expired consent.
 *
 *   if (hasConsented()) { initAnalytics() }
 */
export function hasConsented(): boolean {
  if (typeof window === 'undefined') return false
  const stored = getStoredConsent()
  return stored?.accepted ?? false
}

/**
 * COMPLIANCE: denyNonEssentialCookies — purge any non-essential cookies
 * that may have been set without consent or after explicit rejection.
 */
export function denyNonEssentialCookies(): void {
  if (typeof window === 'undefined') return
  const nonEssentialNames = [
    '_ga', '_gid', '_gat', '_gtag_*',
    'fbp', 'fbc',
    'ads_prefs',
    'li_sugr', 'liap',
  ]
  for (const name of nonEssentialNames) {
    // Encode the wildcard-derived prefix before it is used for comparison and
    // written back into a cookie header, and refuse an empty prefix — an empty
    // prefix would make startsWith('') true for every cookie on the page.
    const rawPrefix = name.replace('*', '')
    if (!rawPrefix) continue
    const prefix = encodeURIComponent(rawPrefix)
    document.cookie.split(';').forEach((c) => {
      const rawName = c.split('=')[0]?.trim() ?? ''
      if (!rawName) return
      const cookieName = encodeURIComponent(rawName)
      const matches = cookieName === prefix || (name.endsWith('*') && cookieName.startsWith(prefix))
      if (matches) {
        const expired = cookieName + '=;expires=Thu, 01 Jan 1970 00:00:00 GMT;path=/'
        document.cookie = expired
        document.cookie = expired + ';domain=' + window.location.hostname
      }
    })
  }
}

export function clearCookieConsent() {
  if (typeof window === 'undefined') return
  localStorage.removeItem(CONSENT_KEY)
  denyNonEssentialCookies()
}

export function CookieConsent() {
  const pathname = usePathname()
  const { setScreen } = useAppStore()
  const router = useRouter()
  const [visible, setVisible] = React.useState(false)

  // Suppress the banner while the first-run onboarding flow is on screen:
  // a signed-in user who hasn't completed onboarding sees the Welcome/role
  // flow instead of the portal, and the banner would obscure it.
  const user = useAppStore((s) => s.user)
  const onboardingComplete = useAppStore((s) => s.onboardingComplete)

  // Don't show the cookie banner on public utility pages — it would obscure
  // essential page content (login form, legal pages, pricing, etc.).
  React.useEffect(() => {
    const stored = getStoredConsent()
    const isPublic = PUBLIC_PATHS.some((p) => pathname === p || pathname.startsWith(p + '/'))
    const inOnboarding = !!user && !onboardingComplete
    // Suppress when a full-screen medication alarm is active — stacking the
    // cookie banner under a z-9999 alarm overlay is a terrible first impression.
    const alarmActive = typeof document !== 'undefined' && !!document.querySelector('[role="alertdialog"]')
    // Already surfaced this session? Never nag again until it is answered.
    let shownThisSession = false
    try {
      shownThisSession = sessionStorage.getItem(SESSION_SHOWN_KEY) === '1'
    } catch {
      shownThisSession = false
    }
    if (!stored && !shownThisSession && !isPublic && !inOnboarding && !alarmActive) {
      const timer = setTimeout(() => {
        try {
          sessionStorage.setItem(SESSION_SHOWN_KEY, '1')
        } catch {
          /* storage unavailable — banner still shows this mount */
        }
        setVisible(true)
      }, 1500)
      return () => clearTimeout(timer)
    }
    setVisible(false)
    if (stored && !stored.accepted) {
      denyNonEssentialCookies()
    }
    return undefined;
  }, [pathname])

  function accept() {
    setStoredConsent(true)
    setVisible(false)
  }

  function reject() {
    denyNonEssentialCookies()
    setStoredConsent(false)
    setVisible(false)
  }

  function manage() {
    clearCookieConsent()
    setVisible(false)
    router.push('/cookies')
  }

  if (!visible) return null

  const isPortal = /^\/(patient|doctor|lab|caretaker|family|admin)(\/|$)/.test(pathname || '')

  // Compact bottom bar — stays at the viewport edge so it never covers the
  // hero CTA. Portal routes float above the bottom tab bar; public routes
  // pin to the true bottom with safe-area padding for notched phones.
  return (
    <div
      role="dialog"
      aria-label="Cookie consent"
      aria-live="polite"
      className={
        isPortal
          ? 'fixed inset-x-0 z-40 px-3 pb-[calc(0.75rem+env(safe-area-inset-bottom,0px))] pt-2 animate-in slide-in-from-bottom-4 duration-300 bottom-[calc(5.75rem+env(safe-area-inset-bottom,0px))]'
          : 'fixed inset-x-0 bottom-0 z-[60] px-3 pb-[calc(0.75rem+env(safe-area-inset-bottom,0px))] pt-2 animate-in slide-in-from-bottom-4 duration-300'
      }
    >
      <Card className="mx-auto max-w-3xl border-emerald-500/30 shadow-2xl bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/90">
        <CardContent className="p-3 sm:p-3.5">
          <div className="flex items-start gap-2.5 sm:gap-3">
            <div className="hidden sm:flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-600">
              <Cookie className="h-4 w-4" />
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-start justify-between gap-2">
                <h3 className="text-sm font-semibold leading-5">We use cookies</h3>
                <button
                  onClick={reject}
                  className="shrink-0 -mr-1 -mt-1 flex h-11 w-11 items-center justify-center rounded-lg text-muted-foreground hover:bg-accent hover:text-foreground"
                  aria-label="Close"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <p className="mt-0.5 text-xs text-muted-foreground leading-relaxed">
                Essential cookies keep Kynthai working. With your consent we
                use analytics cookies and send basic app error reports without medical details. See our{' '}
                <button
                  onClick={() => {
                    setVisible(false)
                    router.push('/privacy')
                  }}
                  className="rounded-md px-0.5 font-medium text-emerald-600 underline"
                >
                  Privacy Policy
                </button>{' '}
                for your CCPA/CPRA rights.
              </p>
              <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-[1fr_1fr_auto] sm:items-center">
                <Button
                  onClick={accept}
                  className="col-span-2 h-11 min-h-11 w-full text-xs sm:col-span-1 sm:text-sm bg-gradient-to-r from-emerald-500 to-teal-600 text-white"
                >
                  Accept all
                </Button>
                <Button
                  variant="outline"
                  onClick={reject}
                  className="h-11 min-h-11 w-full text-xs sm:text-sm"
                >
                  Essential only
                </Button>
                <Button
                  variant="ghost"
                  onClick={manage}
                  className="h-11 min-h-11 w-full text-xs sm:text-sm"
                >
                  Manage
                </Button>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
