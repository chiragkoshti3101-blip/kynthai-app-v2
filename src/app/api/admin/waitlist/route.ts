import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { rateLimit } from '@/lib/security'
import { requireAdmin, jsonOk } from '@/lib/api-helpers'
import { logAudit } from '@/lib/auth'

export const dynamic = 'force-dynamic'

function csvCell(value: unknown): string {
  const text = value == null ? '' : String(value)
  return `"${text.replace(/"/g, '""')}"`
}

/** GET /api/admin/waitlist (?format=csv) — founding-family waitlist export. */
export async function GET(req: NextRequest) {
  const limited = rateLimit(req)
  if (limited) return limited
  const { response, user } = await requireAdmin(req)
  if (response || !user) return response!
  await logAudit(user.id, 'admin.waitlist.export')

  const rows = await db.newsletterSubscriber.findMany({
    where: { source: { in: ['founding_waitlist', 'doctor_invite', 'prelaunch'] } },
    orderBy: { createdAt: 'asc' },
    take: 10000,
  })

  if (req.nextUrl.searchParams.get('format') === 'csv') {
    const header = ['email', 'source', 'careContext', 'mainProblem', 'usState', 'consentAt', 'utmSource', 'utmMedium', 'utmCampaign', 'referralCode', 'createdAt']
    const lines = [header.join(',')]
    for (const row of rows as any[]) {
      lines.push(header.map((key) => csvCell(row[key] instanceof Date ? row[key].toISOString() : row[key])).join(','))
    }
    return new NextResponse(lines.join('\n'), {
      headers: {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': 'attachment; filename="kynthai-founding-waitlist.csv"',
        'Cache-Control': 'no-store',
      },
    })
  }
  return jsonOk({ count: rows.length, waitlist: rows })
}
