import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

/**
 * Regression tests for the requireAdmin demo-account block (C3).
 *
 * Threat model: the seeded demo admin historically had a publicly shipped
 * password. An attacker who learns that credential must NOT reach admin
 * endpoints on a production deployment. The decision lives in the pure
 * predicate `isDemoAdminBlockedInProduction`, keyed on production failing
 * closed on EITHER NODE_ENV or VERCEL_ENV (demo-policy.ts). That includes
 * a plain `next start` harness (NODE_ENV=production, no VERCEL_ENV): E2E
 * must use a non-production build or a real test admin, never a demo
 * identity.
 */

import { isDemoAdminBlockedInProduction } from '../api-helpers';

describe('isDemoAdminBlockedInProduction', () => {
  beforeEach(() => {
    vi.stubEnv('VERCEL_ENV', 'production');
    vi.stubEnv('NODE_ENV', 'production');
  });
  afterEach(() => vi.unstubAllEnvs());

  it('blocks the seeded demo admin email on a production deployment', () => {
    expect(
      isDemoAdminBlockedInProduction({ email: 'admin@demo.kynthai.app', isDemo: true })
    ).toBe(true);
  });

  it('blocks ANY flagged demo account, even with role=admin', () => {
    expect(isDemoAdminBlockedInProduction({ email: 'qa-admin@example.test', isDemo: true })).toBe(
      true
    );
  });

  it('blocks demo identities even if the isDemo flag is missing', () => {
    expect(
      isDemoAdminBlockedInProduction({ email: 'admin@kynthai.app', isDemo: false })
    ).toBe(true);
  });

  it('lets a real (non-demo) admin through on production', () => {
    expect(isDemoAdminBlockedInProduction({ email: 'real.admin@example.com', isDemo: false })).toBe(
      false
    );
  });

  it('blocks on NODE_ENV=production alone (plain next start, no VERCEL_ENV)', () => {
    vi.stubEnv('VERCEL_ENV', 'preview');
    expect(
      isDemoAdminBlockedInProduction({ email: 'admin@demo.kynthai.app', isDemo: true })
    ).toBe(true);
  });

  it('blocks on VERCEL_ENV=production alone', () => {
    vi.stubEnv('NODE_ENV', 'development');
    expect(
      isDemoAdminBlockedInProduction({ email: 'admin@demo.kynthai.app', isDemo: true })
    ).toBe(true);
  });

  it('does not block outside production', () => {
    vi.stubEnv('NODE_ENV', 'development');
    vi.stubEnv('VERCEL_ENV', 'preview');
    expect(
      isDemoAdminBlockedInProduction({ email: 'admin@demo.kynthai.app', isDemo: true })
    ).toBe(false);
  });
});
