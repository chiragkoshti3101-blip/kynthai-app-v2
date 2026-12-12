import { NextRequest } from 'next/server'
import { rateLimitProduction, rateLimit } from '@/lib/security'
import { jsonError, jsonOk } from '@/lib/api-helpers'
import { issuePasswordReset } from '@/lib/auth'
import { isEmailEnabled } from '@/lib/integrations'
import { forgotPasswordSchema } from '@/lib/schemas/auth'
import { logger } from '@/lib/logger'
import { db } from '@/lib/db'

export const runtime = 'nodejs'

/**
 * POST /api/auth/forgot-password
 *
 * Issues a single-use password reset token and emails the link.
 *
 * BUG: this route used to answer "If an account exists, a reset link has been
 * sent." unconditionally. With no email provider configured, the send silently
 * degrades to a mock success, so a customer who forgot their password was told
 * a link was on its way, then waited forever for an email that was never going
 * to arrive — permanently locked out of their own health records.
 *
 * It now reports the outage honestly. The message is deliberately identical
 * whether or not the address has an account, so the response still cannot be
 * used to enumerate users; what changed is that a real customer is told the
 * truth and pointed at support instead of being left waiting.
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

    // Fail loudly rather than pretending: no provider means no email, and the
    // honest answer to "is my link coming?" is no.
    if (!isEmailEnabled()) {
      logger.error(
        '[auth.forgot-password] EMAIL OUTAGE: no SENDGRID_API_KEY / SENDGRID_FROM_EMAIL configured. ' +
          'A password reset was requested and cannot be delivered. Set both vars to re-enable.',
        { email: parsed.data.email },
      )
      return jsonError(
        'Password reset is temporarily unavailable. Please contact support and we will restore your access.',
        503,
        'EMAIL_NOT_CONFIGURED',
      )
    }

    const user = await db.user.findUnique({
      where: { email: parsed.data.email.toLowerCase().trim() },
      select: { id: true, email: true },
    })

    // Same response for an unknown address, so the outcome cannot be used to
    // enumerate which emails have accounts.
    if (user) {
      const delivered = await issuePasswordReset(user.id, user.email).catch((e) => {
        logger.phiSafeError(e, 'auth.forgot-password.issue')
        return false
      })
      if (!delivered) {
        return jsonError(
          'We could not send your reset link. Please try again in a few minutes or contact support.',
          503,
          'EMAIL_SEND_FAILED',
        )
      }
    }

    return jsonOk({ message: 'If an account exists, a reset link has been sent.' })
  } catch (error) {
    logger.phiSafeError(error, 'auth.forgot-password')
    return jsonError('Internal server error', 500, 'INTERNAL_ERROR')
  }
}
