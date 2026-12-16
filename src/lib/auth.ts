import { randomBytes } from 'node:crypto'
import { hashValue } from './encryption'
// src/lib/auth.ts
// Authentication helpers for API routes

import { cookies } from 'next/headers';
import { createServerClient } from '@supabase/ssr';
import { db } from './db';
import { recordAuditSync } from './audit-logger';
import { auditUserId } from './audit-actor';
import { treatmentLinkAppointmentWhere } from './treatment-relationship';
import { isDemoSessionUser, isProductionEnvironment } from './demo-policy';

export interface AuthUser {
  id: string;
  email: string;
  role: string;
  name?: string;
  isDemo?: boolean;
}

/**
 * Get authenticated user from request cookies
 * Returns null if not authenticated
 */
export async function getAuthUser(): Promise<AuthUser | null> {
  try {
    const cookieStore = await cookies();

    // ── 1. Try Supabase auth first ──────────────────────────────────────
    try {
      const supabase = createServerClient(
        process.env.NEXT_PUBLIC_SUPABASE_URL!,
        process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
        {
          cookies: {
            getAll() {
              return cookieStore.getAll();
            },
            setAll(cookiesToSet) {
              try {
                cookiesToSet.forEach(({ name, value, options }) =>
                  cookieStore.set(name, value, options)
                );
              } catch {
                // Server component context
              }
            },
          },
        }
      );

      const { data: { user }, error } = await supabase.auth.getUser();
      if (!error && user) {
        // Get user profile for role
        const p = await db.user.findUnique({
          where: { id: user.id },
          select: { id: true, email: true, role: true, name: true, isDemo: true, mfaEnrolledAt: true },
        });
        // SECURITY (C3): demo sessions are rejected entirely in production,
        // including on getAuthUser paths that bypass requireAuth.
        if (p && isProductionEnvironment() && isDemoSessionUser(p)) return null;
        // H1: a Supabase-only session never completed the app TOTP factor.
        // MFA-enrolled accounts must present an MFA-verified local session
        // (checked in the fallback below), so do not return here.
        if (p && !p.mfaEnrolledAt) {
          return {
            id: p.id,
            email: p.email,
            role: p.role,
            name: p.name || undefined,
            isDemo: p.isDemo,
          };
        }
      }
    } catch {
      // Supabase unavailable — fall through to local session
    }

    // ── 2. Fallback: local HMAC session cookie ──────────────────────────
    const { parseSessionToken } = await import('./session-signing');
    const { isLocalSessionRevoked } = await import('./local-session-revocation');
    const localSessionCookie = cookieStore.get('kynthai-session');
    if (localSessionCookie?.value) {
      const claims = await parseSessionToken(localSessionCookie.value);
      let active = claims?.userId ?? null;
      if (claims) {
        try {
          if (await isLocalSessionRevoked(claims)) active = null;
        } catch (err) {
          // A database failure must not turn a signed but revoked session into
          // an authenticated session. Deny access until revocation state is
          // available again.
          console.error('[auth] Revocation check failed (failing closed):', err);
          active = null;
        }
      }
      if (active && claims) {
        const user = await db.user.findUnique({
          where: { id: active },
          select: { id: true, email: true, role: true, name: true, isDemo: true, mfaEnrolledAt: true },
        });
        if (user && isProductionEnvironment() && isDemoSessionUser(user)) return null;
        // H1: MFA-enrolled accounts need an MFA-verified session claim.
        if (user?.mfaEnrolledAt && !claims.mfaVerified) return null;
        if (user) {
          return {
            id: user.id,
            email: user.email,
            role: user.role,
            name: user.name || undefined,
            isDemo: user.isDemo,
          };
        }
      }
    }

    return null;
  } catch {
    return null;
  }
}

/**
 * Get authenticated user - throws if not authenticated
 * For use in server components
 */
export async function requireSessionUser(): Promise<AuthUser> {
  const user = await getAuthUser();
  if (!user) {
    throw new Error('UNAUTHORIZED');
  }
  return user;
}

/**
 * Alias for getAuthUser - for backward compatibility
 */
export async function getSessionUser(): Promise<AuthUser | null> {
  return getAuthUser();
}

/**
 * Require authentication - throws if not authenticated
 */
