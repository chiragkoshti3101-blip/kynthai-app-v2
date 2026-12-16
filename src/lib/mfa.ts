import { randomBytes, scryptSync, timingSafeEqual } from 'node:crypto'
import { NextRequest } from 'next/server'
import { generateSecret, generateURI, verifySync } from 'otplib'
import * as QRCode from 'qrcode'
import { db } from '@/lib/db'
import { logAudit } from '@/lib/auth'

/**
 * App-native TOTP second factor (H1 hardened).
 *
 * - Login/OAuth issue a pending-MFA token instead of a session when
 *   mfaEnrolledAt is set; only /api/auth/mfa/login-verify (valid code)
 *   exchanges it for a full session carrying the mfaVerified claim.
 * - Re-enrolment and disable require step-up (current code or password).
 * - TOTP replay is rejected: the last accepted time-step is recorded in
 *   mfaLastUsedAt (step start instant) and claimed atomically, so the same
 *   code can never be accepted twice, even concurrently.
 * - Recovery codes are 80-bit, shown once, and stored only as SHA-256
 *   hashes (the column is additionally encrypted at rest). Legacy 40-bit
 *   plaintext codes still verify once and are upgraded to hashes on the
 *   next successful TOTP verification.
 *
 * Secrets are stored encrypted (registered in prisma-encryption-middleware
 * and returned decrypted here), so the plaintext secret only exists in
 * memory for the duration of a request.
 */

const ISSUER = 'Kynthai'
const RECOVERY_CODE_COUNT = 10
const TOTP_STEP_MS = 30_000

