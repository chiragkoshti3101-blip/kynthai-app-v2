import { createServerClient } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';
import {
  signSessionToken,
  signMfaPendingToken,
  MFA_PENDING_COOKIE,
  MFA_PENDING_TTL_MS,
} from '@/lib/session-signing';
import { isDemoLoginBlocked, isDemoSessionUser, isProductionEnvironment } from '@/lib/demo-policy';
import { safeNextPath } from '@/lib/oauth-redirect';
import { isUserBlocked } from '@/lib/fraud-guard';
import { isSecureRequest } from '@/lib/csrf';
import { db } from '@/lib/db';
import { logAudit } from '@/lib/auth';
import { isSignInDisabled } from '@/lib/signin-pause';
import { signInPausedResponse } from '@/lib/signin-pause-response';

/**
 * Auth callback route — handles OAuth (Google, GitHub, etc.) and magic link
 * flows. Supabase redirects here after the user authenticates.
 *
 * M6/H1: `next` is allowlisted to same-origin portal paths, the forwarded
 * host is never trusted for the redirect target, and blocked/demo/MFA
 * checks run before any session cookie is issued — OAuth/magic-link must
 * not be a side door around password-login controls. On any check failure
 * the Supabase exchange cookies are withheld (they are only applied to the
 * success response via the cookie jar below).
 */
export async function GET(request: NextRequest) {
  // Sign-in pause (on by default; see lib/signin-pause): refuse before
  // exchanging the code. Existing sessions remain valid.
  if (isSignInDisabled()) return signInPausedResponse();
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get('code');
  const next = safeNextPath(searchParams.get('next'));
  const error = searchParams.get('error');

  if (error) {
    return NextResponse.redirect(`${origin}/login?error=auth_callback_error`);
  }
  if (!code) {
    return NextResponse.redirect(`${origin}/login?error=auth_callback_error`);
  }

  const responseCookies: { name: string; value: string; options?: Record<string, unknown> }[] = [];
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value, options }) => {
            responseCookies.push({ name, value, options });
          });
        },
      },
    },
  );

  const { error: exchangeError } = await supabase.auth.exchangeCodeForSession(code);
  if (exchangeError) {
    return NextResponse.redirect(`${origin}/login?error=auth_callback_error`);
  }

  const { data: { user } } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.redirect(`${origin}/login?error=auth_callback_error`);
  }

  // SECURITY (C3): demo identities never get a production session.
  if (isDemoLoginBlocked(user.email)) {
    return NextResponse.redirect(`${origin}/login?error=demo_disabled`);
  }

  let profile;
  try {
    const { syncSupabaseUser } = await import('@/lib/supabase/sync');
    profile = await syncSupabaseUser(user);
  } catch {
    // Fail closed: without a profile the blocked/demo/MFA checks cannot run.
    return NextResponse.redirect(`${origin}/login?error=sync_failed`);
  }
  if (!profile) {
    return NextResponse.redirect(`${origin}/login?error=sync_failed`);
  }
  if (isProductionEnvironment() && isDemoSessionUser(profile)) {
    return NextResponse.redirect(`${origin}/login?error=demo_disabled`);
  }

  const profileRow = await db.user.findUnique({
    where: { id: profile.id },
    select: { verificationLevel: true, mfaEnrolledAt: true, emailVerified: true },
  }).catch(() => null);
  if (!profileRow) {
    return NextResponse.redirect(`${origin}/login?error=sync_failed`);
  }
  if (isUserBlocked(profileRow)) {
    await logAudit(profile.id, 'auth.oauth.blocked', 'blocked account refused', 'security');
    return NextResponse.redirect(`${origin}/login?error=account_blocked`);
  }

  // M5: a completed Supabase email-confirmation/magic-link flow proves
  // mailbox ownership; record it so emailVerified is not forever null for
  // OAuth/magic-link accounts.
  if (!profileRow.emailVerified && user.email_confirmed_at) {
    await db.user.update({
      where: { id: profile.id },
      data: { emailVerified: new Date(user.email_confirmed_at) },
    }).catch(() => {});
  }

  const secure = isSecureRequest(request);

  // H1: MFA-enrolled accounts exchange the pending token after a code;
  // no session (Supabase or local) is issued here.
  if (profileRow.mfaEnrolledAt) {
    const pending = await signMfaPendingToken(profile.id);
    if (!pending) {
      return NextResponse.redirect(`${origin}/login?error=auth_config`);
    }
    await logAudit(profile.id, 'auth.oauth.mfa_pending', 'OAuth MFA gate', 'security');
    const pendingRes = NextResponse.redirect(`${origin}/login?mfa=required`);
    pendingRes.cookies.set(MFA_PENDING_COOKIE, pending, {
      httpOnly: true,
      secure,
      sameSite: 'strict',
      maxAge: Math.floor(MFA_PENDING_TTL_MS / 1000),
      path: '/',
    });
    pendingRes.cookies.set('kynthai-session', '', {
      httpOnly: true, secure, sameSite: 'strict', maxAge: 0, path: '/',
    });
    return pendingRes;
  }

  const res = NextResponse.redirect(`${origin}${next}`);
  for (const { name, value, options } of responseCookies) {
    res.cookies.set(name, value, options as never);
  }
  const signedValue = await signSessionToken(profile.id);
  if (signedValue) {
    res.cookies.set('kynthai-session', signedValue, {
      httpOnly: true,
      secure,
      sameSite: 'strict',
      maxAge: 60 * 60 * 24 * 7,
      path: '/',
    });
  }
  return res;
}
