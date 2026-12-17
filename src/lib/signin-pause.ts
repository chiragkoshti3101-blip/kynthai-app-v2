/**
 * Sign-in pause switch.
 *
 * Sign-in is PAUSED BY DEFAULT: every route that creates a session or an
 * account (password login, registration, demo login, OAuth start/callback,
 * the Supabase auth callback, and MFA login-verify) refuses with 503 until
 * sign-in is explicitly re-enabled.
 *
 * Re-enabling requires setting SIGNIN_DISABLED to one of
 * `false` / `0` / `no` / `off` (case-insensitive). Any other value —
 * including unset, `true`, `1`, or garbage — keeps sign-in paused, so a
 * missing or mistyped env var can never accidentally open sign-in.
 *
 * NEXT_PUBLIC_SIGNIN_DISABLED is honoured as well so client components can
 * render the paused state, and it takes precedence when present (non-empty):
 * if it is set, its value alone decides. Operationally, when re-enabling
 * sign-in set BOTH variables to `false` (and redeploy, since NEXT_PUBLIC_*
 * values are inlined at build time) so server and UI agree.
 *
 * Scope notes:
 * - Existing sessions remain valid; this only blocks NEW sign-ins /
 *   registrations. Logout, /me and CSRF are untouched.
 * - Forgot/reset password are intentionally untouched: resetting a password
 *   issues no session, and the subsequent login is still blocked here.
 *
 * This module has no imports so it is safe to import from client
 * components. The NextResponse helper lives in signin-pause-response.ts
 * (server-only) — importing `next/server` here would break client bundling.
 */

export const SIGNIN_PAUSED_MESSAGE =
  'Sign-in is temporarily paused. Kynthai is coming soon — please check back shortly.';

export const SIGNIN_PAUSED_CODE = 'SIGNIN_PAUSED';

export interface SignInPauseEnv {
  SIGNIN_DISABLED?: string;
  NEXT_PUBLIC_SIGNIN_DISABLED?: string;
  CI?: string;
  VERCEL?: string;
  VERCEL_ENV?: string;
}

/** The only values that re-enable sign-in. Everything else stays paused. */
const RE_ENABLING_VALUES = new Set(['false', '0', 'no', 'off']);

/**
 * True while sign-in is paused (the default).
 *
 * The default env object reads both variables via literal
 * `process.env.<NAME>` accesses: Next.js only inlines NEXT_PUBLIC_* values
 * into the client bundle for literal accesses, so passing `process.env`
 * wholesale would leave client components seeing an empty object.
 * SIGNIN_DISABLED is never exposed to the client and reads as undefined
 * there, which is fine — NEXT_PUBLIC_SIGNIN_DISABLED decides client-side.
 */
export function isSignInDisabled(
  env: SignInPauseEnv = {
    SIGNIN_DISABLED: process.env.SIGNIN_DISABLED,
    NEXT_PUBLIC_SIGNIN_DISABLED: process.env.NEXT_PUBLIC_SIGNIN_DISABLED,
    CI: process.env.CI,
    VERCEL: process.env.VERCEL,
    VERCEL_ENV: process.env.VERCEL_ENV,
  },
): boolean {
  const publicValue = env.NEXT_PUBLIC_SIGNIN_DISABLED?.trim();
  const raw = publicValue ? publicValue : env.SIGNIN_DISABLED?.trim();
  if (!raw) {
    // CI fixtures sign in against a disposable seeded database; without this
    // exemption every e2e/integration job would fail while sign-in is paused
    // in production. Vercel runtimes always set VERCEL/VERCEL_ENV, so this
    // can never unpause production or preview.
    const isCiFixture = env.CI === 'true' && !env.VERCEL && !env.VERCEL_ENV;
    return !isCiFixture;
  }
  return !RE_ENABLING_VALUES.has(raw.toLowerCase());
}