export interface MfaEnrollResponse {
  factorId: string
  qrCode: string // SVG data URI — render as <img>
  secret: string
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

interface MfaUserRow {
  totpSecret: string | null
  recoveryCodes: string | null
  mfaEnrolledAt: Date | null
  mfaLastUsedAt: Date | null
  password: string | null
}

async function readMfaUser(userId: string): Promise<MfaUserRow | null> {
  const u = await db.user.findUnique({ where: { id: userId } })
  if (!u) return null
  return {
    totpSecret: u.totpSecret ?? null,
    recoveryCodes: u.recoveryCodes ?? null,
    mfaEnrolledAt: u.mfaEnrolledAt ?? null,
    mfaLastUsedAt: u.mfaLastUsedAt ?? null,
    password: u.password ?? null,
  }
}

/** 80-bit recovery code, grouped for transcription: xxxx-xxxx-xxxx-xxxx-xxxx */
export function generateRecoveryCodes(): string[] {
  const codes: string[] = []
  for (let i = 0; i < RECOVERY_CODE_COUNT; i++) {
    const hex = randomBytes(10).toString('hex')
    codes.push(hex.replace(/(.{4})(?=.)/g, '$1-'))
  }
  return codes
}

export function normalizeRecoveryCode(code: string): string {
  return code.trim().toLowerCase().replace(/[\s-]/g, '')
}

export function hashRecoveryCode(code: string): string {
  // Recovery codes are 80-bit random values; store only a scrypt hash
  // (deterministic app salt so presented codes can be matched against the
  // stored list). Output stays 64 hex chars like the previous format.
  return scryptSync(normalizeRecoveryCode(code), 'kynthai-mfa-recovery-v1', 32).toString('hex')
}

function isHashedRecoveryCode(stored: string): boolean {
  return /^[a-f0-9]{64}$/.test(stored)
}

function safeEqual(a: string, b: string): boolean {
  const ba = Buffer.from(a)
  const bb = Buffer.from(b)
  return ba.length === bb.length && timingSafeEqual(ba, bb)
}

/**
 * Begin (or re-begin) enrollment. Writes the secret but does NOT set
 * mfaEnrolledAt — that only happens after a first valid code, so a
 * half-finished enrollment can never lock a user out.
 *
 * Step-up (H1): re-enrolling over an active factor requires the current
 * TOTP/recovery code or the account password; first enrolment requires
 * the password when the account has one (a hijacked session must not be
 * able to plant an attacker factor). OAuth-only accounts have no local
 * password and enrol on session + first-code verification.
 */
export async function enrollMfaFactor(
  req: NextRequest,
  userId: string,
  userEmail: string,
  stepUp?: { code?: string; password?: string },
): Promise<MfaEnrollResponse> {
  const existing = await readMfaUser(userId)
  if (!existing) throw new Error('User not found')

  if (existing.mfaEnrolledAt) {
    const ok =
      (stepUp?.code ? await verifyMfaCode(userId, stepUp.code).catch(() => false) : false) ||
      (stepUp?.password ? await verifyAccountPassword(userId, stepUp.password) : false)
    if (!ok) {
      await logAudit(userId, 'mfa.reenroll.denied', 'step-up failed')
      throw new Error('MFA_STEP_UP_REQUIRED')
    }
  } else if (existing.password) {
    if (!stepUp?.password || !(await verifyAccountPassword(userId, stepUp.password))) {
      await logAudit(userId, 'mfa.enroll.denied', 'password step-up failed')
      throw new Error('MFA_STEP_UP_REQUIRED')
    }
  }

  const secret = generateSecret({ length: 32 })
  const recoveryCodes = generateRecoveryCodes()
  const factorId = crypto.randomUUID()

  await db.user.update({
    where: { id: userId },
    data: {
      totpSecret: secret,
      // Only hashes are stored; plaintext codes exist in this response once.
      recoveryCodes: JSON.stringify(recoveryCodes.map(hashRecoveryCode)),
      // A re-enrolment must re-verify before the new factor gates login,
      // and the old factor's replay state must not carry over.
      mfaEnrolledAt: null,
      mfaLastUsedAt: null,
    },
  })

  await logAudit(userId, 'mfa.enroll_started', 'TOTP enrollment started')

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

/** Verify the account's local bcrypt password (step-up). */
export async function verifyAccountPassword(userId: string, password: string): Promise<boolean> {
  const u = await readMfaUser(userId)
  if (!u?.password || !password) return false
  const bcrypt = await import('bcryptjs')
  return bcrypt.compare(password, u.password)
}

/**
 * Create a challenge. TOTP is stateless (RFC 6238), so this records intent
 * for audit/rate-limit purposes and returns a short-lived opaque id.
 */
export async function createMfaChallenge(
  _req: NextRequest,
  userId: string,
): Promise<MfaChallengeResponse> {
  const u = await readMfaUser(userId)
  if (!u?.totpSecret) throw new Error('MFA is not enrolled')

  await logAudit(userId, 'mfa.challenge', 'TOTP challenge created')
  return {
    challengeId: crypto.randomUUID(),
    factorId: crypto.randomUUID(),
    expiresAt: new Date(Date.now() + 5 * 60_000).toISOString(),
  }
}

/**
 * Atomically claim a TOTP time-step for this user. Returns false when the
 * step (or a later one) was already accepted — i.e. replay. The conditional
 * update makes concurrent submissions of the same code single-winner.
 */
async function claimTotpStep(userId: string, timeStep: number): Promise<boolean> {
  const stepStart = new Date(timeStep * TOTP_STEP_MS)
  const claimed = await db.user.updateMany({
    where: {
      id: userId,
      OR: [{ mfaLastUsedAt: null }, { mfaLastUsedAt: { lt: stepStart } }],
    },
    data: { mfaLastUsedAt: stepStart },
  })
  return claimed.count === 1
}

/**
 * Verify a TOTP or recovery code WITHOUT promoting enrollment. Used for
 * step-up checks. Throws 'MFA is not enrolled' / 'Invalid authentication
 * code' / 'MFA_CODE_REPLAYED'.
 */
export async function verifyMfaCode(userId: string, code: string): Promise<true> {
  const u = await readMfaUser(userId)
  if (!u?.totpSecret) throw new Error('MFA is not enrolled')

  const trimmed = code.trim()

  // verifySync returns { valid, delta, timeStep } — NOT a boolean. Testing
  // the object itself would accept any 6-digit input; read .valid.
  let totp: { valid: boolean; timeStep?: number } | null = null
  try {
    totp = verifySync({ token: trimmed, secret: u.totpSecret }) as {
      valid: boolean
      timeStep?: number
    }
  } catch {
    totp = null // non-digit / wrong-length codes are simply invalid
  }

  if (totp?.valid) {
    const timeStep =
      typeof totp.timeStep === 'number'
        ? totp.timeStep
        : Math.floor(Date.now() / TOTP_STEP_MS)
    if (!(await claimTotpStep(userId, timeStep))) {
      await logAudit(userId, 'mfa.replay_rejected', 'TOTP code reuse rejected')
      throw new Error('MFA_CODE_REPLAYED')
    }
    await upgradeLegacyRecoveryCodes(userId, u.recoveryCodes)
    return true
  }

  // Recovery codes are single-use; consume on match. Hashed entries compare
  // by hash; legacy plaintext entries compare directly (and are gone once
  // used or upgraded).
  const stored: string[] = u.recoveryCodes ? safeParse(u.recoveryCodes) : []
  const presentedHash = hashRecoveryCode(trimmed)
  const idx = stored.findIndex((entry) =>
    isHashedRecoveryCode(entry)
      ? safeEqual(entry, presentedHash)
      : safeEqual(normalizeRecoveryCode(entry), normalizeRecoveryCode(trimmed)),
  )
  if (idx !== -1) {
    const remaining = stored.filter((_, i) => i !== idx)
    // Claim the current step too, so a TOTP code from this window cannot
    // be combined with the recovery code in a parallel session.
    await claimTotpStep(userId, Math.floor(Date.now() / TOTP_STEP_MS))
    await db.user.update({
      where: { id: userId },
      data: { recoveryCodes: JSON.stringify(remaining) },
    })
    await logAudit(userId, 'mfa.recovery_code_used', 'recovery code consumed')
    return true
  }

  await logAudit(userId, 'mfa.verify_failed', 'TOTP code rejected')
  throw new Error('Invalid authentication code')
}

/** Hash any legacy plaintext recovery codes in place after a TOTP success. */
async function upgradeLegacyRecoveryCodes(
  userId: string,
  storedJson: string | null,
): Promise<void> {
  if (!storedJson) return
  const stored = safeParse(storedJson)
  if (!stored.some((entry) => !isHashedRecoveryCode(entry))) return
  await db.user.update({
    where: { id: userId },
    data: {
      recoveryCodes: JSON.stringify(
        stored.map((entry) => (isHashedRecoveryCode(entry) ? entry : hashRecoveryCode(entry))),
      ),
    },
  }).catch(() => {
    // Best-effort upgrade; the verified code already claimed its step.
  })
}

/**
 * Verify a code and, on first success, promote the factor to enrolled.
 * This is the login-gate and enrollment-confirmation path.
 */
export async function verifyMfaFactor(
  _req: NextRequest,
  userId: string,
  code: string,
): Promise<MfaVerifyResponse> {
  const before = await readMfaUser(userId)
  if (!before?.totpSecret) throw new Error('MFA is not enrolled')
  await verifyMfaCode(userId, code)
  if (!before.mfaEnrolledAt) {
    await db.user.update({
      where: { id: userId },
      data: { mfaEnrolledAt: new Date() },
    })
  }
  await logAudit(
    userId,
    'mfa.verify',
    before.mfaEnrolledAt ? 'TOTP verified' : 'TOTP enrolled + verified',
  )
  return { verified: true, factorId: crypto.randomUUID() }
}

/** Remove the factor entirely. Callers enforce step-up before calling. */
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
  try {
    const v = JSON.parse(s)
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []
  } catch {
    return []
  }
}
