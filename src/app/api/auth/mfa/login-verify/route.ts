import { NextRequest } from 'next/server';
import { db } from '@/lib/db';
import { logAudit } from '@/lib/auth';
import { jsonError, jsonOk, readJson, isUserMinor as isUserMinorFlag } from '@/lib/api-helpers';
import { rateLimit, rateLimitProduction, getIp } from '@/lib/security';
import { checkCsrf, isSecureRequest, generateCsrfToken } from '@/lib/csrf';
import {
  signSessionToken,
  verifyMfaPendingToken,
  MFA_PENDING_COOKIE,
} from '@/lib/session-signing';
import { setPortalRoleCookie } from '@/lib/portal-role-cookie';
import { verifyMfaFactor } from '@/lib/mfa';
import { isUserBlocked } from '@/lib/fraud-guard';
import { isDemoSessionUser, isProductionEnvironment } from '@/lib/demo-policy';
import { checkAccountLockout, recordFailedAttempt, resetLockout } from '@/lib/login-lockout';
import { logger } from '@/lib/logger';
import { isSignInDisabled } from '@/lib/signin-pause';
import { signInPausedResponse } from '@/lib/signin-pause-response';

export const dynamic = 'force-dynamic';

/**
 * POST /api/auth/mfa/login-verify (H1)
 * Body: { code: string }
 *
 * Second step of login for MFA-enrolled accounts. The pending-MFA cookie
 * (issued after the password/OAuth factor, 10-minute life) is the only
 * credential accepted here; a valid TOTP/recovery code exchanges it for a
 * full session carrying the mfaVerified claim. Failed codes count toward
 * the account lockout, and TOTP replay is rejected in lib/mfa.
 */
export async function POST(req: NextRequest) {
  try {
    // Sign-in pause (on by default; see lib/signin-pause): refuse before
    // any session/account work. Existing sessions remain valid.
    if (isSignInDisabled()) return signInPausedResponse();
    const limited = rateLimit(req, 10, 60000, { globalKey: true });
    if (limited) return limited;
    const distributed = await rateLimitProduction(req, 10, 60000);
    if (distributed) return distributed;

    const csrfErr = await checkCsrf(req);
    if (csrfErr) return csrfErr;

    const pending = req.cookies.get(MFA_PENDING_COOKIE)?.value;
    const userId = pending ? await verifyMfaPendingToken(pending) : null;
    if (!userId) {
      return jsonError(
        'Your sign-in session expired. Enter your password again.',
        401,
        'MFA_PENDING_EXPIRED',
      );
    }

    const user = await db.user.findUnique({ where: { id: userId } });
    if (!user || !user.mfaEnrolledAt) {
      return jsonError('Two-factor authentication is not active for this account.', 400, 'MFA_NOT_ENROLLED');
    }
    if (isUserBlocked(user)) {
      return jsonError('This account has been blocked for security reasons. Contact support@kynthai.app.', 423, 'ACCOUNT_BLOCKED');
    }
    if (isProductionEnvironment() && isDemoSessionUser(user)) {
      return jsonError('Demo accounts are not available on this deployment.', 403, 'DEMO_DISABLED');
    }

    const ip = getIp(req);
    const lockoutErr = await checkAccountLockout(user.email, ip);
    if (lockoutErr) return lockoutErr;

    const raw = await readJson<{ code?: string }>(req);
    if (!raw?.code?.trim()) {
      return jsonError('Enter the code from your authenticator app.', 400, 'MFA_CODE_REQUIRED');
    }

    try {
      await verifyMfaFactor(req, user.id, raw.code);
    } catch (err) {
      await recordFailedAttempt(user.email, ip);
      const message = err instanceof Error ? err.message : '';
      if (message === 'MFA_CODE_REPLAYED') {
        return jsonError(
          'That code was already used. Wait for the next code from your authenticator app.',
          401,
          'MFA_CODE_REPLAYED',
        );
      }
      return jsonError('Incorrect code. Try the next code from your authenticator app.', 401, 'MFA_INVALID_CODE');
    }

    await resetLockout(user.email, ip);
    await logAudit(user.id, 'auth.login.mfa_verified', `role=${user.role}`, 'security');

    const signedValue = await signSessionToken(user.id, { mfaVerified: true });
    if (!signedValue) {
      return jsonError('Session signing is not configured on this deployment. Please contact support.', 503, 'AUTH_CONFIG_MISSING');
    }

    const csrfToken = await generateCsrfToken();
    const res = jsonOk({
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
      phone: user.phone,
      subscriptionTier: user.subscriptionTier,
      isDemo: user.isDemo,
      isUserMinor: isUserMinorFlag({ dateOfBirth: user.dateOfBirth ?? null } as never),
      consentAccepted: !!user.consentAccepted,
      dataProcessingConsent: !!user.dataProcessingConsent,
      aiTrainingConsent: !!user.aiTrainingConsent,
      mfaVerified: true,
      csrfToken,
    });
    res.cookies.set('kynthai-session', signedValue, {
      httpOnly: true,
      secure: isSecureRequest(req),
      sameSite: 'strict',
      maxAge: 60 * 60 * 24 * 7,
      path: '/',
    });
    // Pending token is single-purpose and now spent.
    res.cookies.set(MFA_PENDING_COOKIE, '', {
      httpOnly: true,
      secure: isSecureRequest(req),
      sameSite: 'strict',
      maxAge: 0,
      path: '/',
    });
    res.cookies.set('kynthai-csrf', csrfToken, {
      httpOnly: true,
      secure: isSecureRequest(req),
      sameSite: 'strict',
      maxAge: 60 * 60 * 24 * 7,
      path: '/',
    });
    setPortalRoleCookie(res, user.role, isSecureRequest(req));
    return res;
  } catch (error) {
    logger.phiSafeError(error, 'auth.mfa.login-verify');
    return jsonError('Internal server error', 500, 'INTERNAL_ERROR');
  }
}
