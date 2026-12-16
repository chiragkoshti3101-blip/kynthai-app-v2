/**
 * Step-up authentication for sensitive account operations (M9 export/delete,
 * H1 MFA re-enrol/disable). A bare session cookie is never enough: the
 * caller must present the account password or, for MFA-enrolled accounts,
 * a current TOTP/recovery code.
 *
 * OAuth-only accounts have no local password; for them an MFA code is the
 * step-up when enrolled, otherwise the authenticated session plus the
 * explicit confirmation in the request body is the strongest available
 * proof (documented residual risk — enrolling MFA closes it).
 */
import { db } from '@/lib/db';
import { verifyAccountPassword, verifyMfaCode } from '@/lib/mfa';
import { logAudit } from '@/lib/auth';

export interface StepUpInput {
  password?: string;
  mfaCode?: string;
}

export type StepUpResult =
  | { ok: true; method: 'password' | 'mfa' | 'session-only-oauth' }
  | { ok: false; code: 'STEP_UP_REQUIRED' | 'STEP_UP_FAILED'; message: string };

export async function verifyStepUp(
  userId: string,
  input: StepUpInput | null | undefined,
  purpose: string,
): Promise<StepUpResult> {
  const user = await db.user.findUnique({
    where: { id: userId },
    select: { password: true, mfaEnrolledAt: true },
  });
  if (!user) {
    return { ok: false, code: 'STEP_UP_FAILED', message: 'Account not found.' };
  }
  const mfaEnrolled = !!user.mfaEnrolledAt;
  const hasPassword = !!user.password;

  if (input?.mfaCode && mfaEnrolled) {
    try {
      await verifyMfaCode(userId, input.mfaCode);
      await logAudit(userId, 'auth.step_up', `purpose=${purpose} method=mfa`);
      return { ok: true, method: 'mfa' };
    } catch {
      // Fall through to the password check below so a correct password
      // gets the precise "authenticator code required" response instead
      // of a misleading code failure (UI sends one secret field as both).
      if (!input?.password) {
        await logAudit(userId, 'auth.step_up.failed', `purpose=${purpose} method=mfa`);
        return {
          ok: false,
          code: 'STEP_UP_FAILED',
          message: 'Incorrect authenticator code. Wait for the next code and try again.',
        };
      }
    }
  }

  if (input?.password && hasPassword) {
    if (await verifyAccountPassword(userId, input.password)) {
      // MFA-enrolled accounts must step up with the second factor, not the
      // password alone — the password is what a phished session already had.
      if (mfaEnrolled) {
        return {
          ok: false,
          code: 'STEP_UP_REQUIRED',
          message: 'Enter your authenticator code to continue.',
        };
      }
      await logAudit(userId, 'auth.step_up', `purpose=${purpose} method=password`);
      return { ok: true, method: 'password' };
    }
    await logAudit(userId, 'auth.step_up.failed', `purpose=${purpose} method=password`);
    return { ok: false, code: 'STEP_UP_FAILED', message: 'Incorrect password.' };
  }

  if (!hasPassword && !mfaEnrolled) {
    await logAudit(userId, 'auth.step_up', `purpose=${purpose} method=session-only-oauth`);
    return { ok: true, method: 'session-only-oauth' };
  }

  return {
    ok: false,
    code: 'STEP_UP_REQUIRED',
    message: mfaEnrolled
      ? 'Enter your authenticator code to continue.'
      : 'Enter your password to continue.',
  };
}
