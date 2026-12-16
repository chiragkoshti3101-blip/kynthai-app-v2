import { NextRequest } from 'next/server'
import { enrollMfaFactor } from '@/lib/mfa'
import { jsonError, jsonOk, readJson, requireAuth } from '@/lib/api-helpers'
import { rateLimit } from '@/lib/security'
import { checkCsrf } from '@/lib/csrf'

export const dynamic = 'force-dynamic'

/**
 * POST /api/auth/mfa/setup
 * Begin TOTP enrollment. Returns a QR code + secret + recovery codes.
 * The factor is not active until the first valid code is verified via
 * /api/auth/mfa/verify.
 */
export async function POST(req: NextRequest) {
  try {
    const limited = rateLimit(req, 5, 60000)
    if (limited) return limited

    const csrfErr = await checkCsrf(req)
    if (csrfErr) return csrfErr

    const { response, user } = await requireAuth(req)
    if (response || !user) return response ?? jsonError('Authentication required', 401)

    // H1 step-up: re-enrolment needs the current code or password; first
    // enrolment needs the password when the account has one.
    const raw = await readJson<{ code?: string; password?: string }>(req).catch(() => null)
    const result = await enrollMfaFactor(req, user.id, user.email, {
      code: raw?.code,
      password: raw?.password,
    })
    return jsonOk(result)
  } catch (error: any) {
    if (error?.message === 'MFA_STEP_UP_REQUIRED') {
      return jsonError(
        'Confirm your current authenticator code or password to change two-factor authentication.',
        403,
        'MFA_STEP_UP_REQUIRED',
      )
    }
    if (error?.message === 'MFA_CODE_REPLAYED') {
      return jsonError('That code was already used. Wait for the next code.', 401, 'MFA_CODE_REPLAYED')
    }
    return jsonError(error?.message || 'MFA setup failed', 400)
  }
}
