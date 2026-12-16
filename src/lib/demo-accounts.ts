/**
 * The four seeded demo identities that may use the demo sign-in flow on
 * non-production deployments (see demo-policy.ts: demo login is blocked
 * unconditionally in production).
 *
 * The shared demo password is NOT defined here and must never be hardcoded
 * in client-shipped code. It is read server-side only from the
 * DEMO_ACCOUNT_PASSWORD environment variable (see demo-password.ts); when
 * that variable is unset, demo login fails closed.
 *
 * Admin is deliberately NOT a demo sign-in: it can read every account, and
 * the demo only ever needs the four user-facing portals.
 */
export const DEMO_LOGIN_EMAILS: readonly string[] = [
  'patient@demo.kynthai.app',
  'priya@demo.kynthai.app',
  'pathlabs@demo.kynthai.app',
  'caretaker@demo.kynthai.app',
]

export function isDemoLoginAccount(email: string | null | undefined): boolean {
  if (!email) return false
  return DEMO_LOGIN_EMAILS.includes(email.trim().toLowerCase())
}
