import { isProductionEnvironment } from './demo-policy';

/**
 * Seed-demo is refused unconditionally in production (C3). There is no
 * ALLOW_SEED_DEMO override: an env flag must never be able to re-enable
 * creation of known-credential demo accounts (including a demo admin and
 * verified demo doctor/lab profiles) on a production deployment.
 */
export function isSeedDemoDisabled(): boolean {
  return isProductionEnvironment();
}

export function seedDemoResponseBody(count: number, results: Array<{ email: string; action: string }>) {
  return { ok: true, count, results };
}