export async function requireAuth(): Promise<AuthUser> {
  const user = await getAuthUser();
  if (!user) {
    throw new Error('UNAUTHORIZED');
  }
  return user;
}

/**
 * Log audit event
 * Supports both old signature (userId, action) and new object format
 */
export async function logAudit(
  userIdOrData: string | Record<string, any>,
  action?: string,
  extra?: string | Record<string, any>,
  category?: string,
  details?: string
): Promise<void> {
  // Support old signature: logAudit(userId, action, category, details)
  // And: logAudit(userId, action, extraObject, category, details)
  if (typeof userIdOrData === 'string' && action) {
    try {
      const actor = auditUserId(userIdOrData);
      let cat = category || (actor === null ? 'system' : undefined);
      let det = details;
      let resourceType: string | undefined;
      
      // If third argument is an object, extract resourceType
      if (extra && typeof extra === 'object' && !Array.isArray(extra)) {
        resourceType = extra.resourceType;
      } else if (extra && typeof extra === 'string') {
        // Old signature: userId, action, category, details
        // Synthetic callers may pass sensitive free text as the third argument.
        if (!category && actor !== null) cat = extra;
      }
      
      try {
        await db.auditLog.create({
          data: {
            userId: actor,
            action,
            category: cat || 'access',
            resourceType,
            details: det || `Performed ${action}`,
            outcome: 'success',
          },
        });
      } catch (error) {
        console.error('Audit log failed:', error);
      }
    } catch (error) {
      console.error('Audit log failed:', error);
    }
    return;
  }

  // New object format
  const data = userIdOrData as {
    userId?: string;
    action: string;
    category: string;
    resourceType?: string;
    resourceId?: string;
    httpMethod?: string;
    httpPath?: string;
    statusCode?: number;
    outcome: 'success' | 'failure' | 'forbidden' | 'error';
    riskScore?: number;
    details?: string;
    metadata?: Record<string, any>;
    ip?: string;
    userAgent?: string;
  };

  try {
    await db.auditLog.create({
      data: {
        userId: data.userId === undefined ? undefined : auditUserId(data.userId),
        action: data.action,
        category: data.category,
        resourceType: data.resourceType,
        resourceId: data.resourceId,
        httpMethod: data.httpMethod,
        httpPath: data.httpPath,
        statusCode: data.statusCode,
        outcome: data.outcome,
        riskScore: data.riskScore || 0,
        details: data.details,
        metadata: data.metadata ? JSON.stringify(data.metadata) : '{}',
        ip: data.ip,
        userAgent: data.userAgent,
      },
    });
  } catch (error) {
    console.error('Audit log failed:', error);
  }
}

/**
 * Check if user has required role
 */
export function hasRole(user: AuthUser, roles: string[]): boolean {
  return roles.includes(user.role);
}

/**
 * Check if user can access document
 */
