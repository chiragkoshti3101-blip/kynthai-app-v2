import { NextRequest } from 'next/server'
import { db } from '@/lib/db'
import { rateLimit } from '@/lib/security'
import { requireAuth, requireAuthWithCsrf, jsonError, jsonOk } from '@/lib/api-helpers'
import { makeDoctorInviteSlug, doctorInviteUrl } from '@/lib/doctor-invite'

export const dynamic = 'force-dynamic'

async function verifiedProfile(userId: string) {
  const profile = await db.doctorProfile.findUnique({
    where: { userId },
    include: { user: { select: { name: true } } },
  })
  if (!profile) return { error: jsonError('Doctor profile not found. Submit verification first.', 404) }
  if (!profile.verified) return { error: jsonError('Only verified doctors get a shareable invite link.', 403) }
  return { profile }
}

function origin(req: NextRequest): string {
  return process.env.NEXT_PUBLIC_APP_URL?.replace(/\/$/, '') || req.nextUrl.origin
}

/** GET /api/doctors/invite-link — current link (null until generated). */
export async function GET(req: NextRequest) {
  const limited = rateLimit(req)
  if (limited) return limited
  const { response, user } = await requireAuth(req)
  if (response || !user) return response!
  if (user.role !== 'doctor') return jsonError('Only doctors have invite links.', 403)
  const { profile, error } = await verifiedProfile(user.id)
  if (error || !profile) return error!
  const slug = (profile as any).inviteSlug as string | null
  return jsonOk({ slug, url: slug ? doctorInviteUrl(origin(req), slug) : null })
}

/** POST /api/doctors/invite-link — generate (or return existing) link. */
export async function POST(req: NextRequest) {
  const limited = rateLimit(req, 10, 60_000)
  if (limited) return limited
  const { response, user } = await requireAuthWithCsrf(req)
  if (response || !user) return response!
  if (user.role !== 'doctor') return jsonError('Only doctors have invite links.', 403)
  const { profile, error } = await verifiedProfile(user.id)
  if (error || !profile) return error!
  let slug = (profile as any).inviteSlug as string | null
  if (!slug) {
    for (let attempt = 0; attempt < 5 && !slug; attempt++) {
      const candidate = makeDoctorInviteSlug(profile.user?.name)
      try {
        const updated = await db.doctorProfile.update({
          where: { id: profile.id },
          data: { inviteSlug: candidate } as any,
        })
        slug = (updated as any).inviteSlug
      } catch {
        // Unique collision — retry with a fresh suffix.
      }
    }
    if (!slug) return jsonError('Could not generate invite link. Try again.', 500)
  }
  return jsonOk({ slug, url: doctorInviteUrl(origin(req), slug) })
}
