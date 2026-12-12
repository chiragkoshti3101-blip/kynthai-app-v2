import { NextRequest } from 'next/server'
import { listMfaFactors } from '@/lib/mfa'
import { jsonOk, requireAuth } from '@/lib/api-helpers'

export const dynamic = 'force-dynamic'

/** GET /api/auth/mfa/status — is the second factor active for this user? */
export async function GET(req: NextRequest) {
  const { response, user } = await requireAuth(req)
  if (response || !user) return response ?? jsonOk({ enrolled: false, enrolledAt: null })
  const status = await listMfaFactors(req, user.id)
  return jsonOk(status)
}