export async function canAccessDocument(
  user: AuthUser,
  document: {
    id: string;
    userId: string;
    uploadedById: string;
    familyId: string | null;
    type: string;
    category: string;
    visibility: string;
    sharedWith: string[];
  }
): Promise<boolean> {
  // Owner can always access their own document.
  if (user.id === document.userId) return true;

  // Admins must be able to open the licence/degree/CLIA documents submitted
  // with a doctor or lab application, otherwise verification is impossible.
  // This is deliberately limited to provider CERTIFICATE uploads: patient
  // clinical records stay closed to admins.
  if (user.role === 'admin' && document.type === 'CERTIFICATE') return true;

  // Uploader can access the document they uploaded.
  if (user.id === document.uploadedById) return true;

  // Explicit sharing is a direct patient/provider grant. It is checked before
  // role-specific defaults so a patient can share a document with a named
  // clinician even when there is no appointment link yet.
  if (document.sharedWith.includes(user.id)) return true;

  // Doctor access requires all three safeguards: verified clinician, active
  // patient clinical-data consent, and a real treatment relationship. Keep the
  // category check separate from visibility; comparing the wrong fields was
  // the reason legitimate chart documents could be listed but not opened.
  if (
    user.role === 'doctor' &&
    document.visibility === 'DOCTOR' &&
    ['CLINICAL', 'ADMINISTRATIVE'].includes(document.category)
  ) {
    const profile = await db.doctorProfile.findUnique({
      where: { userId: user.id },
      select: { id: true, verified: true },
    });
    if (!profile?.verified) return false;

    const [patient, appointment, prescription] = await Promise.all([
      db.user.findUnique({
        where: { id: document.userId },
        select: { consentAccepted: true, dataProcessingConsent: true },
      }),
      // Consented appointments only: a doctor's unaccepted invitation
      // (pending_patient_acceptance) is not a treatment relationship (C2).
      db.appointment.findFirst({
        where: treatmentLinkAppointmentWhere(profile.id, document.userId),
        select: { id: true },
      }),
      db.prescription.findFirst({
        where: { doctorId: profile.id, patientId: document.userId },
        select: { id: true },
      }),
    ]);

    return Boolean(
      patient?.consentAccepted &&
      patient.dataProcessingConsent &&
      (appointment || prescription),
    );
  }

  // Family access is limited to accepted membership in the document's family.
  if (document.familyId && document.visibility === 'FAMILY') {
    const membership = await db.familyMember.findFirst({
      where: { familyId: document.familyId, userId: user.id, inviteStatus: 'accepted' },
      select: { id: true },
    });
    if (membership) return true;
  }

  // Emergency access is a verified-doctor break-glass path. The durable audit
  // record is mandatory; if it cannot be written, deny the document.
  if (document.visibility === 'EMERGENCY' && user.role === 'doctor') {
    const profile = await db.doctorProfile.findUnique({
      where: { userId: user.id },
      select: { verified: true },
    });
    if (!profile?.verified) return false;

    const auditResult = await recordAuditSync(user.id, 'document.break_glass.read', {
      category: 'security',
      resourceType: 'MedicalDocument',
      resourceId: document.id,
      outcome: 'success',
      metadata: { visibility: 'EMERGENCY' },
    });
    if (!auditResult.ok) return false;
    return true;
  }

  return false;
}

/**
 * Hash a password using bcrypt
 */
const RESET_TOKEN_TTL_MS = 30 * 60 * 1000 // 30 minutes

/** Hash a reset token for lookup. Must match the encryption middleware,
 * which stores passwordResetToken_hash as hashValue(rawToken) (keyed HMAC);
 * a plain SHA-256 here would never match the stored column. */
export function hashResetToken(token: string): string {
  return hashValue(token)
}

/**
 * Issue and email a single-use password reset token for a user. The raw token
 * exists only in the emailed link; the database stores its keyed hash and a
 * 30 minute expiry.
 */
/**
 * Issue and email a single-use password reset token.
 *
 * Returns whether the mail was actually handed to a provider. When no email
 * provider is configured the send degrades to a mock success, so callers that
 * need the truth (e.g. telling a customer their link is coming) must not treat
 * a void return as delivery.
 */
export async function issuePasswordReset(userId: string, email: string): Promise<boolean> {
  const raw = randomBytes(32).toString('hex')
  const { db } = await import('./db')
  await db.user.update({
    where: { id: userId },
    data: {
      passwordResetToken: raw,
      passwordResetExpires: new Date(Date.now() + RESET_TOKEN_TTL_MS),
    },
  })
  const { sendEmailReal } = await import('./integrations')
  const base = process.env.NEXT_PUBLIC_APP_URL || 'https://kynthai.app'
  const link = `${base}/reset-password?token=${raw}`
  const sent = await sendEmailReal({
    to: email,
    subject: 'Reset your Kynthai password',
    text: `Use this link to choose a new password. It expires in 30 minutes and can only be used once:\n\n${link}\n\nIf you did not request this, ignore this email and your password stays unchanged.`,
    html: `<p>Use this link to choose a new password. It expires in 30 minutes and can only be used once.</p><p><a href="${link}">Reset my Kynthai password</a></p><p style="color:#666;font-size:12px">If you did not request this, ignore this email and your password stays unchanged.</p>`,
  })
  // A mock send is a successful-looking no-op. Only a non-mock success means the
  // customer will actually receive the link.
  return sent.ok === true && sent.mock !== true
}

export async function hashPassword(password: string): Promise<string> {
  const bcrypt = await import('bcryptjs');
  return bcrypt.hash(password, 12);
}
