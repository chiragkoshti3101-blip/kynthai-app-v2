import { NextRequest, NextResponse } from 'next/server';
import { logAudit } from '@/lib/auth';
import { getSupabaseProfile } from '@/lib/supabase/sync';
import { checkCsrf } from '@/lib/csrf';
import { createServerClient } from '@supabase/ssr';
import { clearPortalRoleCookie } from '@/lib/portal-role-cookie';
import { parseSessionToken, MFA_PENDING_COOKIE } from '@/lib/session-signing';
import { revokeLocalSessionJti, revokeAllLocalSessions } from '@/lib/local-session-revocation';
import { rotateCsrfCookie } from '@/lib/csrf';
export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  const csrfErr = await checkCsrf(req);
  if (csrfErr) return csrfErr;

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() { return req.cookies.getAll(); },
        setAll() {},
      },
    }
  );

  const { data: { user: supabaseUser } } = await supabase.auth.getUser();

  let userId = 'unknown';
  if (supabaseUser) {
    const profile = await getSupabaseProfile(supabaseUser);
    if (profile) {
      userId = profile.id;
      await logAudit(profile.id, 'auth.logout');
    }
  }

  // M7: revoke the local session server-side so a copied cookie dies at
  // logout, not just in this browser. Per-jti when available; legacy
  // tokens (no jti) revoke user-wide.
  try {
    const localCookie = req.cookies.get('kynthai-session')?.value;
    if (localCookie) {
      const claims = await parseSessionToken(localCookie);
      if (claims?.jti) {
        await revokeLocalSessionJti(claims.userId, claims.jti, 'logout');
      } else if (claims) {
        await revokeAllLocalSessions(claims.userId, 'logout_all');
      }
    }
  } catch {
    // Logout must still clear cookies if revocation storage is unavailable.
  }

  // Sign out from Supabase
  await supabase.auth.signOut();

  // Build response with cleared cookies
  const res = NextResponse.json({ success: true });

  // Explicitly clear kynthai-session cookie (used by local auth fallback)
  res.headers.append('Set-Cookie', 'kynthai-session=; Path=/; Max-Age=0; HttpOnly; SameSite=Strict');
  clearPortalRoleCookie(res);

  // Parse cookies from raw Cookie header and clear them all (incl. any
  // pending-MFA token).
  const cookieHeader = req.headers.get('cookie') ?? '';
  const cookiePairs = cookieHeader.split(';');
  for (const pair of cookiePairs) {
    const name = pair.trim().split('=')[0];
    if (name?.trim() === 'kynthai-csrf') continue;
    if (name && name.trim()) {
      res.headers.append('Set-Cookie', `${name}=; Path=/; Max-Age=0; HttpOnly; SameSite=Strict`);
    }
  }
  res.headers.append(
    'Set-Cookie',
    `${MFA_PENDING_COOKIE}=; Path=/; Max-Age=0; HttpOnly; SameSite=Strict`,
  );
  // M7: rotate CSRF at the auth boundary instead of keeping the
  // pre-auth token. The client refetches /api/auth/csrf before sign-in,
  // which returns this rotated value from the cookie.
  await rotateCsrfCookie(res, req);

  return res;
}
