/**
 * Server-only provisioning for the seeded demo identities.
 *
 * The public demo must work on a deployed host, where the demo rows may never
 * have been seeded (and where `ensureDemoUsers()` refuses to run by design).
 * Both demo sign-in paths call this first, so a demo login self-heals its own
 * account row instead of dead-ending on "Invalid credentials".
 *
 * Scope is deliberately tiny: only the four allowlisted demo addresses, always
 * flagged `isDemo: true` (which is what keeps the session read-only and out of
 * admin writes). These are synthetic accounts with no real person behind them,
 * so they are created pre-consented — exactly like the development seed — which
 * lets the demo portals render without a consent detour.
 */
import { db } from './db'
import { hashPassword } from './auth'
import { DEMO_LOGIN_PASSWORD, isDemoLoginAccount } from './demo-accounts'

const DEMO_PROFILES: Record<string, { name: string; role: 'patient' | 'doctor' | 'lab' | 'caretaker' }> = {
  'patient@demo.kynthai.app': { name: 'Sarah Johnson', role: 'patient' },
  'priya@demo.kynthai.app': { name: 'Dr. Michael Chen', role: 'doctor' },
  'pathlabs@demo.kynthai.app': { name: 'Kynthai Diagnostic Center', role: 'lab' },
  'caretaker@demo.kynthai.app': { name: 'James Wilson', role: 'caretaker' },
}

/**
 * Idempotent: makes sure the demo row exists with the demo password and the
 * demo flag. No-op for any address that is not an allowlisted demo identity.
 */
export async function ensureDemoAccount(email: string): Promise<void> {
  // SECURITY (H2): in production the demo password must never be written
  // back onto an account, and demo accounts must never be auto-created or
  // pre-consented. Provisioning is a dev/preview-only convenience.
  if (process.env.VERCEL_ENV === 'production' || process.env.NODE_ENV === 'production') {
    return
  }
  if (!isDemoLoginAccount(email)) return
  const normalized = email.trim().toLowerCase()
  const profile = DEMO_PROFILES[normalized]
  if (!profile) return

  const password = await hashPassword(DEMO_LOGIN_PASSWORD)
  const existing = await db.user.findUnique({ where: { email: normalized } })

  if (existing) {
    await db.user.update({
      where: { id: existing.id },
      data: {
        password,
        isDemo: true,
        emailVerified: existing.emailVerified ?? new Date(),
        consentAccepted: true,
        dataProcessingConsent: true,
        aiTrainingConsent: true,
      },
    })
    return
  }

  await db.user.create({
    data: {
      email: normalized,
      name: profile.name,
      role: profile.role,
      password,
      isDemo: true,
      emailVerified: new Date(),
      consentAccepted: true,
      dataProcessingConsent: true,
      aiTrainingConsent: true,
    },
  })
}
