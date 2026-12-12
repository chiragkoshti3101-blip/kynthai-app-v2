import { NextRequest } from 'next/server'
import { generateSecret, generateURI, verifySync } from 'otplib'
import * as QRCode from 'qrcode'
import { db } from '@/lib/db'
import { logAudit } from '@/lib/auth'

/**
 * App-native TOTP second factor.
 *
 * This used to delegate to Supabase's MFA API, which requires a Supabase auth
 * session — the app issues its own JWT session and never sets Supabase auth
 * cookies, so enrollment could never complete and every route returned 401.
 *
 * Secrets are stored encrypted (registered in prisma-encryption-middleware and
 * returned decrypted here), so the plaintext secret only exists in memory for
 * the duration of a request.
 */

const ISSUER = 'Kynthai'
const RECOVERY_CODE_COUNT = 10

export interface MfaEnrollResponse {
  factorId: string
  qrCode: string       // SVG data URI — render as <img>
  secret: string       // Plain-text secret for manual entry
  recoveryCodes: string[]
  /** True once a first valid code has been verified (factor actually active). */
  enrolled: boolean
}

export interface MfaChallengeResponse {
  challengeId: string
  factorId: string
  expiresAt: string
}

export interface MfaVerifyResponse {
  verified: boolean
  factorId: string
}

export interface MfaStatus {
  enrolled: boolean
  enrolledAt: string | null
}

/** Decrypt + return the user's stored TOTP secret, or null if not enrolled. */
async function readSecret(userId: string): Promise<string | null> {
  const u = await db.user.findUnique({ where: { id: userId } })
  return u?.totpSecret ?? null
}

function generateRecoveryCodes(): string[] {
  const codes: string[] = []
  for (let i = 0; i < RECOVERY_CODE_COUNT; i++) {
    const bytes = new Uint8Array(5)
    crypto.getRandomValues(bytes)
    // 8 hex chars, human-transcribable
    codes.push(Array.from(bytes).map((b) => b.toString(16).padStart(2, '0')).join(''))
  }
  return codes
}

/**
 * Begin (or re-begin) enrollment. Writes the secret but does NOT set
 * mfaEnrolledAt — that only happens after a first valid code, so a half-finished
 * enrollment can never lock a user out or weaken the account.
 */
export async function enrollMfaFactor(
  req: NextRequest,
  userId: string,
  userEmail: string,
): Promise<MfaEnrollResponse> {
  const secret = generateSecret({ length: 32 })
  const recoveryCodes = generateRecoveryCodes()
  const factorId = crypto.randomUUID()

  await db.user.update({
    where: { id: userId },
    data: { totpSecret: secret, recoveryCodes: JSON.stringify(recoveryCodes) },
  })

  await logAudit(userId, 'mfa.enroll_started', `email=${userEmail}`)

  const otpauthUrl = generateURI({
    issuer: ISSUER,
    label: userEmail,
    secret,
    algorithm: 'sha1',
    digits: 6,
    period: 30,
  })
  const qrCode = await QRCode.toDataURL(otpauthUrl, { margin: 1, width: 320, color: { dark: '#05100c', light: '#ffffff' } })

  return { factorId, qrCode, secret, recoveryCodes, enrolled: false }
}

/**
 * Create a challenge. TOTP is stateless (RFC 6238), so this records intent for
 * audit/rate-limit purposes and returns a short-lived opaque id the client must
 * echo back to /verify.
 */
export async function createMfaChallenge(
  _req: NextRequest,
  userId: string,
): Promise<MfaChallengeResponse> {
  const secret = await readSecret(userId)
  if (!secret) throw new Error('MFA is not enrolled')

  await logAudit(userId, 'mfa.challenge', 'TOTP challenge created')
  return {
    challengeId: crypto.randomUUID(),
    factorId: crypto.randomUUID(),
    expiresAt: new Date(Date.now() + 5 * 60_000).toISOString(),
  }
}

/**
 * Verify a 6-digit code (or a single-use recovery code) against the stored
 * secret. On first success the factor is promoted to enrolled.
 */
export async function verifyMfaFactor(
  req: NextRequest,
  userId: string,
  code: string,
): Promise<MfaVerifyResponse> {
  const secret = await readSecret(userId)
  if (!secret) throw new Error('MFA is not enrolled')

  const trimmed = code.trim()
  let ok = false

  // verifySync returns an object { valid: boolean, delta, ... } — NOT a boolean.
  // Testing the object itself would be truthy for every code and accept any
  // 6-digit input, so read .valid explicitly.
  let totpOk = false
  try {
    totpOk = verifySync({ token: trimmed, secret })?.valid === true
  } catch {
    // Non-digit / wrong-length codes throw TokenError; those are simply invalid.
    totpOk = false
  }
  if (totpOk) {
    ok = true
  } else {
    // Recovery codes are single-use; consume on match.
    const u = await db.user.findUnique({ where: { id: userId } })
    const stored: string[] = u?.recoveryCodes ? safeParse(u.recoveryCodes) : []
    const idx = stored.findIndex((c) => timingSafeish(c, trimmed))
    if (idx !== -1) {
      stored.splice(idx, 1)
      await db.user.update({ where: { id: userId }, data: { recoveryCodes: JSON.stringify(stored) } })
      ok = true
      await logAudit(userId, 'mfa.recovery_code_used', 'recovery code consumed')
    }
  }

  if (!ok) {
    await logAudit(userId, 'mfa.verify_failed', 'TOTP code rejected')
    throw new Error('Invalid authentication code')
  }

  const wasEnrolled = !!(await db.user.findUnique({ where: { id: userId } }))?.mfaEnrolledAt
  await db.user.update({
    where: { id: userId },
    data: { mfaEnrolledAt: new Date(), mfaLastUsedAt: new Date() },
  })
  await logAudit(userId, 'mfa.verify', wasEnrolled ? 'TOTP verified' : 'TOTP enrolled + verified')
  return { verified: true, factorId: crypto.randomUUID() }
}

/** Remove the factor entirely. No step-up here — callers enforce it. */
export async function unenrollMfaFactor(
  _req: NextRequest,
  userId: string,
): Promise<void> {
  await db.user.update({
    where: { id: userId },
    data: {
      totpSecret: null,
      recoveryCodes: null,
      mfaEnrolledAt: null,
      mfaLastUsedAt: null,
    },
  })
  await logAudit(userId, 'mfa.disable', 'TOTP factor removed')
}

/** Is this user's second factor active? (enrolled AND verified once) */
export async function isMfaEnrolled(userId: string): Promise<boolean> {
  const u = await db.user.findUnique({
    where: { id: userId },
    select: { mfaEnrolledAt: true },
  })
  return !!u?.mfaEnrolledAt
}

export async function listMfaFactors(_req: NextRequest, userId: string): Promise<MfaStatus> {
  const u = await db.user.findUnique({
    where: { id: userId },
    select: { mfaEnrolledAt: true },
  })
  return { enrolled: !!u?.mfaEnrolledAt, enrolledAt: u?.mfaEnrolledAt?.toISOString() ?? null }
}

function safeParse(s: string): string[] {
  try { const v = JSON.parse(s); return Array.isArray(v) ? v : [] } catch { return [] }
}

function timingSafeish(a: string, b: string): boolean {
  if (a.length !== b.length) return false
  let diff = 0
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i)
  return diff === 0
}
