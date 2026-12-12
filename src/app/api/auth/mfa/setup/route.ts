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

    const result = await enrollMfaFactor(req, user.id, user.email)
    return jsonOk(result)
  } catch (error: any) {
    return jsonError(error?.message || 'MFA setup failed', 400)
  }
}
