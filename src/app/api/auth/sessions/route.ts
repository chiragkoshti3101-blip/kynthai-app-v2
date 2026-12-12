import { NextRequest } from 'next/server';
import { createServerClient } from '@supabase/ssr';
import { rateLimit } from '@/lib/security';
import { requireAuthWithCsrf, requireAuth, readJson, jsonError, jsonOk } from '@/lib/api-helpers';
import { isMfaEnrolled } from '@/lib/mfa';
import { logAudit } from '@/lib/auth';
import { logger } from '@/lib/logger';
import { revokeSessions } from '@/lib/session-revocation';

export const dynamic = 'force-dynamic';

/**
 * GET /api/auth/sessions
 * List all active sessions for the authenticated user.
 * Currently returns a list of MFA factors since Supabase doesn't expose session listing.
 */
export async function GET(req: NextRequest) {
  try {
    const limited = await rateLimit(req, 10, 60000);
    if (limited) return limited;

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

    // Use the app's own session; Supabase auth cookies are not set by our login.
    const { response, user } = await requireAuth(req)
    if (response || !user) return response ?? jsonError('Authentication required', 401, 'UNAUTHORIZED')

    const sessions: Array<{
      id: string;
      label: string;
      createdAt: string;
      lastSignIn: string | undefined;
      isCurrent: boolean;
      userAgent: string;
      ip: string;
    }> = [];

    // Current session from cookies
    const cookies = req.cookies.getAll();
    const supabaseCookie = cookies.find(c => c.name.includes('sb-') && c.name.includes('auth-token'));
    
    sessions.push({
      id: 'current',
      label: 'Current session',
      createdAt: user.createdAt.toISOString(),
      lastSignIn: user.updatedAt.toISOString(),
      isCurrent: true,
      userAgent: req.headers.get('user-agent')?.slice(0, 200) || 'Unknown',
      ip: req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'Unknown',
    });

    await logAudit(user.id, 'auth.sessions.list', 'Active sessions listed');

    return jsonOk({
      sessions,
      // App-native TOTP status; no Supabase factor listing exists any more.
      mfa: {
        totp: await isMfaEnrolled(user.id),
        factorCount: (await isMfaEnrolled(user.id)) ? 1 : 0,
      },
    });
  } catch (error) {
    logger.phiSafeError(error, 'auth.sessions');
    return jsonError('Internal server error', 500);
  }
}

/**
 * POST /api/auth/sessions/revoke
 * Revoke all sessions except the current one.
 * Body: { all?: boolean } — if true, revokes current session too.
 */
export async function POST(req: NextRequest) {
  try {
    const limited = await rateLimit(req, 10, 60000);
    if (limited) return limited;
    const { response, user } = await requireAuthWithCsrf(req);
    if (response || !user) return response!;
    const body = await readJson<{ all?: boolean }>(req);
    if (!body || typeof body !== 'object' || Array.isArray(body) ||
        (body.all !== undefined && typeof body.all !== 'boolean')) {
      return jsonError('Invalid request body', 400);
    }
    return await revokeSessions(req, user.id, body.all === true, 'user_initiated');
  } catch (error) {
    logger.phiSafeError(error, 'auth.sessions.revoke');
    return jsonError('Internal server error', 500);
  }
}
