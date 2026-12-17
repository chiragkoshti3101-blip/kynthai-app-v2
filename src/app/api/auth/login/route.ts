import { NextRequest, NextResponse } from 'next/server';
import { createServerClient } from '@supabase/ssr';
import { withTimeout } from '@/lib/with-timeout';
import { logAudit } from '@/lib/auth';
import { rateLimitProduction,  isValidEmail, rateLimit, getIp } from '@/lib/security';
import { checkCsrf, isSecureRequest, generateCsrfToken } from '@/lib/csrf';
import { signSessionToken, signMfaPendingToken, MFA_PENDING_COOKIE, MFA_PENDING_TTL_MS } from '@/lib/session-signing';
import { setPortalRoleCookie } from '@/lib/portal-role-cookie';
import { verifyTurnstileToken, isCaptchaConfigured } from '@/lib/captcha';
import { assessLoginRisk, logSuspiciousLogin, computeDeviceFingerprint } from '@/lib/login-anomaly';
import {
  jsonError,
  jsonOk,
  readJson,
  isUserMinor as isUserMinorFlag,
} from '@/lib/api-helpers';
import { loginSchema } from '@/lib/schemas';
import { isValidIanaTimezone } from '@/lib/reminder-clock';
import { isIpBlocked, logSecurityEvent } from '@/lib/security-audit';
import { checkAccountLockout, recordFailedAttempt, resetLockout } from '@/lib/login-lockout';
import { isUserBlocked } from '@/lib/fraud-guard';
import { getSupabaseProfile } from '@/lib/supabase/sync';
import { db } from '@/lib/db';
import { logger } from '@/lib/logger';
import { isDemoLoginAccount } from '@/lib/demo-accounts';
import { isSignInDisabled } from '@/lib/signin-pause';
import { signInPausedResponse } from '@/lib/signin-pause-response';
import { getDemoAccountPassword } from '@/lib/demo-password';
import {
  isDemoIdentityEmail,
  isDemoLoginBlocked,
  isDemoSessionUser,
  isProductionEnvironment,
} from '@/lib/demo-policy';
export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  try {
    // Sign-in pause (on by default; see lib/signin-pause): refuse before
    // any session/account work. Existing sessions remain valid.
    if (isSignInDisabled()) return signInPausedResponse();
    const limited = rateLimit(req, 10, 60000, { globalKey: true });
    if (limited) return limited;
    const distributed = await rateLimitProduction(req, 10, 60000);
    if (distributed) return distributed;
    if (limited) return limited;

    const csrfErr = await checkCsrf(req);
    if (csrfErr) return csrfErr;

    const ip = getIp(req);
    const ipBlocked = await isIpBlocked(ip);
    if (ipBlocked) {
      return jsonError('Too many failed login attempts from this network. Try again later.', 423);
    }

    const rawBody = await readJson(req);
    if (!rawBody) return jsonError('Validation failed', 422, 'VALIDATION_ERROR');
    const loginResult = loginSchema.safeParse(rawBody);
    if (!loginResult.success) {
      const fields: Record<string, string> = {};
      for (const issue of loginResult.error.issues) {
        fields[String(issue.path.join('.') || 'body')] = issue.message;
      }
      return jsonError('Validation failed', 422, 'VALIDATION_ERROR', { fields });
    }
    const { email, password, captchaToken, timezone } = loginResult.data;
    if (!isValidEmail(email)) return jsonError('Valid email is required', 400);

    // SECURITY (C3): demo identities can never sign in to production — no
    // exceptions, regardless of password or CAPTCHA. Checked before CAPTCHA
    // so there is no demo CAPTCHA bypass on a production deployment.
    if (isDemoLoginBlocked(email)) {
      return jsonError('Demo accounts are not available on this deployment.', 403, 'DEMO_DISABLED');
    }

    // Outside production only, skip CAPTCHA for demo identities so QA can
    // sign in without Turnstile friction. In production the check above has
    // already refused demo identities and nobody skips CAPTCHA.
    const isDemoEmail = !isProductionEnvironment() && isDemoIdentityEmail(email);

    // ── CAPTCHA verification ──────────────────────────────────────────
    if (isCaptchaConfigured() && !isDemoEmail) {
      if (!captchaToken) {
        return jsonError('CAPTCHA verification is required. Please complete the security check.', 400, 'CAPTCHA_REQUIRED');
      }
      const captchaResult = await verifyTurnstileToken(captchaToken, ip);
      if (!captchaResult.valid) {
        return jsonError(captchaResult.error || 'CAPTCHA verification failed', 400, 'CAPTCHA_FAILED');
      }
    }

    // ── Account-based brute-force lockout check ──────────────────────────
    const lockoutErr = await checkAccountLockout(email, ip);
    if (lockoutErr) return lockoutErr;

    // Retire the shared demo password on production hosts for EVERY account,
    // with no demo-identity exemption (demo identities are already refused
    // above). The password value is only known server-side via
    // DEMO_ACCOUNT_PASSWORD; when it is not configured there is nothing to
    // compare against, and purging/rotating any legacy demo rows (see
    // docs/security/demo-account-purge-runbook.md) is the control.
    const demoPassword = getDemoAccountPassword();
    if (
      isProductionEnvironment() &&
      demoPassword !== null &&
      password === demoPassword
    ) {
      return jsonError('Demo credentials are disabled. Reset your password to sign in.', 403, 'DEMO_DISABLED');
    }

    // Non-production demo sign-in self-heals its own seeded row (allowlisted
    // addresses only), so the demo works on a host where the demo data was
    // never seeded. Provisioning itself also refuses in production and when
    // DEMO_ACCOUNT_PASSWORD is unset.
    if (!isProductionEnvironment() && isDemoLoginAccount(email)) {
      try {
        const { ensureDemoAccount } = await import('@/lib/demo-account-provisioning');
        await ensureDemoAccount(email);
      } catch (demoSeedError) {
        logger.phiSafeError(demoSeedError, 'auth.login.demo-provision');
      }
    }

    // ── Supabase Auth: sign in ──────────────────────────────────────────
    let supabaseResponseCookies: { name: string; value: string; options?: Record<string, unknown> }[] = [];
    let user: any = null;

    try {
      const supabase = createServerClient(
        process.env.NEXT_PUBLIC_SUPABASE_URL!,
        process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
        {
          cookies: {
            getAll() {
              const cookies = req.cookies.getAll();
              return cookies;
            },
            setAll(cookiesToSet) {
              cookiesToSet.forEach(({ name, value, options }) => {
                req.cookies.set({ name, value, ...options });
                supabaseResponseCookies.push({ name, value, options });
              });
            },
          },
        }
      );

      // Bound the provider call so a slow/unreachable Supabase can't stall
      // the whole login; the surrounding catch already falls back to the
      // local HMAC/bcrypt credential path.
      const { data: authData, error: authError } = await withTimeout(
        supabase.auth.signInWithPassword({ email, password }),
        8000,
        'supabase.auth.signInWithPassword',
      );

      
      if (authError || !authData.user) {
        // Local auth: check Prisma database with bcrypt
        // Local auth fallback via Supabase REST API
        const localUser = await db.user.findUnique({ where: { email: email.toLowerCase() } });
        if (localUser?.password) {
          const bcrypt = await import('bcryptjs');
          const valid = await bcrypt.compare(password, localUser.password);
          if (valid) {
            user = localUser;
          }
        }
        if (!user) {
          await recordFailedAttempt(email, ip);
          return jsonError('Invalid credentials', 401, 'INVALID_CREDENTIALS');
        }
      } else {
        // Supabase auth succeeded - get Prisma profile
              try {
                user = await getSupabaseProfile(authData.user);
              } catch (profileError) {
                throw profileError;
              }
      
              if (!user) {
                try {
                  const { syncSupabaseUser } = await import('@/lib/supabase/sync');
                  user = await syncSupabaseUser(authData.user);
                } catch (syncError) {
                  throw syncError;
                }
                if (!user) {
                  return jsonError('Failed to create user profile', 500, 'PROFILE_CREATE_FAILED');
                }
              }
      }
    } catch (supabaseError) {
      // Supabase client creation failed (e.g., invalid URL/keys), fall back to local auth
      const localUser2 = await db.user.findUnique({ where: { email: email.toLowerCase() } });
      if (localUser2?.password) {
        const bcrypt = await import('bcryptjs');
        const valid = await bcrypt.compare(password, localUser2.password);
        if (valid) {
          user = localUser2;
        }
      }
      if (!user) {
        await recordFailedAttempt(email, ip);
        return jsonError('Invalid credentials', 401, 'INVALID_CREDENTIALS');
      }
    }

    // ── Fraud prevention: hard-blocked account ────────────────────────
    // A user marked verificationLevel='blocked' by an admin may not sign in.
    if (isUserBlocked(user)) {
      await logAudit(user.id, 'auth.login.blocked', `email=${user.email}`, 'security');
      return jsonError(
        'This account has been blocked for security reasons. Contact support@kynthai.app.',
        423,
        'ACCOUNT_BLOCKED'
      );
    }

    // Family-removal gate: a member removed from a Family Pro plan is signed
    // out server-side. For the first 24h after removal their next login shows
    // the "removed from Family Pro" screen instead of creating a session;
    // after that they can sign in normally with their own (now free) account.
    // The revoked_sessions row (7-day TTL) keeps stale sessions dead.
    // Family removed check skipped (requires DB access)

    // SECURITY (C3) backstop: even if the submitted email was not a demo
    // identity, never issue a production session for a demo-flagged or
    // demo-identity account resolved through Supabase/local auth.
    if (isProductionEnvironment() && isDemoSessionUser(user)) {
      await logAudit(user.id, 'auth.login.demo-blocked', `role=${user.role}`, 'security');
      return jsonError('Demo accounts are not available on this deployment.', 403, 'DEMO_DISABLED');
    }

    // Outside production, demo identities must be tagged demo in the
    // database: that flag is what puts the session in server-enforced
    // read-only mode (requireAuth) and keeps it out of admin writes.
    if (!isProductionEnvironment() && isDemoLoginAccount(user.email) && !user.isDemo) {
      try {
        user = await db.user.update({ where: { id: user.id }, data: { isDemo: true } });
      } catch (demoFlagError) {
        logger.phiSafeError(demoFlagError, 'auth.login.demo-flag');
      }
    }

    // Lockout reset happens only after every factor succeeds (see MFA gate).

    // Compliance: consent is enforced at the DATA layer (requireAuth →
    // checkConsent blocks every health-data endpoint for unconsented users)
    // and at the UI layer (onboarding consent slide / patient ConsentGate).
    // Login must NOT hard-block unconsented users: there is no consent UI
    // reachable without a session, so a hard block here permanently locks the
    // account (chicken-and-egg). Issuing the session lets the app route the
    // user straight to the consent flow; data stays inaccessible until they
    // consent. This mirrors the US-privacy pattern of consent-before-processing
    // instead of consent-before-authentication.
    const isUserMinor = isUserMinorFlag({
      dateOfBirth: user.dateOfBirth ?? null,
    } as any);

    // ── Suspicious login detection ──────────────────────────────────
    const deviceFingerprint = computeDeviceFingerprint(
      req.headers.get('user-agent') || '',
      req.headers.get('accept-language') || undefined,
      req.headers.get('sec-ch-ua') || undefined
    );

    // Risk scoring is advisory. Credential validation and account controls above
    // remain mandatory, but an audit-history or detector failure must not turn
    // valid credentials into a 500 response.
    let riskAssessment: Awaited<ReturnType<typeof assessLoginRisk>> = {
      score: 0,
      level: 'low',
      factors: [],
      shouldChallenge: false,
      shouldBlock: false,
    };
    try {
      riskAssessment = await assessLoginRisk({
        userId: user.id,
        email: user.email,
        ip,
        userAgent: req.headers.get('user-agent') || '',
        deviceFingerprint,
        timestamp: new Date(),
      });
    } catch (riskError) {
      logger.phiSafeError(riskError, 'auth.login.risk-assessment');
    }

    if (riskAssessment.shouldBlock) {
      await logSuspiciousLogin(user.id, {
        userId: user.id,
        email: user.email,
        ip,
        userAgent: req.headers.get('user-agent') || '',
        deviceFingerprint,
        timestamp: new Date(),
      }, riskAssessment);
      return jsonError('This login attempt was blocked for security reasons. Please try again or contact support.', 423, 'LOGIN_BLOCKED');
    }

    if (riskAssessment.shouldChallenge) {
      await logSuspiciousLogin(user.id, {
        userId: user.id,
        email: user.email,
        ip,
        userAgent: req.headers.get('user-agent') || '',
        deviceFingerprint,
        timestamp: new Date(),
      }, riskAssessment);
      // Still allow login but flag in audit log
    }

    await logAudit(user.id, 'auth.login', `role=${user.role}`);

    // Best-effort: persist the device's IANA timezone so the reminder cron
    // fires doses on the user's local wall clock (NOT New York fallback).
    // Login is the one event every user performs (web AND Android APK), so
    // this self-heals scheduling accuracy for every active account without
    // waiting for any other code path. Never blocks or fails the login.
    // Best-effort: persist the device's IANA timezone so the reminder cron
    // fires doses on the user's local wall clock. The client sends it in the
    // login body; without this write every account with a null timezone falls
    // back to FALLBACK_TZ (America/New_York) inside the cron, so a 09:00 dose
    // scheduled by a patient in Asia fires at 09:00 New York time instead.
    // Login is the one event every user performs, so this self-heals
    // scheduling accuracy on the next sign-in. Never blocks or fails login.
    if (timezone && isValidIanaTimezone(timezone) && user.timezone !== timezone) {
      try {
        await db.user.update({ where: { id: user.id }, data: { timezone } });
        user = { ...user, timezone };
        await logAudit(user.id, 'auth.login.timezone', timezone);
      } catch (timezoneError) {
        logger.phiSafeError(timezoneError, 'auth.login.timezone');
      }
    }

    // Store device fingerprint in audit log metadata for future reference
    // Login activity is already recorded by the auth.login audit entry above.

    // ── H1: MFA gate ────────────────────────────────────────────────────
    // Password alone never yields a session for MFA-enrolled accounts.
    // Withhold BOTH the Supabase cookies and the local session cookie;
    // issue only a 10-minute pending-MFA token that
    // POST /api/auth/mfa/login-verify exchanges after a valid code.
    if (user.mfaEnrolledAt) {
      const pending = await signMfaPendingToken(user.id);
      if (!pending) {
        return jsonError(
          'Session signing is not configured on this deployment. Please contact support.',
          503,
          'AUTH_CONFIG_MISSING'
        );
      }
      await logAudit(user.id, 'auth.login.mfa_pending', `role=${user.role}`, 'security');
      const pendingRes = jsonOk({ mfaRequired: true, email: user.email });
      pendingRes.cookies.set(MFA_PENDING_COOKIE, pending, {
        httpOnly: true,
        secure: isSecureRequest(req),
        sameSite: 'strict',
        maxAge: Math.floor(MFA_PENDING_TTL_MS / 1000),
        path: '/',
      });
      // A stale full session must not survive into the pending state.
      pendingRes.cookies.set('kynthai-session', '', {
        httpOnly: true,
        secure: isSecureRequest(req),
        sameSite: 'strict',
        maxAge: 0,
        path: '/',
      });
      return pendingRes;
    }

    await resetLockout(email, ip);

    const responseBody = {
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
      phone: user.phone,
      subscriptionTier: user.subscriptionTier,
      isDemo: user.isDemo,
      isUserMinor,
      // Server truth for post-login routing (skip Welcome tour if already consented)
      consentAccepted: !!user.consentAccepted,
      dataProcessingConsent: !!user.dataProcessingConsent,
      aiTrainingConsent: !!user.aiTrainingConsent,
    };
    // M7: rotate CSRF at the auth boundary; client adopts the new token.
    const csrfToken = await generateCsrfToken();
    const res = jsonOk({ ...responseBody, csrfToken });
    res.cookies.set('kynthai-csrf', csrfToken, {
      httpOnly: true,
      secure: isSecureRequest(req),
      sameSite: 'strict',
      maxAge: 60 * 60 * 24 * 7,
      path: '/',
    });
    // Set session cookie (Supabase cookies if available, otherwise local session)
    for (const cookie of supabaseResponseCookies) {
      res.cookies.set(cookie.name, cookie.value, cookie.options as any);
    }
    // Always set the HMAC-signed kynthai-session cookie on success, regardless
    // of which auth path was used (Supabase or local). The edge middleware
    // trusts ONLY this cookie and signature-verified sb-* JWTs — a login that
    // sets neither would be invisible to the portal guard. Supabase sessions
    // rotate their sb-* tokens hourly, so the fixed 7-day kynthai-session
    // expiry is renewed here on each new login.
    const signedValue = await signSessionToken(user.id);
    if (!signedValue) {
      // Signing failed: no SESSION_SIGNING_SECRET / SUPABASE_SERVICE_ROLE_KEY
      // in a production build. Fail with a meaningful 503 (auth unavailable)
      // instead of a generic 500 so callers — and the CI gate — can tell
      // "config missing" from "bug".
      return jsonError(
        'Session signing is not configured on this deployment. Please contact support.',
        503,
        'AUTH_CONFIG_MISSING'
      );
    }
    res.cookies.set('kynthai-session', signedValue, {
      httpOnly: true,
      secure: isSecureRequest(req),
      sameSite: 'strict',
      maxAge: 60 * 60 * 24 * 7,
      path: '/',
    });
    setPortalRoleCookie(res, user.role, isSecureRequest(req));
    return res;
  } catch (error) {
    logger.phiSafeError(error, 'login.POST');
    return jsonError('Internal server error', 500, 'INTERNAL_ERROR');
  }
}
