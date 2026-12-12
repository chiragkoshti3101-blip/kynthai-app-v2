import { NextRequest } from 'next/server'
import { createMfaChallenge } from '@/lib/mfa'
import { jsonError, jsonOk, readJson, requireAuth } from '@/lib/api-helpers'
import { rateLimit } from '@/lib/security'
import { checkCsrf } from '@/lib/csrf'

export const dynamic = 'force-dynamic'

/**
 * POST /api/auth/mfa/challenge
 * Creates a TOTP challenge for the authenticated user (audit + rate-limit
 * anchor for the step-up flow).
 */
export async function POST(req: NextRequest) {
  try {
    const limited = rateLimit(req, 10, 60000)
    if (limited) return limited

    const csrfErr = await checkCsrf(req)
    if (csrfErr) return csrfErr

    const { response, user } = await requireAuth(req)
    if (response || !user) return response ?? jsonError('Authentication required', 401)

    const raw = await readJson<{ factorId?: string }>(req)
    const result = await createMfaChallenge(req, user.id)
    return jsonOk(result)
  } catch (error: any) {
    return jsonError(error?.message || 'MFA challenge failed', 400)
  }
}
