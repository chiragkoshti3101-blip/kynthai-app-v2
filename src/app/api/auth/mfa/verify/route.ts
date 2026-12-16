import { NextRequest } from 'next/server'
import { verifyMfaFactor } from '@/lib/mfa'
import { jsonError, jsonOk, readJson, requireAuth } from '@/lib/api-helpers'
import { rateLimit } from '@/lib/security'
import { checkCsrf } from '@/lib/csrf'

export const dynamic = 'force-dynamic'

/**
 * POST /api/auth/mfa/verify
 * Body: { code: string }  — a 6-digit TOTP code, or a recovery code.
 * On first success the factor becomes active.
 */
export async function POST(req: NextRequest) {
  try {
    const limited = rateLimit(req, 10, 60000)
    if (limited) return limited

    const csrfErr = await checkCsrf(req)
    if (csrfErr) return csrfErr

    const { response, user } = await requireAuth(req)
    if (response || !user) return response ?? jsonError('Authentication required', 401)

    const raw = await readJson<{ code: string }>(req)
    if (!raw?.code?.trim()) {
      return jsonError('code is required', 400)
    }

    const result = await verifyMfaFactor(req, user.id, raw.code)
    return jsonOk(result)
  } catch (error: any) {
    if (error?.message === 'MFA is not enrolled') {
      return jsonError('MFA is not enrolled. Start enrollment from your security settings.', 400)
    }
    if (error?.message === 'MFA_CODE_REPLAYED') {
      return jsonError('That code was already used. Wait for the next code from your authenticator app.', 401, 'MFA_CODE_REPLAYED')
    }
    if (error?.message === 'Invalid authentication code') {
      return jsonError('Incorrect code. Try the next code from your authenticator app.', 401)
    }
    return jsonError(error?.message || 'MFA verification failed', 400)
  }
}
