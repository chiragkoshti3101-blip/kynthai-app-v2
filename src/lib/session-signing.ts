/**
 * Session Cookie Signing — HMAC-SHA256 integrity for local auth fallback
 *
 * Format: "{userId}:{hmac_hex}"
 * hmac = HMAC-SHA256(userId, signingSecret)
 *
 * Secret resolution order:
 *   1. SESSION_SIGNING_SECRET (preferred, explicit)
 *   2. SUPABASE_SERVICE_ROLE_KEY (fallback — always set in prod)
 *   3. 'kynthai-dev-fallback-secret' (dev only — refuses to sign in production)
 *
 * Also exports verifySupabaseJwt: cryptographic verification of the
 * Supabase sb-*-auth-token cookie (HS256 via SUPABASE_JWT_SECRET, or ES256 via
 * the project's public signing key) for use at the Edge middleware. A cookie
 * whose signature does not verify (or that is not a JWT at all) MUST be
 * treated as unauthenticated — the old base64-JSON decode trusted arbitrary
 * forged payloads.
 */


function getSigningSecret(): string | null {
  const env = process.env;
  if (env.SESSION_SIGNING_SECRET) return env.SESSION_SIGNING_SECRET;
  // Dev/local only: allow service-role fallback so signed-cookie paths work without a dedicated secret.
  if (env.NODE_ENV !== 'production' && env.SUPABASE_SERVICE_ROLE_KEY) {
    return env.SUPABASE_SERVICE_ROLE_KEY;
  }
  // SECURITY (L19): a static fallback secret lets anyone forge a session.
  // Never sign without an explicit secret, and never reuse the Supabase
  // service role as an HMAC session-signing key in production.
  return null;
}

/**
 * Session token lifetime — matches the cookie maxAge (7 days).
 */
export const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;

/** Pending-MFA tokens live just long enough to type a code (10 minutes). */
export const MFA_PENDING_TTL_MS = 10 * 60 * 1000;
export const MFA_PENDING_COOKIE = 'kynthai-mfa-pending';

