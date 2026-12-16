import { NextRequest } from 'next/server'
import { z } from 'zod'
import { db } from '@/lib/db'
import { hashResetToken } from '@/lib/auth'
import { applyPasswordChange } from '@/lib/password-change'
import { rateLimit, validatePasswordStrength } from '@/lib/security'
import { jsonError, jsonOk } from '@/lib/api-helpers'
import { logger } from '@/lib/logger'

export const runtime = 'nodejs'

/**
 * POST /api/auth/reset-password
 *
 * Completes a password reset using a single-use token that was emailed by
 * /api/auth/forgot-password. The raw token only ever exists in the email; the
 * database stores a SHA-256 hash plus an expiry.
 *
 * This previously delegated to Supabase auth, which never issues a session for
 * app-local accounts (our own login creates the session), so the flow could
 * not work end to end and there was no emailed token at all.
 */

const ResetSchema = z.object({
  password: z.string().min(8),
  token: z.string().min(16, 'A valid reset token is required'),
})


export async function POST(req: NextRequest) {
  try {
    const limited = rateLimit(req, 5, 60000)
    if (limited) return limited

    const body = await req.json().catch(() => null)
    const parsed = ResetSchema.safeParse(body)
    if (!parsed.success) {
      return jsonError('A valid reset token and an 8+ character password are required', 400, 'VALIDATION_ERROR')
    }

    const strength = validatePasswordStrength(parsed.data.password)
    if (!strength.valid) {
      return jsonError(strength.errors.join('; '), 400, 'WEAK_PASSWORD')
    }

    const tokenHash = hashResetToken(parsed.data.token.trim())
    const user = await db.user.findFirst({
      where: {
        passwordResetToken_hash: tokenHash,
        passwordResetExpires: { gt: new Date() },
      },
      select: { id: true, email: true },
    })
    if (!user) {
      // Same message whether the token is unknown or expired — no enumeration.
      return jsonError('This reset link is invalid or has expired. Please request a new one.', 400, 'RESET_INVALID')
    }

    // H2: change BOTH credential stores, revoke all sessions, notify.
    // The local write consumes the token atomically (single use).
    const result = await applyPasswordChange({
      userId: user.id,
      email: user.email,
      newPassword: parsed.data.password,
      source: 'reset',
      writeLocalHash: async (hash) => {
        const consumed = await db.user.updateMany({
          where: { id: user.id, passwordResetToken_hash: tokenHash },
          data: {
            password: hash,
            passwordResetToken: null,
            passwordResetToken_enc: null,
            passwordResetToken_hash: null,
            passwordResetExpires: null,
          },
        })
        return consumed.count === 1
      },
    })
    if (!result.ok) {
      return jsonError(result.error ?? 'Password update failed', 400, result.code)
    }

    return jsonOk({ message: 'Password updated. All sessions were signed out — sign in with your new password.' })
  } catch (error) {
    logger.phiSafeError(error, 'auth.reset-password')
    return jsonError('Internal server error', 500, 'INTERNAL_ERROR')
  }
}
