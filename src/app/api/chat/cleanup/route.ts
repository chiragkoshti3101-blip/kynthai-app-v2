import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { requireSystemToken, jsonError } from '@/lib/api-helpers'
import { recordAuditSync } from '@/lib/audit-logger'
import { logger } from '@/lib/logger'
// Prevent static generation — requires runtime context
export const dynamic = 'force-dynamic'

export async function GET(req: NextRequest) {
  return POST(req)
}

/**
 * POST /api/chat/cleanup — cron job to delete expired messages.
 *
 * Requires CRON_SECRET bearer token or admin role.
 * Schedule via external cron (e.g. Vercel Cron, GitHub Actions, etc.):
 *
 *   curl -X POST https://your-app.com/api/chat/cleanup \
 *     -H "Authorization: Bearer $CRON_SECRET"
 */
export async function POST(req: NextRequest) {
  const { response, user } = await requireSystemToken(req)
  if (response || !user) return response || jsonError('Unauthorized', 401)

  const scheduled = user.id === 'system'
  const actor = scheduled ? 'scheduler' : 'administrator'
  const userId = scheduled ? null : user.id
  try {
    const result = await db.chatMessage.deleteMany({
      where: {
        expiresAt: { lte: new Date() },
      },
    })
    const saved = await recordAuditSync(userId, 'chat.cleanup.cron', {
      category: 'system', outcome: 'success',
      metadata: { actor, operation: 'delete_expired_messages', deleted: result.count },
    })
    if (!saved.ok) return jsonError('Cleanup completed but the audit write failed', 503, 'AUDIT_ERROR')
    return NextResponse.json({
      success: true,
      deleted: result.count,
    })
  } catch (error) {
    await recordAuditSync(userId, 'chat.cleanup.cron', {
      category: 'system', outcome: 'error',
      metadata: { actor, operation: 'delete_expired_messages' },
    })
    logger.phiSafeError(error, 'chat.cleanup')
    return jsonError('Chat cleanup failed', 500, 'CLEANUP_ERROR')
  }
}
