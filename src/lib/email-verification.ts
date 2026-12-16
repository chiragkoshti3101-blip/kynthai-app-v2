/**
 * Email verification for local accounts (M5). Registration previously
 * created immediately-usable unverified accounts with no verification
 * email at all, enabling email squatting. Now registration issues a
 * single-use token (stored encrypted + keyed hash via the encryption
 * middleware, like password-reset tokens) and emails a confirmation link;
 * sensitive operations can gate on emailVerified via
 * requireAuthWithVerified.
 */
import { randomBytes } from 'node:crypto';
import { hashValue } from '@/lib/encryption';
import { db } from '@/lib/db';
import { sendEmailReal } from '@/lib/integrations';
import { logAudit } from '@/lib/auth';

const VERIFY_TTL_MS = 24 * 60 * 60 * 1000;

export function hashVerificationToken(token: string): string {
  // Must match the encryption middleware, which stores
  // emailVerificationToken_hash as hashValue(rawToken) (keyed HMAC).
  return hashValue(token);
}

/** Issue + email a verification token. Returns true only on real delivery. */
export async function issueEmailVerification(
  userId: string,
  email: string,
): Promise<boolean> {
  const raw = randomBytes(32).toString('hex');
  await db.user.update({
    where: { id: userId },
    data: {
      emailVerificationToken: raw,
      emailVerificationExpires: new Date(Date.now() + VERIFY_TTL_MS),
    },
  });
  const base = process.env.NEXT_PUBLIC_APP_URL || 'https://kynthai.app';
  const link = `${base}/verify-email?token=${raw}`;
  const sent = await sendEmailReal({
    to: email,
    subject: 'Confirm your Kynthai email address',
    text:
      `Confirm this email address for your Kynthai account. The link expires in 24 hours:\n\n${link}\n\n` +
      'If you did not create a Kynthai account, ignore this email.',
    html:
      `<p>Confirm this email address for your Kynthai account. The link expires in 24 hours.</p>` +
      `<p><a href="${link}">Confirm my email</a></p>` +
      '<p style="color:#666;font-size:12px">If you did not create a Kynthai account, ignore this email.</p>',
  });
  await logAudit(userId, 'auth.email.verification_sent', 'verification email issued');
  return sent.ok === true && sent.mock !== true;
}

/** Consume a verification token; marks emailVerified on success. */
export async function consumeEmailVerification(token: string): Promise<boolean> {
  const tokenHash = hashVerificationToken(token.trim());
  const user = await db.user.findFirst({
    where: {
      emailVerificationToken_hash: tokenHash,
      emailVerificationExpires: { gt: new Date() },
    },
    select: { id: true },
  });
  if (!user) return false;
  const consumed = await db.user.updateMany({
    where: { id: user.id, emailVerificationToken_hash: tokenHash },
    data: {
      emailVerified: new Date(),
      emailVerificationToken: null,
      emailVerificationToken_enc: null,
      emailVerificationToken_hash: null,
      emailVerificationExpires: null,
    },
  });
  if (consumed.count !== 1) return false;
  await logAudit(user.id, 'auth.email.verified', 'email confirmed via token');
  return true;
}
