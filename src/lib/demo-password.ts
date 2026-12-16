/**
 * Server-only access to the shared demo-account password (C3).
 *
 * The password is supplied exclusively through the `DEMO_ACCOUNT_PASSWORD`
 * environment variable on non-production deployments. It must never be
 * hardcoded, never use a NEXT_PUBLIC_ prefix, and this module must never be
 * imported from client code ('use client' components / hooks) — the client
 * demo flow calls POST /api/auth/demo-login with only the demo email and
 * the server supplies the credential.
 *
 * Fail closed: when the variable is unset or blank there is no demo
 * password, so demo provisioning and demo login are unavailable rather
 * than falling back to a known value.
 */
export function getDemoAccountPassword(
  env: { DEMO_ACCOUNT_PASSWORD?: string } = process.env as {
    DEMO_ACCOUNT_PASSWORD?: string
  },
): string | null {
  const value = env.DEMO_ACCOUNT_PASSWORD
  if (!value || value.trim().length === 0) return null
  return value
}
