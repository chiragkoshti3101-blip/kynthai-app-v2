import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';
import {
  isSignInDisabled,
  SIGNIN_PAUSED_CODE,
  SIGNIN_PAUSED_MESSAGE,
} from '../signin-pause';
import { signInPausedResponse } from '../signin-pause-response';

// The login route pulls in the DB/Supabase stack at import time; stub its
// dependencies (same pattern as auth-registration-boundaries.test.ts) so the
// real sign-in-pause guard at the top of the handler can be exercised.
// signin-pause / signin-pause-response are deliberately NOT mocked.
vi.mock('@supabase/ssr', () => ({ createServerClient: vi.fn() }));
vi.mock('@/lib/with-timeout', () => ({ withTimeout: (p: unknown) => p }));
vi.mock('@/lib/auth', () => ({ logAudit: async () => {} }));
vi.mock('@/lib/security', () => ({
  rateLimit: () => null,
  rateLimitProduction: async () => null,
  isValidEmail: () => true,
  getIp: () => 'test',
}));
vi.mock('@/lib/csrf', () => ({
  checkCsrf: async () => null,
  isSecureRequest: () => false,
  generateCsrfToken: () => 'test',
}));
vi.mock('@/lib/session-signing', () => ({
  signSessionToken: async () => null,
  signMfaPendingToken: async () => null,
  MFA_PENDING_COOKIE: 'mfa_pending',
  MFA_PENDING_TTL_MS: 0,
}));
vi.mock('@/lib/portal-role-cookie', () => ({ setPortalRoleCookie: () => {} }));
vi.mock('@/lib/captcha', () => ({
  verifyTurnstileToken: async () => true,
  isCaptchaConfigured: () => false,
}));
vi.mock('@/lib/login-anomaly', () => ({
  assessLoginRisk: async () => ({}),
  logSuspiciousLogin: async () => {},
  computeDeviceFingerprint: () => 'test',
}));
vi.mock('@/lib/api-helpers', () => ({
  jsonError: (error: string, status: number, code?: string) =>
    Response.json({ error, code }, { status }),
  jsonOk: (v: unknown) => Response.json(v),
  readJson: async () => null,
  isUserMinor: () => false,
}));
vi.mock('@/lib/schemas', () => ({ loginSchema: { safeParse: () => ({ success: false, error: { issues: [] } }) } }));
vi.mock('@/lib/reminder-clock', () => ({ isValidIanaTimezone: () => true }));
vi.mock('@/lib/security-audit', () => ({
  isIpBlocked: async () => false,
  logSecurityEvent: async () => {},
}));
vi.mock('@/lib/login-lockout', () => ({
  checkAccountLockout: async () => ({}),
  recordFailedAttempt: async () => {},
  resetLockout: async () => {},
}));
vi.mock('@/lib/fraud-guard', () => ({ isUserBlocked: () => false }));
vi.mock('@/lib/supabase/sync', () => ({ getSupabaseProfile: async () => null }));
vi.mock('@/lib/db', () => ({ db: {} }));
vi.mock('@/lib/logger', () => ({ logger: { phiSafeError: () => {}, error: () => {}, warn: () => {}, info: () => {} } }));
vi.mock('@/lib/demo-accounts', () => ({ isDemoLoginAccount: () => false }));
vi.mock('@/lib/demo-password', () => ({ getDemoAccountPassword: () => null }));
vi.mock('@/lib/demo-policy', () => ({
  isDemoIdentityEmail: () => false,
  isDemoLoginBlocked: () => false,
  isDemoSessionUser: () => false,
  isProductionEnvironment: () => false,
}));

import { POST as loginPOST } from '@/app/api/auth/login/route';

beforeEach(() => {
  // CI sets CI=true, which exempts fixtures from the pause; these tests
  // assert production default behaviour, so clear it unless a test sets it.
  vi.stubEnv('CI', '');
  vi.stubEnv('VERCEL', '');
  vi.stubEnv('VERCEL_ENV', '');
});

afterEach(() => {
  vi.unstubAllEnvs();
});

