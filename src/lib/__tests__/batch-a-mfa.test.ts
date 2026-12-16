import { describe, it, expect, beforeEach, vi } from 'vitest';
import { generateSecret, generateSync } from 'otplib';

const m = vi.hoisted(() => ({
  findUnique: vi.fn(),
  update: vi.fn(),
  updateMany: vi.fn(),
}));

vi.mock('@/lib/db', () => ({
  db: {
    user: {
      findUnique: m.findUnique,
      update: m.update,
      updateMany: m.updateMany,
    },
  },
}));
vi.mock('@/lib/auth', () => ({ logAudit: async () => {} }));

import {
  verifyMfaCode,
  generateRecoveryCodes,
  hashRecoveryCode,
  normalizeRecoveryCode,
  enrollMfaFactor,
} from '../mfa';

const secret = generateSecret({ length: 32 });

function userRow(overrides: Record<string, unknown> = {}) {
  return {
    totpSecret: secret,
    recoveryCodes: null,
    mfaEnrolledAt: new Date(),
    mfaLastUsedAt: null,
    password: null,
    ...overrides,
  };
}

beforeEach(() => {
  vi.clearAllMocks();
  m.update.mockResolvedValue({});
  // Atomic step claim succeeds unless a test overrides it.
  m.updateMany.mockResolvedValue({ count: 1 });
});

describe('H1 MFA replay + recovery codes', () => {
  it('accepts a valid TOTP code once and rejects replay of the same step', async () => {
    m.findUnique.mockResolvedValue(userRow());
    const code = generateSync({ secret });
    await expect(verifyMfaCode('u1', code)).resolves.toBe(true);
    expect(m.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ id: 'u1' }),
      }),
    );

    // Second submission: the conditional claim finds the step taken.
    m.updateMany.mockResolvedValue({ count: 0 });
    await expect(verifyMfaCode('u1', code)).rejects.toThrow('MFA_CODE_REPLAYED');
  });

  it('rejects a wrong code', async () => {
    m.findUnique.mockResolvedValue(userRow());
    const valid = generateSync({ secret });
    const wrong = valid === '000000' ? '111111' : '000000';
    await expect(verifyMfaCode('u1', wrong)).rejects.toThrow('Invalid authentication code');
  });

  it('recovery codes are 80-bit, hashed at rest, and single-use', async () => {
    const codes = generateRecoveryCodes();
    expect(codes).toHaveLength(10);
    for (const code of codes) {
      expect(normalizeRecoveryCode(code)).toHaveLength(20); // 80 bits hex
      expect(hashRecoveryCode(code)).toMatch(/^[a-f0-9]{64}$/);
      expect(hashRecoveryCode(code)).not.toContain(normalizeRecoveryCode(code));
    }

    const stored = JSON.stringify(codes.map(hashRecoveryCode));
    m.findUnique.mockResolvedValue(userRow({ recoveryCodes: stored }));
    await expect(verifyMfaCode('u1', codes[0]!)).resolves.toBe(true);
    // Consumed: stored list shrinks and no longer contains the used hash.
    const updateArg = m.update.mock.calls.at(-1)?.[0];
    const remaining = JSON.parse(updateArg.data.recoveryCodes);
    expect(remaining).toHaveLength(9);
    expect(remaining).not.toContain(hashRecoveryCode(codes[0]!));
  });

  it('legacy plaintext recovery codes still verify once', async () => {
    m.findUnique.mockResolvedValue(
      userRow({ recoveryCodes: JSON.stringify(['a1b2c3d4']) }),
    );
    await expect(verifyMfaCode('u1', 'a1b2c3d4')).resolves.toBe(true);
  });

  it('re-enrolment over an active factor requires step-up', async () => {
    m.findUnique.mockResolvedValue(userRow());
    await expect(
      enrollMfaFactor({} as never, 'u1', 'u@example.com'),
    ).rejects.toThrow('MFA_STEP_UP_REQUIRED');
    expect(m.update).not.toHaveBeenCalled();
  });

  it('enrolment stores only recovery-code hashes', async () => {
    m.findUnique.mockResolvedValue(
      userRow({ totpSecret: null, mfaEnrolledAt: null, password: null }),
    );
    const result = await enrollMfaFactor({} as never, 'u1', 'u@example.com');
    const updateArg = m.update.mock.calls.at(-1)?.[0];
    const stored = JSON.parse(updateArg.data.recoveryCodes);
    for (const entry of stored) expect(entry).toMatch(/^[a-f0-9]{64}$/);
    for (const code of result.recoveryCodes) {
      expect(updateArg.data.recoveryCodes).not.toContain(normalizeRecoveryCode(code));
    }
    // New factor is not active until first code verification.
    expect(updateArg.data.mfaEnrolledAt).toBeNull();
  });
});
