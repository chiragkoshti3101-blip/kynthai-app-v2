'use client'

import { useAppStore } from '@/lib/store'

/**
 * runDemoLogin — perform a demo sign-in for a given role on a
 * non-production deployment. Shared by the login page's "Try the demo"
 * button AND the /login?demo=1 auto-login effect so the demo flow is one
 * consistent action with no duplicate/reload dance.
 *
 * The client never knows the demo password (C3): it sends only the demo
 * email to POST /api/auth/demo-login, and the server supplies the
 * credential from the DEMO_ACCOUNT_PASSWORD environment variable. That
 * endpoint refuses in production, where demo login is blocked entirely.
 *
 * Returns true on success (the session cookie + persisted store user are set),
 * false on any failure so callers can fall back to the sign-in form.
 */
export type DemoRole = 'patient' | 'doctor' | 'caretaker' | 'lab' | 'admin'

// Demo auto-login must ONLY target the seeded, read-only @demo. identities
// (created by ensureDemoUsers / prisma/seed.js). The prod-domain addresses
// (e.g. admin@kynthai.app) are real staff accounts and must never be the
// target of a demo login.
// Admin is intentionally absent: `DEMO_LOGIN_EMAILS` in demo-accounts.ts
// excludes it because an admin demo identity could read every account.
const DEMO_ACCOUNTS: Record<Exclude<DemoRole, 'admin'>, string> = {
  patient: 'patient@demo.kynthai.app',
  doctor: 'priya@demo.kynthai.app',
  caretaker: 'caretaker@demo.kynthai.app',
  lab: 'pathlabs@demo.kynthai.app',
}

export const DEMO_ROLES: DemoRole[] = ['patient', 'doctor', 'caretaker', 'lab']

export async function runDemoLogin(role: Exclude<DemoRole, 'admin'>): Promise<boolean> {
  const email = DEMO_ACCOUNTS[role]
  if (!email) return false
  try {
    // 1. CSRF token (sets the kynthai-csrf cookie + returns the token)
    const csrfRes = await fetch('/api/auth/csrf', { credentials: 'include' })
    const { token: csrf } = await csrfRes.json()
    if (!csrf) return false

    // 2. Server-side demo sign-in — sets the kynthai-session cookie on
    //    success. No password is sent or known by the client.
    const res = await fetch('/api/auth/demo-login', {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': csrf },
      body: JSON.stringify({ email }),
    })
    if (!res.ok) return false

    // 3. Source the full profile (incl. consent flags) from /me and persist it
    //    so the portal renders directly on the hard reload (no ConsentGate).
    try {
      const meRes = await fetch('/api/auth/me', { credentials: 'include' })
      if (meRes.ok) {
        const me = await meRes.json()
        if (me?.user) {
          me.user.isDemo = true
          useAppStore.getState().login(me.user)
        }
      }
    } catch { /* portal clients self-recover via /me */ }

    // 4. Demo accounts are pre-seeded & pre-consented — skip onboarding.
    useAppStore.getState().completeOnboarding(role)
    return true
  } catch {
    return false
  }
}

/** The URL segment for a demo role (matches the top-level portal routes). */
export function demoRolePath(role: DemoRole): string {
  return `/${role}`
}