describe('isSignInDisabled', () => {
  it('is paused by default when neither variable is set', () => {
    expect(isSignInDisabled({})).toBe(true);
    expect(isSignInDisabled({ SIGNIN_DISABLED: undefined })).toBe(true);
    expect(isSignInDisabled({ SIGNIN_DISABLED: '' })).toBe(true);
    expect(isSignInDisabled({ SIGNIN_DISABLED: '   ' })).toBe(true);
  });

  it('is paused by default from process.env when unset', () => {
    const saved = {
      SIGNIN_DISABLED: process.env.SIGNIN_DISABLED,
      NEXT_PUBLIC_SIGNIN_DISABLED: process.env.NEXT_PUBLIC_SIGNIN_DISABLED,
    };
    delete process.env.SIGNIN_DISABLED;
    delete process.env.NEXT_PUBLIC_SIGNIN_DISABLED;
    try {
      expect(isSignInDisabled()).toBe(true);
    } finally {
      if (saved.SIGNIN_DISABLED !== undefined) process.env.SIGNIN_DISABLED = saved.SIGNIN_DISABLED;
      if (saved.NEXT_PUBLIC_SIGNIN_DISABLED !== undefined) {
        process.env.NEXT_PUBLIC_SIGNIN_DISABLED = saved.NEXT_PUBLIC_SIGNIN_DISABLED;
      }
    }
  });

  it.each(['false', '0', 'no', 'off'])(
    're-enables sign-in for SIGNIN_DISABLED=%s',
    (value) => {
      expect(isSignInDisabled({ SIGNIN_DISABLED: value })).toBe(false);
    },
  );

  it.each(['FALSE', 'False', 'NO', 'Off', ' false ', ' oFF '])(
    're-enabling values are case-insensitive and trimmed: %s',
    (value) => {
      expect(isSignInDisabled({ SIGNIN_DISABLED: value })).toBe(false);
    },
  );

  it.each(['true', '1', 'yes', 'on', 'disabled', 'garbage', 'falsee', '-1'])(
    'stays paused for SIGNIN_DISABLED=%s',
    (value) => {
      expect(isSignInDisabled({ SIGNIN_DISABLED: value })).toBe(true);
    },
  );

  it('NEXT_PUBLIC_SIGNIN_DISABLED takes precedence when present', () => {
    // Public var re-enables even though the server var says paused...
    expect(
      isSignInDisabled({ SIGNIN_DISABLED: 'true', NEXT_PUBLIC_SIGNIN_DISABLED: 'false' }),
    ).toBe(false);
    // ...and keeps sign-in paused even though the server var re-enables.
    expect(
      isSignInDisabled({ SIGNIN_DISABLED: 'false', NEXT_PUBLIC_SIGNIN_DISABLED: 'true' }),
    ).toBe(true);
    expect(
      isSignInDisabled({ SIGNIN_DISABLED: 'false', NEXT_PUBLIC_SIGNIN_DISABLED: 'garbage' }),
    ).toBe(true);
  });

  it('falls back to SIGNIN_DISABLED when the public var is empty/unset', () => {
    expect(
      isSignInDisabled({ SIGNIN_DISABLED: 'false', NEXT_PUBLIC_SIGNIN_DISABLED: '' }),
    ).toBe(false);
    expect(
      isSignInDisabled({ SIGNIN_DISABLED: 'false', NEXT_PUBLIC_SIGNIN_DISABLED: '  ' }),
    ).toBe(false);
    expect(isSignInDisabled({ NEXT_PUBLIC_SIGNIN_DISABLED: 'off' })).toBe(false);
  });
});

describe('signInPausedResponse', () => {
  it('returns 503 with the paused message and code', async () => {
    const res = signInPausedResponse();
    expect(res.status).toBe(503);
    await expect(res.json()).resolves.toEqual({
      error: SIGNIN_PAUSED_MESSAGE,
      code: SIGNIN_PAUSED_CODE,
    });
    expect(SIGNIN_PAUSED_MESSAGE).toContain('temporarily paused');
    expect(SIGNIN_PAUSED_CODE).toBe('SIGNIN_PAUSED');
  });
});

describe('POST /api/auth/login while paused', () => {
  const loginReq = () =>
    new NextRequest('http://localhost/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email: 'synthetic@example.invalid', password: 'whatever' }),
    });

  it('returns 503 SIGNIN_PAUSED by default (no env set)', async () => {
    vi.stubEnv('SIGNIN_DISABLED', '');
    vi.stubEnv('NEXT_PUBLIC_SIGNIN_DISABLED', '');
    const res = await loginPOST(loginReq());
    expect(res.status).toBe(503);
    await expect(res.json()).resolves.toEqual({
      error: SIGNIN_PAUSED_MESSAGE,
      code: 'SIGNIN_PAUSED',
    });
  });

  it('does not return SIGNIN_PAUSED once re-enabled', async () => {
    vi.stubEnv('SIGNIN_DISABLED', 'false');
    vi.stubEnv('NEXT_PUBLIC_SIGNIN_DISABLED', '');
    const res = await loginPOST(loginReq());
    // Guard passes; the mocked readJson yields no body, so validation fails
    // with 422 instead — proving the request got past the pause check.
    expect(res.status).toBe(422);
    const body = await res.json();
    expect(body.code).not.toBe('SIGNIN_PAUSED');
  });
});


describe('CI fixture exemption', () => {
  it('does not pause sign-in in CI with no explicit flag', () => {
    expect(isSignInDisabled({ CI: 'true' })).toBe(false);
  });
  it('still pauses on Vercel even if CI is set', () => {
    expect(isSignInDisabled({ CI: 'true', VERCEL: '1' })).toBe(true);
    expect(isSignInDisabled({ CI: 'true', VERCEL_ENV: 'production' })).toBe(true);
  });
  it('explicit flag wins over CI exemption', () => {
    expect(isSignInDisabled({ CI: 'true', SIGNIN_DISABLED: 'true' })).toBe(true);
  });
});
