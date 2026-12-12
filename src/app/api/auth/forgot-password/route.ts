import { NextRequest } from 'next/server'
import { rateLimitProduction, rateLimit } from '@/lib/security'
import { jsonError, jsonOk } from '@/lib/api-helpers'
import { issuePasswordReset } from '@/lib/auth'
import { forgotPasswordSchema } from '@/lib/schemas/auth'
import { logger } from '@/lib/logger'
import { db } from '@/lib/db'

export const runtime = 'nodejs'

/**
 * POST /api/auth/forgot-password
 *
 * Issues a single-use password reset token and emails the link. Previously
 * this called Supabase's resetPasswordForEmail, but app accounts are local
 * (our own bcrypt password + JWT session), so Supabase never had a user record
 * to email and no link ever arrived. Now the token lives in our own schema
 * fields, and /api/auth/reset-password consumes it.
 */
export async function POST(req: NextRequest) {
  try {
    const limited = await rateLimit(req, 5, 60000, { globalKey: true })
    if (limited) return limited
    const distributed = await rateLimitProduction(req, 5, 60000)
    if (distributed) return distributed

    const body = await req.json().catch(() => null)
    const parsed = forgotPasswordSchema.safeParse(body)
    if (!parsed.success) {
      return jsonError('Valid email is required', 400, 'VALIDATION_ERROR')
    }

    const user = await db.user.findUnique({
      where: { email: parsed.data.email.toLowerCase().trim() },
      select: { id: true, email: true },
    })

    // Always answer the same way so the response cannot be used to
    // enumerate which addresses have accounts.
    if (user) {
      await issuePasswordReset(user.id, user.email).catch((e) =>
        logger.phiSafeError(e, 'auth.forgot-password.issue'),
      )
    }

    return jsonOk({ message: 'If an account exists, a reset link has been sent.' })
  } catch (error) {
    logger.phiSafeError(error, 'auth.forgot-password')
    return jsonError('Internal server error', 500, 'INTERNAL_ERROR')
  }
}
