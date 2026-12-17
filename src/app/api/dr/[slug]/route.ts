import { NextRequest } from 'next/server'
import { db } from '@/lib/db'
import { rateLimit } from '@/lib/security'
import { jsonError, jsonOk } from '@/lib/api-helpers'
import { isDoctorInviteSlug } from '@/lib/doctor-invite'

export const dynamic = 'force-dynamic'

/** GET /api/dr/:slug — public doctor invite info. No PHI, name/specialty only. */
export async function GET(req: NextRequest, { params }: { params: Promise<{ slug: string }> }) {
  const limited = rateLimit(req, 30, 60_000)
  if (limited) return limited
  const { slug } = await params
  if (!isDoctorInviteSlug(slug)) return jsonError('Invite link not found.', 404)
  const profile = await db.doctorProfile.findUnique({
    where: { inviteSlug: slug } as any,
    include: { user: { select: { name: true } } },
  }).catch(() => null)
  if (!profile || !profile.verified) return jsonError('Invite link not found.', 404)
  return jsonOk({
    doctorName: profile.user?.name || 'Your doctor',
    specialization: profile.specialization,
    verified: true,
  })
}
