import { NextRequest } from 'next/server'
import { db } from '@/lib/db'
import { logAudit } from '@/lib/auth'
import { sanitizeText, rateLimit } from '@/lib/security'
import { requireAuth, requireAuthWithCsrf, jsonError, jsonOk, readJson, audit, checkConsent } from '@/lib/api-helpers'
import { createMemberSchema, familyMembersQuerySchema } from '@/lib/schemas'
import { canAddMemberProfile, entitlementsFor } from '@/lib/entitlements'
import { isValidIanaTimezone } from '@/lib/reminder-clock'
import { acceptedMembershipWhere } from '@/lib/family-auth'
import crypto from 'crypto'
export const dynamic = 'force-dynamic'

// POST /api/family/members — add a member to the caller's family.
// Authorization: family owner or a caretaker can add members.
export async function POST(req: NextRequest) {
  const limited = rateLimit(req)
  if (limited) return limited

  const { response, user } = await requireAuthWithCsrf(req)
  if (response || !user) return response!
  const u = user!

  const consentErr = checkConsent(u)
  if (consentErr) return consentErr

  const rawBody = await readJson(req)
  if (!rawBody) return jsonError('Invalid JSON', 400, 'INVALID_JSON')
  const memberResult = createMemberSchema.safeParse(rawBody)
  if (!memberResult.success) {
    const fields: Record<string, string> = {}
    for (const issue of memberResult.error.issues) {
      fields[String(issue.path.join('.') || 'body')] = issue.message
    }
    return jsonError('Validation failed', 422, 'VALIDATION_ERROR', { fields })
  }
  const body = memberResult.data
  const name = (body.name as string).trim()
  if (!name) return jsonError('Member name is required', 400, 'VALIDATION_ERROR')

  // COMPLIANCE (COPPA/family governance): minors (age < 18) require documented
  // parental consent in the form of guardianName and explicit parentalConsentGiven.
  const memberAge: number | null = body.age !== undefined && body.age !== null
    ? Number(body.age) : null
  if (memberAge !== null && memberAge < 18) {
    if (!(body as Record<string, unknown>).parentalConsentGiven) {
      return jsonError(
        'Parental or guardian consent is required to add a family member under 18. ' +
        'Provide parentalConsentGiven=true and guardianName to proceed.',
        403,
        'PARENTAL_CONSENT_REQUIRED',
      )
    }
    const guardianName = (body as Record<string, unknown>).guardianName
      ? String((body as Record<string, unknown>).guardianName).trim() : ''
    if (!guardianName) {
      return jsonError(
        'guardianName (legal name of parent/guardian) is required when adding a member under 18.',
        400,
        'GUARDIAN_NAME_REQUIRED',
      )
    }
    await logAudit(u.id, 'family.member.add.minor', `member=${name} guardian=${guardianName}`)
  }

  let family = body.familyId
    ? await db.family.findUnique({ where: { id: body.familyId } })
    : await db.family.findFirst({ where: { ownerId: u.id } })
  if (!family) {
    family = await db.family.create({ data: { name: `${u.name}'s Family`, ownerId: u.id } })
  }

  // Permission check: must be owner or have manage_members permission
  const isOwner = family.ownerId === u.id
  if (!isOwner) {
    const memberRecord = await db.familyMember.findFirst({
      where: acceptedMembershipWhere(u.id, family.id)
    })
    const memberRole = memberRecord?.role ?? 'viewer'
    const canManage = memberRole === 'caretaker' || memberRole === 'owner'
    if (!canManage) {
      return jsonError('Forbidden — you do not have permission to add members to this family', 403)
    }
  }

  // H10: profile cap follows the family owner's published plan
  // (Free/Plus 1 profile including the owner, Family Pro 4). Enforce here
  // too so the direct-add path can't bypass the invite-route limit.
  const owner = family.ownerId === u.id
    ? u
    : await db.user.findUnique({ where: { id: family.ownerId }, select: { subscriptionTier: true } });
  const memberCount = await db.familyMember.count({ where: { familyId: family.id } });
  if (!canAddMemberProfile(owner?.subscriptionTier, memberCount)) {
    const limit = entitlementsFor(owner?.subscriptionTier).maxMemberProfiles;
    return jsonError(
      `Your plan includes ${limit} member profile${limit === 1 ? '' : 's'}. Upgrade to Family Pro for up to 4.`,
      403,
      'PLAN_LIMIT_REACHED',
    );
  }

  // H3 consent: a real account can never be attached directly. Adding
  // someone else's userId creates a PENDING invite addressed to their
  // email (userId stays null, so no access flows) that only they can
  // accept via POST /api/family/invite. Direct-add is only for unlinked
  // owner-managed profiles, or the caller's own profile.
  const targetUserId = body.userId || null
  let inviteEmail: string | null = null
  let inviteToken: string | null = null
  let inviteStatus = 'accepted'
  let linkedUserId: string | null = null
  if (targetUserId && targetUserId !== u.id) {
    const target = await db.user.findUnique({
      where: { id: targetUserId },
      select: { id: true, email: true },
    })
    if (!target) return jsonError('User not found', 404, 'USER_NOT_FOUND')
    const already = await db.familyMember.findFirst({
      where: {
        familyId: family.id,
        OR: [{ userId: target.id }, { inviteEmail: target.email }],
      },
      select: { id: true },
    })
    if (already) return jsonError('Already a member or invited', 409, 'ALREADY_MEMBER')
    inviteEmail = target.email
    inviteToken = crypto.randomBytes(32).toString('hex')
    inviteStatus = 'pending'
    linkedUserId = null
  } else if (targetUserId === u.id) {
    linkedUserId = u.id
  }

  const member = await db.familyMember.create({
    data: {
      familyId: family.id,
      userId: linkedUserId,
      name,
      relation: sanitizeText(body.relation, 60) || 'self',
      age: Number(body.age) || null,
      role: sanitizeText(body.role, 30) || 'patient',
      color: sanitizeText(body.color, 30) || 'emerald',
      conditions: JSON.stringify(Array.isArray(body.conditions) ? body.conditions : []),
      timezone: isValidIanaTimezone(body.timezone) ? body.timezone : null,
      photoUrl: sanitizeText(body.photoUrl, 500) || null,
      inviteEmail,
      inviteToken,
      inviteStatus,
      inviteExpiresAt: inviteStatus === 'pending'
        ? new Date(Date.now() + 30 * 24 * 60 * 60 * 1000)
        : null,
    },
  })

  await logAudit(
    u.id,
    inviteStatus === 'pending' ? 'family.member.invite' : 'family.member.add',
    `member=${member.id} family=${family.id} inviteStatus=${inviteStatus}`,
  )
  return jsonOk({
    ...member,
    // Never echo the invite token back to the inviter.
    inviteToken: undefined,
    pendingConsent: inviteStatus === 'pending',
  })
}
