import { NextRequest } from 'next/server'
import { db } from '@/lib/db'
import { rateLimit } from '@/lib/security'
import { jsonOk, jsonError, requireAuthWithCsrf } from '@/lib/api-helpers'

export const dynamic = 'force-dynamic'

// Only disclose whether this Android token is registered to the caller.
// No tokens in query strings, responses or audit records.
export async function POST(req: NextRequest) {
  const limited = rateLimit(req)
  if (limited) return limited
  const { user, response } = await requireAuthWithCsrf(req)
  if (response || !user) return response || jsonError('Unauthorized', 401)
  const body = await req.json().catch(() => null)
  const token = typeof body?.token === 'string' ? body.token.trim() : ''
  if (token.length < 20 || token.length > 4096) return jsonError('Invalid registration', 400)
  try {
    const count = await db.pushSubscription.count({ where: { userId: user.id, type: 'fcm', token } })
    return jsonOk({ registered: count > 0 })
  } catch {
    return jsonError('Unable to check registration', 503)
  }
}
