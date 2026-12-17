import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { User } from '@prisma/client';
const m = vi.hoisted(() => ({ reserve: vi.fn(), reserveMonthly: vi.fn() }));
vi.mock('@/lib/supabase-db', () => ({ reserveAiUsage: m.reserve, reserveMonthlyUsage: m.reserveMonthly }));
vi.mock('@/lib/db', () => ({ db: {}, isDatabaseConfigured: () => true }));
import { checkAiTier } from '@/lib/api-helpers';
const user = (subscriptionTier = 'free') => ({ id: 'quota-owner', subscriptionTier, aiTrainingConsent: true }) as User;
beforeEach(() => vi.resetAllMocks());
describe('shared AI quota boundaries', () => {
  it('blocks AI usage before reserving quota when consent is absent', async () => {
    const response = await checkAiTier({ ...user(), aiTrainingConsent: false } as User, 'chat');
    expect(response?.status).toBe(403);
    expect(m.reserve).not.toHaveBeenCalled();
  });
  it('reserves against the same user limit regardless of feature name', async () => {
    m.reserve.mockResolvedValue(true);
    expect(await checkAiTier(user(), 'chat')).toBeNull();
    expect(await checkAiTier(user(), 'symptom-analyze')).toBeNull();
    expect(m.reserve.mock.calls).toEqual([['quota-owner', 3], ['quota-owner', 3]]);
  });
  it('rejects exhausted reservations with a quota response', async () => {
    m.reserve.mockResolvedValue(false);
    const response = await checkAiTier(user(), 'chat');
    expect(response?.status).toBe(403);
    expect(await response?.json()).toMatchObject({ limitReached: true, dailyLimit: 3, usedToday: 3 });
  });
  it.each([['plus', 300], ['pro', 300], ['family_pro', 600]])(
    'paid tier %s uses monthly fair-use cap %s, not free daily quota',
    async (tier, cap) => {
      m.reserveMonthly.mockResolvedValue(true);
      expect(await checkAiTier(user(tier as string), 'chat')).toBeNull();
      expect(m.reserve).not.toHaveBeenCalled();
      expect(m.reserveMonthly).toHaveBeenCalledWith('quota-owner', 'monthly_ai_chat', cap, 1);
    },
  );
  it('paid tier at monthly cap gets fair-use limit response', async () => {
    m.reserveMonthly.mockResolvedValue(false);
    const response = await checkAiTier(user('plus'), 'chat');
    expect(response?.status).toBe(429);
    expect(await response?.json()).toMatchObject({ code: 'FAIR_USE_LIMIT_REACHED', monthlyLimit: 300 });
  });
  it('treats unknown tiers as limited rather than granting paid access', async () => {
    m.reserve.mockResolvedValue(false);
    expect((await checkAiTier(user('unexpected-tier'), 'chat'))?.status).toBe(403);
  });
  it('does not allow an AI call when quota persistence fails', async () => {
    m.reserve.mockRejectedValue(new Error('database unavailable'));
    await expect(checkAiTier(user(), 'chat')).rejects.toThrow('database unavailable');
  });
});
