/**
 * GET /api/auth/oauth/callback
 *
 * OAuth callback endpoint — handles the redirect from Google/Apple after
 * the user authorizes. Exchanges the auth code for a Supabase session,
 * syncs the user profile, and redirects to the appropriate portal.
 *
 * Query params:
 *   - code: authorization code from provider
 *   - next: optional redirect path after auth (e.g., /patient, /doctor)
 */
import { NextRequest, NextResponse } from 'next/server';
import { createServerClient } from '@supabase/ssr';
import { logAudit } from '@/lib/auth';
import { logger } from '@/lib/logger';
import { signSessionToken } from '@/lib/session-signing';
import { setPortalRoleCookie } from '@/lib/portal-role-cookie';
import { isDemoLoginBlocked, isDemoSessionUser, isProductionEnvironment } from '@/lib/demo-policy';
import { safeNextPath } from '@/lib/oauth-redirect';
import { isUserBlocked } from '@/lib/fraud-guard';
import { db } from '@/lib/db';
import { signMfaPendingToken, MFA_PENDING_COOKIE, MFA_PENDING_TTL_MS } from '@/lib/session-signing';
import { isSecureRequest } from '@/lib/csrf';
import { isSignInDisabled } from '@/lib/signin-pause';
import { signInPausedResponse } from '@/lib/signin-pause-response';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  try {
    // Sign-in pause (on by default; see lib/signin-pause): refuse before
    // any session/account work. Existing sessions remain valid.
    if (isSignInDisabled()) return signInPausedResponse();
    const { searchParams, origin } = req.nextUrl;
    const code = searchParams.get('code');
    const next = safeNextPath(searchParams.get('next'));

    if (!code) {
      return NextResponse.redirect(`${origin}/auth?error=no_code`);
    }

    // Cookie store for the exchange response
    let responseCookies: { name: string; value: string; options?: Record<string, unknown> }[] = [];

    const supabase = createServerClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
      {
        cookies: {
          getAll() { return req.cookies.getAll(); },
          setAll(cookiesToSet) {
            cookiesToSet.forEach(({ name, value, options }) => {
              responseCookies.push({ name, value, options });
            });
          },
        },
      }
    );

    // Exchange the auth code for a session
    const { data, error } = await supabase.auth.exchangeCodeForSession(code);
    if (error || !data.user) {
      logger.phiSafeError(error, 'auth.oauth.callback.exchange');
      return NextResponse.redirect(`${origin}/auth?error=exchange_failed`);
    }

    const user = data.user;

    // SECURITY (C3): OAuth must not become a side door for demo identities
    // in production. Refuse before profile sync and before any session
    // cookie from the exchange is applied to the response.
    if (isDemoLoginBlocked(user.email)) {
      await logAudit(user.id, 'auth.oauth.demo-blocked', 'demo identity refused in production', 'security');
      return NextResponse.redirect(`${origin}/auth?error=demo_disabled`);
    }

    // Sync the user profile to Prisma
    try {
      const { syncSupabaseUser } = await import('@/lib/supabase/sync');
      const profile = await syncSupabaseUser(user);

      // Backstop: a demo-flagged profile never gets a production session,
      // even if its email is not a known demo identity.
      if (isProductionEnvironment() && profile && isDemoSessionUser(profile)) {
        await logAudit(user.id, 'auth.oauth.demo-blocked', 'demo profile refused in production', 'security');
        return NextResponse.redirect(`${origin}/auth?error=demo_disabled`);
      }

      // M6: OAuth must not skip the blocked-account check password login has.
      const profileRow = profile
        ? await db.user.findUnique({
            where: { id: profile.id },
            select: { verificationLevel: true, mfaEnrolledAt: true },
          })
        : null;
      if (profileRow && isUserBlocked(profileRow)) {
        await logAudit(user.id, 'auth.oauth.blocked', 'blocked account refused', 'security');
        return NextResponse.redirect(`${origin}/auth?error=account_blocked`);
      }

      // H1/M6: MFA-enrolled accounts get a pending-MFA token, not a
      // session. Supabase exchange cookies are withheld.
      if (profile && profileRow?.mfaEnrolledAt) {
        const pending = await signMfaPendingToken(profile.id);
        if (!pending) {
          return NextResponse.redirect(`${origin}/auth?error=auth_config`);
        }
        await logAudit(user.id, 'auth.oauth.mfa_pending', 'OAuth MFA gate', 'security');
        const pendingRes = NextResponse.redirect(`${origin}/login?mfa=required`);
        pendingRes.cookies.set(MFA_PENDING_COOKIE, pending, {
          httpOnly: true,
          secure: isSecureRequest(req),
          sameSite: 'strict',
          maxAge: Math.floor(MFA_PENDING_TTL_MS / 1000),
          path: '/',
        });
        pendingRes.cookies.set('kynthai-session', '', {
          httpOnly: true, secure: isSecureRequest(req), sameSite: 'strict', maxAge: 0, path: '/',
        });
        return pendingRes;
      }

      // Determine the correct portal redirect based on role
      const role = profile?.role || 'patient';
      const portalMap: Record<string, string> = {
        patient: '/patient',
        doctor: '/doctor',
        lab: '/lab',
        caretaker: '/caretaker',
        admin: '/admin',
      };
      const portalPath = portalMap[role] || '/patient';

      await logAudit(user.id, 'auth.oauth.login', `OAuth via provider=${user.app_metadata?.provider || 'unknown'}`);

      // Build the redirect response with Supabase session cookies
      const res = NextResponse.redirect(`${origin}${next ?? portalPath}`);

      // Apply cookies from the session exchange
      for (const { name, value, options } of responseCookies) {
        res.cookies.set(name, value, options as any);
      }

      // Also set the HMAC-signed kynthai-session cookie (same rationale as
      // /auth/callback): the edge middleware only trusts verified cookies.
      const signedValue = await signSessionToken(profile?.id ?? user.id);
      if (signedValue) {
        const secure = isSecureRequest(req);
        res.cookies.set('kynthai-session', signedValue, {
          httpOnly: true,
          secure,
          sameSite: 'strict',
          maxAge: 60 * 60 * 24 * 7,
          path: '/',
        });
        if (profile?.role) {
          setPortalRoleCookie(res, profile.role, secure);
        }
      }

      return res;
    } catch (syncError) {
      // Fail closed: without a synced profile we cannot run the blocked /
      // demo / MFA checks, so no session cookies are issued (M6).
      logger.phiSafeError(syncError, 'auth.oauth.callback.sync');
      await logAudit(user.id, 'auth.oauth.sync_failed', 'profile sync failed; session withheld', 'security');
      return NextResponse.redirect(`${origin}/auth?error=sync_failed`);
    }
  } catch (error) {
    logger.phiSafeError(error, 'auth.oauth.callback');
    return NextResponse.redirect(`${req.nextUrl.origin}/auth?error=internal`);
  }
}
