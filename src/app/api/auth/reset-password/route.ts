import { NextRequest } from 'next/server'
import { createHash } from 'node:crypto'
import { z } from 'zod'
import { db } from '@/lib/db'
import { logAudit, hashPassword, hashResetToken } from '@/lib/auth'
import { sendEmailReal } from '@/lib/integrations'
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

    const newHash = await hashPassword(parsed.data.password)

    // Single use: consume the token in the same write that changes the password,
    // so a replay of the same link cannot change the password again.
    const consumed = await db.user.updateMany({
      where: { id: user.id, passwordResetToken_hash: tokenHash },
      data: {
        password: newHash,
        passwordResetToken: null,
        passwordResetToken_enc: null,
        passwordResetToken_hash: null,
        passwordResetExpires: null,
      },
    })
    if (consumed.count !== 1) {
      return jsonError('This reset link has already been used. Please request a new one.', 400, 'RESET_ALREADY_USED')
    }

    await logAudit(user.id, 'auth.password.reset', 'Password reset completed via emailed single-use token')

    return jsonOk({ message: 'Password updated. You can now sign in with your new password.' })
  } catch (error) {
    logger.phiSafeError(error, 'auth.reset-password')
    return jsonError('Internal server error', 500, 'INTERNAL_ERROR')
  }
}
