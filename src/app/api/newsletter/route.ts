import { NextRequest } from 'next/server';
import { z } from 'zod';
import { db } from '@/lib/db';
import { rateLimit } from '@/lib/security';
import { jsonError, jsonOk, readJson } from '@/lib/api-helpers';
import { logger } from '@/lib/logger';

export const dynamic = 'force-dynamic';

const newsletterSchema = z.object({
  email: z.string().email('Valid email is required').max(200),
  source: z.enum(['landing', 'pricing', 'footer', 'prelaunch', 'founding_waitlist', 'doctor_invite', 'other']).optional(),
  careContext: z.enum(['mother', 'father', 'spouse', 'myself', 'other']).optional(),
  mainProblem: z.enum(['missed_doses', 'siblings', 'too_many_medicines', 'refills', 'other']).optional(),
  usState: z.string().trim().max(30).optional(),
  consent: z.boolean().optional(),
  utmSource: z.string().trim().max(100).optional(),
  utmMedium: z.string().trim().max(100).optional(),
  utmCampaign: z.string().trim().max(100).optional(),
  referralCode: z.string().trim().max(80).optional(),
});

/**
 * Self-healing table creation.
 *
 * The production Supabase database is managed via `prisma db push` /
 * Supabase SQL — it has NO Prisma migration baseline, so `prisma migrate
 * deploy` refuses to run (P3005). Instead of coupling deploys to a
 * migration step, create the table lazily if it's missing. Idempotent:
 * `IF NOT EXISTS` makes this a no-op after the first successful run.
 *
 * NOTE: each statement runs SEPARATELY — the Supabase PgBouncer pooler
 * rejects multi-statement raw queries.
 */
async function ensureNewsletterTable(): Promise<boolean> {
  const statements = [
    `CREATE TABLE IF NOT EXISTS "newsletter_subscribers" (
      "id" VARCHAR NOT NULL,
      "email" VARCHAR NOT NULL,
      "source" VARCHAR,
      "created_at" TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
    )`,
    `CREATE UNIQUE INDEX IF NOT EXISTS "newsletter_subscribers_email_key"
      ON "newsletter_subscribers"("email")`,
    `CREATE INDEX IF NOT EXISTS "newsletter_subscribers_created_at_idx"
      ON "newsletter_subscribers"("created_at")`,
    `ALTER TABLE "newsletter_subscribers" ADD COLUMN IF NOT EXISTS "careContext" TEXT`,
    `ALTER TABLE "newsletter_subscribers" ADD COLUMN IF NOT EXISTS "mainProblem" TEXT`,
    `ALTER TABLE "newsletter_subscribers" ADD COLUMN IF NOT EXISTS "usState" TEXT`,
    `ALTER TABLE "newsletter_subscribers" ADD COLUMN IF NOT EXISTS "consentAt" TIMESTAMP(3)`,
    `ALTER TABLE "newsletter_subscribers" ADD COLUMN IF NOT EXISTS "utmSource" TEXT`,
    `ALTER TABLE "newsletter_subscribers" ADD COLUMN IF NOT EXISTS "utmMedium" TEXT`,
    `ALTER TABLE "newsletter_subscribers" ADD COLUMN IF NOT EXISTS "utmCampaign" TEXT`,
    `ALTER TABLE "newsletter_subscribers" ADD COLUMN IF NOT EXISTS "referralCode" TEXT`,
  ];
  try {
    for (const statement of statements) {
      await db.$executeRawUnsafe(statement);
    }
    return true;
  } catch (error) {
    logger.phiSafeError(error, 'newsletter.ensureTable');
    return false;
  }
}

/**
 * True when a Prisma error means the table is missing (P2021) or a column
 * is missing (P2022) — i.e. the storage layer may need the idempotent heal.
 */
function needsTableHeal(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    ((error as { code?: string }).code === 'P2021' ||
      (error as { code?: string }).code === 'P2022')
  );
}

export async function POST(req: NextRequest) {
  try {
    const limited = rateLimit(req, 5, 60000, { globalKey: true });
    if (limited) return limited;

    const rawBody = await readJson(req);
    if (!rawBody) return jsonError('Invalid JSON', 400, 'INVALID_JSON');

    const result = newsletterSchema.safeParse(rawBody);
    if (!result.success) {
      const fields: Record<string, string> = {};
      for (const issue of result.error.issues) {
        fields[String(issue.path.join('.') || 'body')] = issue.message;
      }
      return jsonError('Validation failed', 422, 'VALIDATION_ERROR', { fields });
    }

    const email = result.data.email.toLowerCase().trim();
    const isWaitlist = result.data.source === 'founding_waitlist' || result.data.source === 'doctor_invite';
    if (isWaitlist && result.data.consent !== true) {
      return jsonError('Please confirm we may email you about launch access.', 422, 'CONSENT_REQUIRED');
    }
    const waitlistData = {
      source: result.data.source ?? 'landing',
      careContext: result.data.careContext ?? null,
      mainProblem: result.data.mainProblem ?? null,
      usState: result.data.usState ?? null,
      consentAt: result.data.consent ? new Date() : null,
      utmSource: result.data.utmSource ?? null,
      utmMedium: result.data.utmMedium ?? null,
      utmCampaign: result.data.utmCampaign ?? null,
      referralCode: result.data.referralCode ?? null,
    };

    const upsert = () =>
      db.newsletterSubscriber.upsert({
        where: { email },
        // Dedupe by email; refresh context/consent, never duplicate rows.
        update: isWaitlist ? waitlistData : {},
        create: { email, ...waitlistData },
      });

    try {
      await upsert();
    } catch (error) {
      // First signup on a fresh or partially-created DB: the table (or a
      // column) may not exist yet. Heal idempotently and retry once. Any
      // other error propagates.
      if (!needsTableHeal(error)) throw error;
      const created = await ensureNewsletterTable();
      if (!created) {
        return jsonError('Subscription storage unavailable', 503, 'STORAGE_UNAVAILABLE');
      }
      await upsert();
    }

    return jsonOk({
      message: isWaitlist ? 'You are on the founding-family waitlist.' : 'Subscribed successfully',
      waitlist: isWaitlist,
    });
  } catch (error) {
    logger.phiSafeError(error, 'newsletter.POST');
    return jsonError('Internal server error', 500, 'INTERNAL_ERROR');
  }
}


// Public, read-only prelaunch waitlist count - drives the live social-proof
// counter on the coming-soon page. No auth, no rate-limit (trivial read).
export async function GET() {
  try {
    const total = await db.newsletterSubscriber.count();
    const prelaunch = await db.newsletterSubscriber.count({
      where: { source: 'prelaunch' },
    });
    const foundingWaitlist = await db.newsletterSubscriber.count({
      where: { source: { in: ['founding_waitlist', 'doctor_invite'] } },
    });
    return jsonOk({ total, prelaunch, foundingWaitlist });
  } catch {
    // Table may not exist yet on a fresh DB - return zeros, not an error.
    return jsonOk({ total: 0, prelaunch: 0, foundingWaitlist: 0 });
  }
}
