/**
 * Central demo-account policy (C3).
 *
 * Pure and client-safe: this module contains no secret material and may be
 * imported from client code. The demo password itself lives only in the
 * server-only `DEMO_ACCOUNT_PASSWORD` environment variable (see
 * demo-password.ts) and must never be added here.
 *
 * Production detection fails closed: EITHER signal being "production" is
 * enough. A plain `next start` (NODE_ENV=production, no VERCEL_ENV) and a
 * Vercel production deployment (both set) are both production. Demo
 * identities are blocked at login and demo sessions are rejected entirely
 * in production; outside production demo sessions are read-only. The one
 * exception is the fail-closed isolated CI fixture (see ci-fixture.ts),
 * which runs a production build against a disposable seeded database.
 */
import { isCiFixture } from './ci-fixture'

export type DemoEnv = {
  NODE_ENV?: string
  VERCEL_ENV?: string
  [key: string]: string | undefined
}

export function isProductionEnvironment(env: DemoEnv = process.env): boolean {
  if (env.VERCEL_ENV === 'production') return true
  if (env.NODE_ENV !== 'production') return false
  // The isolated CI fixture runs a production build (`next start`) against a
  // disposable seeded database so E2E can exercise demo logins. isCiFixture
  // is fail-closed: CI=true, no Vercel/hosting signals, no Supabase
  // credentials, loopback/Docker-bridge test database only, strong fixture
  // password. Anything else claiming ci-prisma throws there and stays
  // production here. Real production can never satisfy it (VERCEL_ENV is
  // checked first and isCiFixture rejects any Vercel signal).
  try {
    if (isCiFixture(env)) return false
  } catch {
    return true
  }
  return true
}

/**
 * Seeded demo identities, including the legacy @kynthai.app variants created
 * by seed-demo / prisma seed. Any address on the demo subdomain is also a
 * demo identity for login/session purposes, even if it is not one of the
 * four sign-in accounts — nobody real should hold such an address, and
 * treating it as demo fails closed.
 */
export const SEEDED_DEMO_EMAILS: readonly string[] = [
  'patient@demo.kynthai.app',
  'priya@demo.kynthai.app',
  'pathlabs@demo.kynthai.app',
  'caretaker@demo.kynthai.app',
  'admin@demo.kynthai.app',
  'patient@kynthai.app',
  'caretaker@kynthai.app',
  'doctor@kynthai.app',
  'lab@kynthai.app',
  'admin@kynthai.app',
]

const SEEDED_DEMO_EMAIL_SET = new Set(SEEDED_DEMO_EMAILS)

export function normalizeEmail(email: string | null | undefined): string {
  return (email ?? '').trim().toLowerCase()
}

export function isDemoIdentityEmail(email: string | null | undefined): boolean {
  const normalized = normalizeEmail(email)
  if (!normalized) return false
  return SEEDED_DEMO_EMAIL_SET.has(normalized) || normalized.endsWith('@demo.kynthai.app')
}

export function isDemoSessionUser(
  user: { isDemo?: boolean | null; email?: string | null } | null | undefined,
): boolean {
  if (!user) return false
  return user.isDemo === true || isDemoIdentityEmail(user.email)
}

/** Demo identities may never sign in to a production deployment. */
export function isDemoLoginBlocked(
  email: string | null | undefined,
  env: DemoEnv = process.env,
): boolean {
  return isProductionEnvironment(env) && isDemoIdentityEmail(email)
}

const READ_ONLY_METHODS = new Set(['GET', 'HEAD', 'OPTIONS'])

/**
 * Non-GET endpoints a demo session may still use outside production, so a
 * demo user can always sign out / revoke their own session. Nothing that
 * writes application or health data belongs on this list.
 */
export const DEMO_MUTATION_ALLOWLIST: readonly string[] = [
  '/api/auth/logout',
  '/api/auth/sessions',
  '/api/auth/revoke-sessions',
]

export type DemoSessionDenial = 'production' | 'read-only'

/**
 * Decide whether an authenticated demo session may perform a request.
 * Returns null when allowed.
 *
 * - Production: demo sessions are rejected entirely (every method), except
 *   logout so a stale demo cookie can still be cleared.
 * - Non-production: demo sessions are read-only — non-GET requests are
 *   denied except the auth session endpoints above.
 * - Non-demo users are never denied by this policy.
 */
export function demoSessionDenial(
  user: { isDemo?: boolean | null; email?: string | null } | null | undefined,
  method: string | null | undefined,
  pathname: string | null | undefined,
  env: DemoEnv = process.env,
): DemoSessionDenial | null {
  if (!isDemoSessionUser(user)) return null
  const path = pathname ?? ''
  if (isProductionEnvironment(env)) {
    return path === '/api/auth/logout' ? null : 'production'
  }
  if (READ_ONLY_METHODS.has((method ?? 'GET').toUpperCase())) return null
  if (DEMO_MUTATION_ALLOWLIST.includes(path)) return null
  return 'read-only'
}
