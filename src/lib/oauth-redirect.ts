/**
 * OAuth redirect allowlisting (M6). Client-supplied redirectTo/next values
 * are never trusted: the callback URL is always server-built, and the
 * post-login `next` path must be a same-origin portal path from the
 * allowlist. Anything else (absolute URLs, protocol-relative //host,
 * backslash tricks, control characters) falls back to the portal default.
 */

export const OAUTH_CALLBACK_PATH = '/api/auth/oauth/callback';
export const AUTH_CALLBACK_PATH = '/auth/callback';

const ALLOWED_NEXT_PREFIXES = [
  '/patient',
  '/doctor',
  '/lab',
  '/caretaker',
  '/family',
  '/admin',
  '/settings',
  '/onboarding',
] as const;

/** Server-built OAuth callback URL — the only redirectTo ever sent. */
export function oauthCallbackUrl(appUrl: string): string {
  return `${appUrl.replace(/\/$/, '')}${OAUTH_CALLBACK_PATH}`;
}

/**
 * Validate a client-supplied post-auth `next` value. Returns a safe
 * same-origin path or the fallback. Query strings on allowed paths are
 * preserved; fragments and encoded slashes are rejected.
 */
export function safeNextPath(next: string | null | undefined, fallback = '/patient'): string {
  if (!next || typeof next !== 'string') return fallback;
  const value = next.trim();
  if (!value.startsWith('/') || value.startsWith('//') || value.startsWith('/\\')) {
    return fallback;
  }
  if (/[\u0000-\u001f\u007f\\]/.test(value)) return fallback;
  // Encoded separators can smuggle //host past a naive prefix check.
  if (/%2f|%5c/i.test(value)) return fallback;
  const pathOnly = value.split(/[?#]/)[0] ?? '';
  const allowed = ALLOWED_NEXT_PREFIXES.some(
    (prefix) => pathOnly === prefix || pathOnly.startsWith(`${prefix}/`),
  );
  if (!allowed) return fallback;
  // Drop any fragment; keep the query.
  return value.split('#')[0] ?? fallback;
}

/**
 * Validate a client-supplied OAuth redirectTo. Only the exact server
 * callback on the app origin (or the /auth/callback alias) is accepted;
 * everything else is replaced with the server-built callback.
 */
export function safeOAuthRedirectTo(
  redirectTo: string | null | undefined,
  appUrl: string,
): string {
  const fallback = oauthCallbackUrl(appUrl);
  if (!redirectTo) return fallback;
  try {
    const app = new URL(appUrl);
    const candidate = new URL(redirectTo);
    if (candidate.origin !== app.origin) return fallback;
    if (
      candidate.pathname !== OAUTH_CALLBACK_PATH &&
      candidate.pathname !== AUTH_CALLBACK_PATH
    ) {
      return fallback;
    }
    // Preserve only a validated next parameter.
    const next = candidate.searchParams.get('next');
    const url = new URL(candidate.pathname, app.origin);
    if (next) url.searchParams.set('next', safeNextPath(next));
    return url.toString();
  } catch {
    return fallback;
  }
}
