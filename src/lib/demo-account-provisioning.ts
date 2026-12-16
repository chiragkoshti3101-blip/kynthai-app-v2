/**
 * Server-only provisioning for the seeded demo identities.
 *
 * Non-production only (C3): demo login is blocked in production, so demo
 * rows are never provisioned there. On a dev/preview host where the demo
 * rows may never have been seeded, both demo sign-in paths call this first
 * so a demo login self-heals its own account row instead of dead-ending on
 * "Invalid credentials". The password comes from the server-only
 * DEMO_ACCOUNT_PASSWORD env var; when it is unset this fails closed.
 *
 * Scope is deliberately tiny: only the four allowlisted demo addresses, always
 * flagged `isDemo: true` (which is what keeps the session read-only and out of
 * admin writes). These are synthetic accounts with no real person behind them,
 * so they are created pre-consented — exactly like the development seed — which
 * lets the demo portals render without a consent detour.
 */
import { db } from './db'
import { hashPassword } from './auth'
import { isDemoLoginAccount } from './demo-accounts'
import { getDemoAccountPassword } from './demo-password'
import { isProductionEnvironment } from './demo-policy'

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
  // SECURITY (C3): in production the demo password must never be written
  // back onto an account, and demo accounts must never be auto-created or
  // pre-consented. Provisioning is a dev/preview-only convenience.
  if (isProductionEnvironment()) {
    return
  }
  if (!isDemoLoginAccount(email)) return
  const normalized = email.trim().toLowerCase()
  const profile = DEMO_PROFILES[normalized]
  if (!profile) return

  // Fail closed when DEMO_ACCOUNT_PASSWORD is not configured: never fall
  // back to a known/hardcoded demo password.
  const demoPassword = getDemoAccountPassword()
  if (!demoPassword) return
  const password = await hashPassword(demoPassword)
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
