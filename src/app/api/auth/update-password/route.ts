import { NextRequest } from 'next/server';
import { createServerClient } from '@supabase/ssr';
import { rateLimit, validatePasswordStrength } from '@/lib/security';
import { jsonError, jsonOk, requireAuth } from '@/lib/api-helpers';
import { checkCsrf, isSecureRequest } from '@/lib/csrf';
import { db } from '@/lib/db';
import { z } from 'zod';
import { logger } from '@/lib/logger';
import { applyPasswordChange } from '@/lib/password-change';
import { verifyAccountPassword } from '@/lib/mfa';
import { verifyStepUp } from '@/lib/step-up';

export const runtime = 'nodejs';

const UpdatePasswordSchema = z.object({
  currentPassword: z.string().min(1),
  newPassword: z.string().min(8),
  mfaCode: z.string().optional(),
});

/**
 * POST /api/auth/update-password (H2)
 *
 * Authenticated password change. Verifies the current password against
 * whichever store holds it (local bcrypt and/or Supabase), requires an
 * MFA code step-up for MFA-enrolled accounts, then changes BOTH stores,
 * revokes all sessions (the caller signs in again), and notifies by email.
 * Previously Supabase-only: local-only accounts could not change their
 * password at all, and no sessions were revoked.
 */
export async function POST(req: NextRequest) {
  try {
    const limited = await rateLimit(req, 5, 60000, { globalKey: true });
    if (limited) return limited;

    const csrfErr = await checkCsrf(req);
    if (csrfErr) return csrfErr;

    const { response, user } = await requireAuth(req);
    if (response || !user) return response ?? jsonError('Authentication required', 401);

    const body = await req.json().catch(() => null);
    const parsed = UpdatePasswordSchema.safeParse(body);
    if (!parsed.success) {
      return jsonError('Current password and new password are required', 400, 'VALIDATION_ERROR');
    }
    const strength = validatePasswordStrength(parsed.data.newPassword);
    if (!strength.valid) {
      return jsonError(strength.errors.join('; '), 400, 'WEAK_PASSWORD');
    }
    if (parsed.data.newPassword === parsed.data.currentPassword) {
      return jsonError('New password must be different from the current password', 400, 'PASSWORD_UNCHANGED');
    }

    // Verify current password: local hash first, then Supabase (accounts
    // created via OAuth/Supabase may have no local hash).
    let currentOk = await verifyAccountPassword(user.id, parsed.data.currentPassword);
    let supabaseAccessJwt: string | null = null;
    const supabase = createServerClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
      { cookies: { getAll() { return req.cookies.getAll(); }, setAll() {} } },
    );
    const { data: sessionData } = await supabase.auth.getSession().catch(() => ({ data: { session: null } }));
    supabaseAccessJwt = sessionData.session?.access_token ?? null;
    if (!currentOk) {
      const { error: signInError } = await supabase.auth.signInWithPassword({
        email: user.email,
        password: parsed.data.currentPassword,
      });
      currentOk = !signInError;
    }
    if (!currentOk) {
      return jsonError('Current password is incorrect', 401, 'INVALID_PASSWORD');
    }

    // MFA-enrolled accounts step up with the second factor as well.
    const profile = await db.user.findUnique({
      where: { id: user.id },
      select: { mfaEnrolledAt: true },
    });
    if (profile?.mfaEnrolledAt) {
      const stepUp = await verifyStepUp(user.id, { mfaCode: parsed.data.mfaCode }, 'password_update');
      if (stepUp.ok === false) return jsonError(stepUp.message, 403, stepUp.code);
    }

    const result = await applyPasswordChange({
      userId: user.id,
      email: user.email,
      newPassword: parsed.data.newPassword,
      source: 'update',
      supabaseAccessJwt,
      writeLocalHash: async (hash) => {
        await db.user.update({ where: { id: user.id }, data: { password: hash } });
        return true;
      },
    });
    if (!result.ok) {
      return jsonError(result.error ?? 'Password update failed', 400, result.code);
    }

    const res = jsonOk({
      message: 'Password updated. All sessions were signed out — sign in with your new password.',
      sessionsRevoked: true,
    });
    const secure = isSecureRequest(req);
    res.cookies.set('kynthai-session', '', {
      httpOnly: true, secure, sameSite: 'strict', maxAge: 0, path: '/',
    });
    for (const cookie of req.cookies.getAll()) {
      if (cookie.name.startsWith('sb-')) {
        res.cookies.set(cookie.name, '', {
          httpOnly: true, secure, sameSite: 'strict', maxAge: 0, path: '/',
        });
      }
    }
    return res;
  } catch (error) {
    logger.phiSafeError(error, 'auth.update-password');
    return jsonError('Internal server error', 500, 'INTERNAL_ERROR');
  }
}
