-- C5: structured medication schedule. "frequency" stays as display text;
-- the scheduler reads these columns (src/lib/medication-schedule.ts).
--   "scheduleType"  'daily' | 'weekly' | 'interval' | 'prn' (NULL = legacy,
--                   derive from "frequency" until backfilled below)
--   "daysOfWeek"    weekly only, 0=Sunday .. 6=Saturday
--   "intervalDays"  interval only, every N days (2 = every other day)
--   "startDate"     first due date / interval anchor
--   "endDate"       last due date inclusive; NULL = open-ended
-- Idempotent: ADD COLUMN IF NOT EXISTS, and every backfill only touches
-- rows whose "scheduleType" is still NULL.

ALTER TABLE "medications" ADD COLUMN IF NOT EXISTS "scheduleType" TEXT;
ALTER TABLE "medications" ADD COLUMN IF NOT EXISTS "daysOfWeek" INTEGER[] NOT NULL DEFAULT '{}';
ALTER TABLE "medications" ADD COLUMN IF NOT EXISTS "intervalDays" INTEGER;
ALTER TABLE "medications" ADD COLUMN IF NOT EXISTS "startDate" TIMESTAMP(3);
ALTER TABLE "medications" ADD COLUMN IF NOT EXISTS "endDate" TIMESTAMP(3);

-- As-needed medicines must never auto-remind.
UPDATE "medications"
SET "scheduleType" = 'prn'
WHERE "scheduleType" IS NULL
  AND lower("frequency") ~ '(as needed|prn|sos|when needed|if needed)';

-- Every other day: phase anchored at the creation date, so a medicine
-- created today is due today, then every second day.
UPDATE "medications"
SET "scheduleType" = 'interval',
    "intervalDays" = 2,
    "startDate" = COALESCE("startDate", date_trunc('day', "createdAt"))
WHERE "scheduleType" IS NULL
  AND lower("frequency") ~ '(every other day|alternate days?|every 2 days)';

-- Every N days (N > 2; N = 1 is daily and falls through).
UPDATE "medications"
SET "scheduleType" = 'interval',
    "intervalDays" = (regexp_match(lower("frequency"), 'every (\d{1,3}) days?'))[1]::integer,
    "startDate" = COALESCE("startDate", date_trunc('day', "createdAt"))
WHERE "scheduleType" IS NULL
  AND lower("frequency") ~ 'every [0-9]{1,3} days?'
  AND (regexp_match(lower("frequency"), 'every (\d{1,3}) days?'))[1]::integer > 1;

-- Weekly: the legacy string carries no weekday, so use the weekday the
-- medicine was created on (the day the family set it up / first dose).
-- Families can change the day afterwards via the structured fields.
UPDATE "medications"
SET "scheduleType" = 'weekly',
    "daysOfWeek" = ARRAY[EXTRACT(DOW FROM "createdAt")::integer],
    "startDate" = COALESCE("startDate", date_trunc('day', "createdAt"))
WHERE "scheduleType" IS NULL
  AND lower("frequency") ~ '(weekly|once a week|every week|once weekly)';

-- Everything else (Daily / Once daily / Twice daily / Custom / unknown)
-- keeps the historical daily behaviour.
UPDATE "medications"
SET "scheduleType" = 'daily'
WHERE "scheduleType" IS NULL;
