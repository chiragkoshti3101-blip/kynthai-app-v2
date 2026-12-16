/**
 * Unified credential change (H2).
 *
 * Login tries Supabase Auth first and falls back to the local bcrypt hash,
 * so changing only one store leaves the old password working. Every
 * password reset/update goes through here:
 *   1. Update the Supabase Auth credential (admin API). 'not-found' means
 *      a local-only account; a real error aborts before anything changes.
 *   2. Update the local bcrypt hash (caller supplies the write so reset can
 *      consume its token atomically in the same update).
 *   3. Revoke all local sessions; Supabase refresh sessions are revoked by
 *      GoTrue on password change (project setting — see PR notes) and, when
 *      the caller holds an access JWT, by an explicit global sign-out.
 *   4. Notify the account email that the password changed.
 */
import { hashPassword, logAudit } from '@/lib/auth';
import { updateSupabasePassword, signOutSupabaseGlobal } from '@/lib/supabase-admin';
import { revokeAllLocalSessions } from '@/lib/local-session-revocation';
import { sendEmailReal } from '@/lib/integrations';
import { logger } from '@/lib/logger';

export interface PasswordChangeResult {
  ok: boolean;
  /** 'supabase+local' | 'local-only' when ok. */
  stores?: string;
  notified?: boolean;
  error?: string;
  code?: string;
}

export async function applyPasswordChange(input: {
  userId: string;
  email: string;
  newPassword: string;
  source: 'reset' | 'update';
  /** Writes the local hash; return false if the write did not apply. */
  writeLocalHash: (hash: string) => Promise<boolean>;
  /** Current Supabase access JWT, when the caller has one (update flow). */
  supabaseAccessJwt?: string | null;
}): Promise<PasswordChangeResult> {
  const { userId, email, newPassword, source } = input;

  const supabaseResult = await updateSupabasePassword(userId, newPassword);
  if (supabaseResult.status === 'error') {
    return {
      ok: false,
      error: 'Password could not be updated. Please try again or contact support.',
      code: 'PASSWORD_UPDATE_FAILED',
    };
  }
  if (
    supabaseResult.status === 'not-configured' &&
    process.env.NODE_ENV === 'production'
  ) {
    // Without the admin key we cannot prove the Supabase credential was
    // changed; refusing is safer than silently diverging the stores.
    logger.error('[password-change] Supabase admin not configured in production');
    return {
      ok: false,
      error: 'Password update is temporarily unavailable. Please contact support.',
      code: 'PASSWORD_UPDATE_UNAVAILABLE',
    };
  }

  const hash = await hashPassword(newPassword);
  const wrote = await input.writeLocalHash(hash);
  if (!wrote) {
    return {
      ok: false,
      error: 'This reset link has already been used. Please request a new one.',
      code: 'RESET_ALREADY_USED',
    };
  }

  // Revoke every local session issued up to now (including any the caller
  // holds — they sign in again with the new password).
  await revokeAllLocalSessions(userId, 'password_change');

  if (input.supabaseAccessJwt) {
    const signOut = await signOutSupabaseGlobal(input.supabaseAccessJwt);
    if (signOut.status === 'error') {
      logger.phiSafeError(
        new Error(signOut.message),
        'password-change.supabase-signout',
      );
    }
  }

  const stores =
    supabaseResult.status === 'ok' ? 'supabase+local' : 'local-only';
  await logAudit(
    userId,
    source === 'reset' ? 'auth.password.reset' : 'auth.password.update',
    `stores=${stores} sessions_revoked=all`,
    'security',
  );

  let notified = false;
  try {
    const sent = await sendEmailReal({
      to: email,
      subject: 'Your Kynthai password was changed',
      text:
        'Your Kynthai password was just changed and all signed-in sessions were signed out.\n\n' +
        'If this was you, sign in with your new password. If it was not you, ' +
        'reset your password immediately and contact support@kynthai.app.',
      html:
        '<p>Your Kynthai password was just changed and all signed-in sessions were signed out.</p>' +
        '<p>If this was you, sign in with your new password. If it was not you, ' +
        'reset your password immediately and contact support@kynthai.app.</p>',
    });
    notified = sent.ok === true && sent.mock !== true;
  } catch (err) {
    logger.phiSafeError(err, 'password-change.notify');
  }

  return { ok: true, stores, notified };
}
