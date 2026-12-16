/**
 * Supabase Auth admin operations (service-role), server-only.
 *
 * Batch A (H2/M9): password reset/update and account erasure must act on
 * BOTH credential stores. The app profile id equals the Supabase Auth user
 * id for Supabase-backed accounts; purely local accounts (registered via
 * /api/auth/register, which never creates a Supabase user) have no Supabase
 * identity, so admin calls for them return 'not-found' rather than failing
 * the whole operation. Callers decide whether 'not-found' is acceptable
 * (it is, when the local credential was the only one) versus a real error
 * (network/config), which must fail closed.
 */
import { createClient } from '@supabase/supabase-js';
import { logger } from './logger';

export type SupabaseAdminResult =
  | { status: 'ok' }
  | { status: 'not-found' }
  | { status: 'not-configured' }
  | { status: 'error'; message: string };

function adminClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SECRET_KEY;
  if (!url || !key) return null;
  return createClient(url, key, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}

export function isSupabaseAdminConfigured(): boolean {
  return adminClient() !== null;
}

function classify(error: { message?: string; status?: number } | null): SupabaseAdminResult {
  if (!error) return { status: 'ok' };
  const message = error.message ?? 'unknown error';
  if (error.status === 404 || /not found|user not found/i.test(message)) {
    return { status: 'not-found' };
  }
  return { status: 'error', message };
}

/** Does a Supabase Auth user exist for this profile id? */
export async function supabaseAuthUserExists(userId: string): Promise<boolean | null> {
  const admin = adminClient();
  if (!admin) return null;
  const { data, error } = await admin.auth.admin.getUserById(userId);
  if (error) {
    const c = classify(error);
    return c.status === 'not-found' ? false : null;
  }
  return !!data.user;
}

/**
 * Set the Supabase Auth password for a user (H2: reset/update must change
 * the credential login actually tries first). 'not-found' means the account
 * is local-only and the local bcrypt hash is the sole credential.
 */
export async function updateSupabasePassword(
  userId: string,
  password: string,
): Promise<SupabaseAdminResult> {
  const admin = adminClient();
  if (!admin) return { status: 'not-configured' };
  try {
    const { error } = await admin.auth.admin.updateUserById(userId, { password });
    const result = classify(error);
    if (result.status === 'error') {
      logger.phiSafeError(new Error(result.message), 'supabase-admin.update-password');
    }
    return result;
  } catch (err) {
    logger.phiSafeError(err, 'supabase-admin.update-password');
    return { status: 'error', message: 'Supabase password update failed' };
  }
}

/**
 * Revoke every Supabase refresh session for a user. GoTrue admin sign-out
 * needs an access JWT, which a password reset does not have; deleting and
 * recreating is not an option. The supported server-side lever without a
 * JWT is updating the password (GoTrue revokes refresh tokens on password
 * change when "revoke sessions on password change" is enabled — a project
 * setting Raj must confirm; see PR notes) — so this helper is used where a
 * JWT is available (update-password, logout-all) and reports honestly
 * otherwise.
 */
export async function signOutSupabaseGlobal(accessJwt: string): Promise<SupabaseAdminResult> {
  const admin = adminClient();
  if (!admin) return { status: 'not-configured' };
  try {
    const { error } = await admin.auth.admin.signOut(accessJwt, 'global');
    return classify(error);
  } catch (err) {
    logger.phiSafeError(err, 'supabase-admin.sign-out');
    return { status: 'error', message: 'Supabase sign-out failed' };
  }
}

/** Delete the Supabase Auth user entirely (M9 complete erasure). */
export async function deleteSupabaseAuthUser(userId: string): Promise<SupabaseAdminResult> {
  const admin = adminClient();
  if (!admin) return { status: 'not-configured' };
  try {
    const { error } = await admin.auth.admin.deleteUser(userId);
    const result = classify(error);
    if (result.status === 'error') {
      logger.phiSafeError(new Error(result.message), 'supabase-admin.delete-user');
    }
    return result;
  } catch (err) {
    logger.phiSafeError(err, 'supabase-admin.delete-user');
    return { status: 'error', message: 'Supabase user deletion failed' };
  }
}