async function hmacHex(secret: string, input: string): Promise<string> {
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey('raw', encoder.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const sig = await crypto.subtle.sign('HMAC', key, encoder.encode(input));
  return Array.from(new Uint8Array(sig)).map(b => b.toString(16).padStart(2, '0')).join('');
}

function timingSafeHexEqual(provided: string, expected: string): boolean {
  if (!/^[a-f0-9]{64}$/i.test(provided) || provided.length !== expected.length) return false;
  let diff = 0;
  for (let i = 0; i < provided.length; i++) diff |= provided.charCodeAt(i) ^ expected.charCodeAt(i);
  return diff === 0;
}

function randomJti(): string {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  return Array.from(bytes).map(b => b.toString(16).padStart(2, '0')).join('');
}

export interface SessionClaims {
  userId: string;
  /** Per-session id (v2 tokens); null for legacy tokens minted before Batch A. */
  jti: string | null;
  /** True only when this session completed the TOTP second factor (H1). */
  mfaVerified: boolean;
  issuedAt: Date;
  expiresAt: Date;
}

/**
 * Sign a session token.
 *
 * v2 format: "userId:expiryMs:jti:mfaFlag:hmacHex" — the jti makes a single
 * session revocable on logout (M7) and mfaFlag records that the second
 * factor was completed for THIS session, so requireAuth can refuse
 * password-only sessions for MFA-enrolled accounts (H1). The HMAC covers
 * every field. Legacy "userId:expiryMs:hmacHex" tokens still verify (with
 * jti=null, mfaVerified=false) so existing logins are not mass-invalidated;
 * MFA-enrolled users on legacy tokens must sign in again through the gate.
 */
export async function signSessionToken(
  userId: string,
  opts?: { mfaVerified?: boolean },
): Promise<string | null> {
  const secret = getSigningSecret();
  if (!secret) {
    if (process.env.NODE_ENV === 'production') {
      console.error(
        '[session-signing] CRITICAL: No SESSION_SIGNING_SECRET set in production. ' +
        'Session cookies cannot be signed.'
      );
    }
    return null;
  }
  const expiryMs = Date.now() + SESSION_TTL_MS;
  const signingInput = `${userId}:${expiryMs}:${randomJti()}:${opts?.mfaVerified ? '1' : '0'}`;
  return `${signingInput}:${await hmacHex(secret, signingInput)}`;
}

/**
 * Verify a signed session token and return its claims, or null on any
 * failure (fail closed). Pending-MFA tokens use a different signing domain
 * and never verify here.
 */
export async function parseSessionToken(signed: string): Promise<SessionClaims | null> {
  if (!signed || typeof signed !== 'string') return null;
  const parts = signed.split(':');
  let userId: string, expiryStr: string, providedHmac: string;
  let jti: string | null = null;
  let mfaVerified = false;
  if (parts.length === 3) {
    [userId, expiryStr, providedHmac] = parts as [string, string, string];
  } else if (parts.length === 5) {
    const [uid, exp, j, mfa, hmac] = parts as [string, string, string, string, string];
    if (!/^[a-f0-9]{32}$/.test(j) || (mfa !== '0' && mfa !== '1')) return null;
    userId = uid; expiryStr = exp; providedHmac = hmac; jti = j; mfaVerified = mfa === '1';
  } else {
    return null;
  }
  if (!userId || !expiryStr || !providedHmac) return null;
  const expiryMs = Number(expiryStr);
  if (!Number.isSafeInteger(expiryMs) || expiryMs <= Date.now() || expiryMs > Date.now() + SESSION_TTL_MS) return null;
  const secret = getSigningSecret();
  if (!secret) return null;
  const signingInput = signed.slice(0, signed.length - providedHmac.length - 1);
  const expectedHmac = await hmacHex(secret, signingInput);
  if (!timingSafeHexEqual(providedHmac, expectedHmac)) return null;
  // NOTE: DB-backed session revocation CANNOT live here — this file is
  // imported by Edge middleware, where Prisma/Node modules are unavailable.
  // The revocation check runs in the Node-runtime callers instead:
  // requireAuth() in lib/api-helpers.ts and getAuthUser() in lib/auth.ts.
  return {
    userId,
    jti,
    mfaVerified,
    issuedAt: new Date(expiryMs - SESSION_TTL_MS),
    expiresAt: new Date(expiryMs),
  };
}

/** Verify a signed token → userId if valid and not expired, else null. */
export async function verifySessionToken(signed: string): Promise<string | null> {
  const claims = await parseSessionToken(signed);
  return claims?.userId ?? null;
}

/** Only call after signature verification. Tokens encode issuance as expiry - TTL. */
export function sessionIssuedAt(verifiedToken: string): Date {
  return new Date(Number(verifiedToken.split(':')[1]) - SESSION_TTL_MS);
}

// ── Pending-MFA tokens (H1) ────────────────────────────────────────────────
// Issued after the password (or OAuth) factor succeeds for an MFA-enrolled
// account, INSTEAD of a session. Distinct cookie + signing domain, 10-minute
// life, single purpose: exchange for a full session at
// POST /api/auth/mfa/login-verify after a valid TOTP/recovery code.

export async function signMfaPendingToken(userId: string): Promise<string | null> {
  const secret = getSigningSecret();
  if (!secret) return null;
  const expiryMs = Date.now() + MFA_PENDING_TTL_MS;
  const signingInput = `mfa-pending:${userId}:${expiryMs}:${randomJti()}`;
  return `${signingInput}:${await hmacHex(secret, signingInput)}`;
}

export async function verifyMfaPendingToken(token: string): Promise<string | null> {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split(':');
  if (parts.length !== 5 || parts[0] !== 'mfa-pending') return null;
  const [, userId, expiryStr, jti, providedHmac] = parts as [string, string, string, string, string];
  if (!userId || !/^[a-f0-9]{32}$/.test(jti)) return null;
  const expiryMs = Number(expiryStr);
  if (!Number.isSafeInteger(expiryMs) || expiryMs <= Date.now() || expiryMs > Date.now() + MFA_PENDING_TTL_MS) return null;
  const secret = getSigningSecret();
  if (!secret) return null;
  const signingInput = token.slice(0, token.length - providedHmac.length - 1);
  const expectedHmac = await hmacHex(secret, signingInput);
  if (!timingSafeHexEqual(providedHmac, expectedHmac)) return null;
  return userId;
}

// ── Supabase auth-token cookie verification ─────────────────────────────────

function base64UrlToBytes(s: string): Uint8Array<ArrayBuffer> {
  const b64 = s.replace(/-/g, '+').replace(/_/g, '/');
  const padded = b64.padEnd(Math.ceil(b64.length / 4) * 4, '=');
  const bin = atob(padded);
  const bytes = new Uint8Array(new ArrayBuffer(bin.length));
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes;
}

/**
 * Verify a Supabase `sb-*-auth-token` cookie value and extract the user id.
 *
 * Cookie shape (GoTrue): `base64-` + base64url(JSON { access_token, ... }) —
 * the `access_token` field is the JWT to verify. A bare JWT cookie value is
 * also accepted.
 *
 * Signature verification is per the JWT header `alg`:
 *  - HS256: HMAC-SHA256 with the project's SUPABASE_JWT_SECRET. IMPORTANT:
 *    Supabase signs with the secret's UTF-8 string bytes — do NOT base64-decode
 *    the secret first (verified against the project's real anon key).
 *  - ES256: ECDSA P-256 with the project's PUBLIC signing key
 *    (SUPABASE_JWT_ES256_PUBLIC_JWK). The private key never leaves Supabase;
 *    the public JWK is safe to embed (it is public by design). Projects that
 *    migrated to asymmetric keys have `alg: ES256` session tokens — HS256-only
 *    verification silently fails for them.
 *  - anything else → fail closed.
 *
 * Returns { id } (from `sub`, falling back to `user.id`) on success, null on
 * ANY failure (wrong secret, tampered payload, expired, malformed, unknown
 * alg) — always fail closed. Expiry is enforced against the JWT `exp` claim.
 */
export async function verifySupabaseJwt(
  cookieValue: string,
  secret: string,
  es256PublicJwk?: (JsonWebKey & { kid?: string }) | null
): Promise<{ id: string } | null> {
  if (!cookieValue || !secret) return null;
  try {
    // 1. Unwrap the cookie: base64- prefixed envelope (JSON) or bare JWT.
    const raw = cookieValue.startsWith('base64-')
      ? cookieValue.slice('base64-'.length)
      : cookieValue;
    const decoded = new TextDecoder().decode(base64UrlToBytes(raw));
    // Envelopes start with `{` (JSON); a bare JWT never does (starts with a
    // base64url character). The envelope's access_token alone may contain two
    // dots, so counting dots on the whole decoded value is ambiguous.
    let jwt: string;
    if (decoded.startsWith('{')) {
      const envelope = JSON.parse(decoded); // { access_token, refresh_token, ... }
      const at = typeof envelope?.access_token === 'string' ? envelope.access_token : null;
      if (!at || at.split('.').length !== 3) return null;
      jwt = at;
    } else {
      jwt = decoded; // bare JWT stored directly
    }

    // 2. Verify the JWT signature per its alg.
    const parts = jwt.split('.');
    if (parts.length !== 3) return null;
    const [headerB64, payloadB64, sigB64] = parts as [string, string, string];
    const header = JSON.parse(new TextDecoder().decode(base64UrlToBytes(headerB64))) as {
      alg?: string;
      kid?: string;
    };
    const alg = header.alg;
    const kid = typeof header.kid === 'string' ? header.kid : null;
    const signingInput = new TextEncoder().encode(`${headerB64}.${payloadB64}`);

    let valid = false;
    if (alg === 'HS256') {
      const key = await crypto.subtle.importKey(
        'raw',
        new TextEncoder().encode(secret),
        { name: 'HMAC', hash: 'SHA-256' },
        false,
        ['verify']
      );
      valid = await crypto.subtle.verify('HMAC', key, base64UrlToBytes(sigB64), signingInput);
    } else if (alg === 'ES256') {
      if (
        !es256PublicJwk ||
        es256PublicJwk.kty !== 'EC' ||
        es256PublicJwk.crv !== 'P-256'
      ) {
        return null;
      }
      // If both the token and the configured key carry a kid, they must match.
      if (kid && es256PublicJwk.kid && kid !== es256PublicJwk.kid) return null;
      const key = await crypto.subtle.importKey(
        'jwk',
        es256PublicJwk,
        { name: 'ECDSA', namedCurve: 'P-256' },
        false,
        ['verify']
      );
      // JOSE ES256 signatures are raw R||S (64 bytes) — WebCrypto's expected form.
      valid = await crypto.subtle.verify(
        { name: 'ECDSA', hash: 'SHA-256' },
        key,
        base64UrlToBytes(sigB64),
        signingInput
      );
    } else {
      // Unknown/unexpected alg → fail closed.
      return null;
    }
    if (!valid) return null;

    // 3. Payload checks: shape, expiry, identity.
    const payload = JSON.parse(new TextDecoder().decode(base64UrlToBytes(payloadB64)));
    if (typeof payload !== 'object' || payload === null) return null;
    // M9: reject tokens minted for a different audience/issuer even when they
    // carry a valid signature — prevents cross-audience token replay.
    const projectUrl = (process.env.NEXT_PUBLIC_SUPABASE_URL || '').replace(/\/$/, '')
    if (payload.aud !== undefined && payload.aud !== 'authenticated') return null;
    if (projectUrl && payload.iss !== undefined && payload.iss !== `${projectUrl}/auth/v1`) return null;
    // Reject expired tokens (exp is seconds since epoch)
    if (typeof payload.exp === 'number' && payload.exp * 1000 < Date.now()) return null;
    const id =
      typeof payload.sub === 'string' && payload.sub
        ? payload.sub
        : typeof payload.user?.id === 'string'
          ? payload.user.id
          : null;
    return id ? { id } : null;
  } catch {
    // Malformed base64 / invalid JWT shape / JSON parse failure → fail closed
    return null;
  }
}
