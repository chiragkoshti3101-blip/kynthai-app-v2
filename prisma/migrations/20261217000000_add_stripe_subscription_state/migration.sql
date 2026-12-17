-- H9: real Stripe Subscriptions state + webhook idempotency.
-- Idempotent (IF NOT EXISTS throughout) so it can be re-run safely.
-- Apply BEFORE deploying code that writes these columns; the webhook
-- tolerates their absence only by failing the event (Stripe retries).

ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "stripeSubscriptionId" TEXT;
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "stripeSubscriptionStatus" TEXT;
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "subscriptionCurrentPeriodEnd" TIMESTAMP(3);
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "subscriptionCancelAtPeriodEnd" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "stripeLastEventId" TEXT;
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "stripeLastEventCreated" INTEGER;

CREATE UNIQUE INDEX IF NOT EXISTS "users_stripeSubscriptionId_key"
  ON "users" ("stripeSubscriptionId");

CREATE TABLE IF NOT EXISTS "stripe_webhook_events" (
  "id" TEXT PRIMARY KEY,
  "type" TEXT NOT NULL,
  "eventCreated" INTEGER,
  "processedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- Match the RLS lockdown: no client-role access; the app uses the
-- service role server-side.
ALTER TABLE "stripe_webhook_events" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE "stripe_webhook_events" FROM anon, authenticated;
