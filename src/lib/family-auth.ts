import { db } from './db'
import { matchesBearerToken } from './bearer-token'

export type FamilyMemberRole = 'owner' | 'caretaker' | 'viewer' | 'patient'

export interface FamilyAuthContext {
  familyId: string
  memberRole: FamilyMemberRole
  memberId: string
  familyName: string
}

/**
 * Resolve the caller's family context from the DB.
 * Returns null if the user is not a member of any family.
 */
/**
 * Central family-membership predicates (H3). A linked real account only
 * counts as a family member once it has ACCEPTED the invite
 * (inviteStatus='accepted'). Pending/declined rows grant nothing, and an
 * unlinked profile (userId=null) is owner-managed data, not a membership.
 * Every authorization query must go through these helpers or include
 * ACCEPTED_INVITE_STATUS explicitly.
 */
export const ACCEPTED_INVITE_STATUS = 'accepted' as const

export function acceptedMembershipWhere(userId: string, familyId?: string) {
  return {
    userId,
    inviteStatus: ACCEPTED_INVITE_STATUS,
    ...(familyId ? { familyId } : {}),
  }
}

export async function findAcceptedMembership(userId: string, familyId?: string) {
  return db.familyMember.findFirst({
    where: acceptedMembershipWhere(userId, familyId),
  })
}

export async function isAcceptedFamilyMember(
  userId: string,
  familyId: string,
): Promise<boolean> {
  const membership = await db.familyMember.findFirst({
    where: acceptedMembershipWhere(userId, familyId),
    select: { id: true },
  })
  return !!membership
}

/**
 * May `callerId` access/manage this member profile's health data?
 * - The family owner and accepted caretakers manage unlinked profiles and
 *   accepted members.
 * - A pending linked account has not consented: nobody gets its data
 *   through the family until it accepts, including the owner.
 * - The linked user themself only after acceptance.
 */
export function canAccessMemberProfile(input: {
  callerId: string
  familyOwnerId: string
  memberUserId: string | null
  inviteStatus: string | null | undefined
  callerMembershipRole?: string | null
}): boolean {
  const { callerId, familyOwnerId, memberUserId, inviteStatus } = input
  const linkedPending =
    memberUserId !== null && inviteStatus !== ACCEPTED_INVITE_STATUS
  if (linkedPending) return false
  if (callerId === familyOwnerId) return true
  if (memberUserId !== null && callerId === memberUserId) return true
  return input.callerMembershipRole === 'caretaker'
}

export async function resolveFamilyContext(
  userId: string
): Promise<FamilyAuthContext | null> {
  // Check if user owns a family
  const ownedFamily = await db.family.findFirst({
    where: { ownerId: userId },
    select: { id: true, name: true },
  })

  if (ownedFamily) {
    const memberRecord = await db.familyMember.findFirst({
      where: acceptedMembershipWhere(userId, ownedFamily.id),
      select: { id: true, role: true },
    })
    return {
      familyId: ownedFamily.id,
      memberRole: (memberRecord?.role as FamilyMemberRole) ?? 'owner',
      memberId: memberRecord?.id ?? '',
      familyName: ownedFamily.name,
    }
  }

  // Check if user is an ACCEPTED member (not owner) of any family.
  // A pending invite is not membership (H3 consent).
  const membership = await db.familyMember.findFirst({
    where: acceptedMembershipWhere(userId),
    include: {
      family: {
        select: { id: true, name: true },
      },
    },
  })

  if (membership && membership.familyId) {
    return {
      familyId: membership.familyId,
      memberRole: (membership.role as FamilyMemberRole) ?? 'viewer',
      memberId: membership.id,
      familyName: membership.family.name,
    }
  }

  return null
}

/**
 * Assert that the user has access to a family. Returns the context or an error descriptor.
 */
export async function assertFamilyAccess(
  userId: string
): Promise<FamilyAuthContext | { error: 'NO_FAMILY' | 'NOT_MEMBER'; status: number }> {
  const ctx = await resolveFamilyContext(userId)
  if (!ctx) return { error: 'NO_FAMILY', status: 404 }
  return ctx
}

/**
 * Check if a family member role has a specific permission.
 */
export function familyMemberHasPermission(
  role: FamilyMemberRole,
  permission: 'read' | 'write' | 'manage_members' | 'delete' | 'view_sensitive'
): boolean {
  const permissions: Record<FamilyMemberRole, Set<string>> = {
    owner:      new Set(['read', 'write', 'manage_members', 'delete', 'view_sensitive']),
    caretaker:  new Set(['read', 'write', 'view_sensitive']),
    viewer:     new Set(['read']),
    patient:    new Set(['read', 'write']),
  }
  return permissions[role]?.has(permission) ?? false
}

/**
 * Verify a relationship verification token for a family member invite.
 * Used during invite accept to validate the guardian/patient relationship.
 */
export async function verifyRelationshipToken(
  memberId: string,
  token: string
): Promise<boolean> {
  if (!token || token.length < 32) return false
  const member = await db.familyMember.findUnique({
    where: { id: memberId },
  })
  if (!member) return false
  const m = member as unknown as Record<string, string | null>
  return m.inviteToken === token ||
    matchesBearerToken(token, m.relationVerificationToken_hash, m.relationVerificationToken)
}
