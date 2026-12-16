import { randomUUID } from 'crypto';
import { db } from '@/lib/db';

/**
 * Revoke every local (kynthai-session) session issued up to now for a user.
 * Readers reject tokens whose issuance predates an unexpired revocation row,
 * so a fresh login after this call works while stolen/old cookies die.
 * Used on password reset/update (H2), MFA disable/re-enrol, and erasure.
 */
export async function revokeAllLocalSessions(userId: string, reason: string): Promise<void> {
  await db.revokedSession.create({
    data: {
      userId,
      sessionJti: randomUUID(),
      reason,
      expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
    },
  });
}

/** Revoke one local session by its jti (logout, M7). */
export async function revokeLocalSessionJti(
  userId: string,
  jti: string,
  reason = 'logout',
): Promise<void> {
  await db.revokedSession.create({
    data: {
      userId,
      sessionJti: jti,
      reason,
      expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
    },
  }).catch((err: unknown) => {
    // Unique jti: a second logout with the same cookie is already revoked.
    const code = (err as { code?: string })?.code;
    if (code !== 'P2002') throw err;
  });
}

/**
 * Is this verified local session revoked? Checks both the per-jti row
 * (logout) and user-wide rows newer than issuance (password change etc.).
 * Throws on DB failure — callers fail closed.
 */
export async function isLocalSessionRevoked(claims: {
  userId: string;
  jti: string | null;
  issuedAt: Date;
}): Promise<boolean> {
  const revoked = await db.revokedSession.findFirst({
    where: {
      userId: claims.userId,
      expiresAt: { gt: new Date() },
      OR: [
        ...(claims.jti ? [{ sessionJti: claims.jti }] : []),
        // User-wide revocations only: a per-session logout row (reason
        // 'logout', matched by jti above) must not kill other devices.
        { revokedAt: { gte: claims.issuedAt }, reason: { not: 'logout' } },
      ],
    },
    orderBy: { revokedAt: 'desc' },
    take: 1,
  });
  return !!revoked;
}
