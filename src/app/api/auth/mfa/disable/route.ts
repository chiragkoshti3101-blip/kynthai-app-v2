import { NextRequest } from 'next/server'
import { unenrollMfaFactor } from '@/lib/mfa'
import { jsonError, jsonOk, readJson, requireAuth } from '@/lib/api-helpers'
import { rateLimit } from '@/lib/security'
import { checkCsrf } from '@/lib/csrf'

export const dynamic = 'force-dynamic'

/**
 * POST /api/auth/mfa/disable
 * Remove the second factor. Requires the user's current TOTP code — a bare
 * session cookie must never be enough to strip a second factor.
 */
export async function POST(req: NextRequest) {
  try {
    const limited = rateLimit(req, 5, 60000)
    if (limited) return limited

    const csrfErr = await checkCsrf(req)
    if (csrfErr) return csrfErr

    const { response, user } = await requireAuth(req)
    if (response || !user) return response ?? jsonError('Authentication required', 401)

    const raw = await readJson<{ code?: string }>(req)
    if (!raw?.code?.trim()) {
      return jsonError(
        'Enter your current authenticator code to disable two-factor authentication',
        403,
        'MFA_STEP_UP_REQUIRED',
      )
    }

    // Confirm the code BEFORE unenrolling, so a wrong code keeps the factor on.
    const { verifyMfaFactor } = await import('@/lib/mfa')
    await verifyMfaFactor(req, user.id, raw.code)

    await unenrollMfaFactor(req, user.id)
    return jsonOk({ success: true, message: 'Two-factor authentication disabled' })
  } catch (error: any) {
    if (error?.message === 'MFA_CODE_REPLAYED') {
      return jsonError('That code was already used. Wait for the next code from your authenticator app.', 401, 'MFA_CODE_REPLAYED')
    }
    if (error?.message === 'Invalid authentication code') {
      return jsonError('Incorrect code — two-factor authentication remains enabled.', 401)
    }
    return jsonError(error?.message || 'MFA disable failed', 400)
  }
}
