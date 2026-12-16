# Demo account purge / rotation runbook (C3)

> **DO NOT RUN without Raj's explicit approval.** This document is a plan
> only. Nothing in it has been executed. Every statement below is a
> template with placeholders (`<...>`) — review, fill in, and get approval
> for the exact final statements before running anything against
> production.

## Why

Demo identities were historically seeded with a shared password that was
shipped in the client bundle, and the main login route exempted them in
production. Code now blocks demo login/sessions in production, refuses
seed-demo in production, and reads the demo password only from the
server-only `DEMO_ACCOUNT_PASSWORD` env var on non-production deployments.
That does **not** remove demo rows that may already exist in the
production app database or in Supabase Auth, nor revoke sessions already
issued to them. This runbook purges/rotates those rows.

Demo identities to look for (seeded variants, both domains):

- `patient@demo.kynthai.app`, `priya@demo.kynthai.app`,
  `pathlabs@demo.kynthai.app`, `caretaker@demo.kynthai.app`,
  `admin@demo.kynthai.app`
- `patient@kynthai.app`, `caretaker@kynthai.app`, `doctor@kynthai.app`,
  `lab@kynthai.app`, `admin@kynthai.app`
- **plus** any row with `"isDemo" = true`, and any other address ending in
  `@demo.kynthai.app`, regardless of the list above.

> Caution: confirm with Raj that the `@kynthai.app` addresses above are
> demo rows and not real staff accounts before deleting anything. If any
> of them is a real person, rotate that account's password and clear its
> demo flag instead of deleting it (see "Rotate instead of delete").

## Preconditions

1. Raj's explicit approval for the purge, recorded with date/time.
2. The C3 code fix is deployed to production first (demo login blocked,
   demo sessions rejected, seed-demo refused), so purged accounts cannot
   be re-created or used during the purge.
3. A verified production database backup / point-in-time restore point
   exists and its timestamp is recorded: `<backup_id_or_timestamp>`.
4. Work in a maintenance window; have a second person review each
   statement before execution.
5. Do not paste real passwords, tokens, or connection strings into this
   file, tickets, or chat. Use placeholders in all records.

## Step 1 — Inventory (read-only)

Run against the production app database. Record counts only; do not export
PHI.

```sql
-- App DB: candidate demo users
SELECT id, email, role, "isDemo", "createdAt", "deletedAt"
FROM users
WHERE "isDemo" = true
   OR lower(email) LIKE '%@demo.kynthai.app'
   OR lower(email) IN (
     'patient@kynthai.app', 'caretaker@kynthai.app', 'doctor@kynthai.app',
     'lab@kynthai.app', 'admin@kynthai.app'
   )
ORDER BY email;
```

```sql
-- App DB: verified demo provider profiles (must be zero after purge)
SELECT dp.id, u.email, dp.verified, dp."verificationStatus"
FROM doctor_profiles dp JOIN users u ON u.id = dp."userId"
WHERE u."isDemo" = true OR lower(u.email) LIKE '%@demo.kynthai.app';

SELECT lp.id, u.email, lp.verified, lp."verificationStatus"
FROM lab_profiles lp JOIN users u ON u.id = lp."userId"
WHERE u."isDemo" = true OR lower(u.email) LIKE '%@demo.kynthai.app';
```

```sql
-- App DB: data owned by / linked to demo users, to size the blast radius
-- before deleting (repeat per table that references users, e.g.
-- medications, reminders, appointments, lab_bookings, prescriptions,
-- families, family_members, medical_documents, audit_logs).
SELECT count(*) FROM medications
WHERE "userId" IN (SELECT id FROM users WHERE "isDemo" = true);
-- ... one count per referencing table, recorded in the change log ...
```

In Supabase (Dashboard → Authentication → Users, or SQL editor on the
`auth` schema with a privileged role):

```sql
-- Supabase Auth: candidate demo identities
SELECT id, email, created_at, last_sign_in_at, banned_until
FROM auth.users
WHERE lower(email) LIKE '%@demo.kynthai.app'
   OR lower(email) IN (
     'patient@kynthai.app', 'caretaker@kynthai.app', 'doctor@kynthai.app',
     'lab@kynthai.app', 'admin@kynthai.app'
   )
ORDER BY email;
```

Record: app-DB demo user ids `<demo_user_ids>`, Supabase Auth user ids
`<supabase_demo_user_ids>`, and whether the two sets match. App user ids
and Supabase Auth ids may be the same value for synced accounts — verify,
do not assume.

Also check whether any demo doctor/lab is linked to real patients
(appointments, prescriptions, lab bookings, family memberships) — if so,
stop and escalate to Raj before deleting, as that indicates real usage or
prior misuse and may need incident handling, not just a purge.

## Step 2 — Revoke sessions first

Do this before deleting rows, so no live demo session survives the purge.

1. Supabase Auth: for each `<supabase_demo_user_id>`, revoke all sessions
   (Dashboard → Authentication → user → sign out / ban, or Admin API
   `DELETE /auth/v1/admin/users/<id>/sessions` equivalent for your
   Supabase version). Alternatively ban the user
   (`banned_until = 'infinity'`) as an immediate stopgap, then delete in
   Step 4.
2. App DB local sessions: insert revocation rows so any outstanding
   `kynthai-session` cookie for a demo user is rejected by `requireAuth`
   (revocation check compares `revokedAt` against session issue time and
   honours `expiresAt`):

```sql
-- One row per demo user. sessionJti must be unique; use a fresh UUID per row.
INSERT INTO revoked_sessions (id, "userId", "sessionJti", reason, "revokedAt", "expiresAt")
VALUES (
  '<unique_id_1>', '<demo_user_id_1>', '<unique_jti_1>',
  'demo_purge_c3', now(), now() + interval '7 days'
);
-- ... repeat per demo user ...
```

   Note: if the user row is deleted in Step 3, check whether
   `revoked_sessions."userId"` has a foreign key that would cascade-delete
   the revocation row. If it does, either keep a tombstone user row
   (soft-delete, Step 3 option B) or accept that deletion itself ends the
   session because `requireAuth` can no longer load the profile.
3. Rotate `SESSION_SIGNING_SECRET` (and redeploy) if there is any reason
   to believe demo sessions were used against real data — this invalidates
   every local session, so schedule it and warn users. Placeholder:
   `<new_session_signing_secret_in_secret_manager>`.

## Step 3 — Purge app database rows

Option A (preferred if no real-patient linkage was found): hard delete.
Most user-owned tables cascade on user delete in the Prisma schema, but
verify each foreign key in the live database first — the live schema may
differ from the repo. Run inside a transaction, check row counts, then
commit only if they match the Step 1 inventory.

```sql
BEGIN;

-- Provider profiles first (also removes any verified demo doctor/lab).
DELETE FROM doctor_profiles
WHERE "userId" IN (SELECT id FROM users WHERE "isDemo" = true
                   OR lower(email) LIKE '%@demo.kynthai.app');
DELETE FROM lab_profiles
WHERE "userId" IN (SELECT id FROM users WHERE "isDemo" = true
                   OR lower(email) LIKE '%@demo.kynthai.app');

-- Demo users. Restrict to the exact ids approved in Step 1 — do not rely
-- on the flag alone if the inventory found surprises.
DELETE FROM users
WHERE id IN ('<demo_user_id_1>', '<demo_user_id_2>' /* , ... */);

-- Inspect affected-row counts against the inventory before committing.
-- COMMIT;  -- only after counts match
-- ROLLBACK; -- otherwise
```

Option B (if hard delete is blocked by foreign keys or audit retention):
soft-delete + credential destruction, keeping the row as a tombstone.

```sql
UPDATE users
SET "deletedAt" = now(),
    password = NULL,
    "sessionToken" = NULL,
    "sessionExpiry" = NULL,
    "passwordResetToken" = NULL,
    "passwordResetExpires" = NULL,
    "emailVerificationToken" = NULL,
    "emailVerificationExpires" = NULL,
    "totpSecret" = NULL,
    "recoveryCodes" = NULL
WHERE id IN ('<demo_user_id_1>', '<demo_user_id_2>' /* , ... */);

UPDATE doctor_profiles SET verified = false, "verificationStatus" = 'rejected'
WHERE "userId" IN ('<demo_user_id_1>' /* , ... */);
UPDATE lab_profiles SET verified = false, "verificationStatus" = 'rejected'
WHERE "userId" IN ('<demo_user_id_2>' /* , ... */);
```

(Confirm exact column names against the live schema before running —
encrypted companion columns such as `passwordResetToken_enc` may also
need clearing.)

## Step 4 — Purge Supabase Auth users

For each `<supabase_demo_user_id>` from Step 1, delete the Auth user via
the Supabase Dashboard (Authentication → Users → delete) or the Admin API
with the service-role key from the secret manager — never from a laptop
shell history or chat. Deleting the Auth user also removes its identities
and sessions. If deletion is not approved, at minimum ban each user and
reset its password to a random value stored nowhere:

```sql
-- Stopgap only (prefer deletion): ban + scramble credential metadata.
-- Do NOT hand-edit encrypted_password unless you know the exact format
-- your Supabase version expects; use the Dashboard/Admin API instead.
UPDATE auth.users
SET banned_until = 'infinity'
WHERE id IN ('<supabase_demo_user_id_1>' /* , ... */);
```

## Step 5 — Environment hygiene

1. Production: ensure `DEMO_ACCOUNT_PASSWORD` is **not** set (demo login
   is blocked there regardless, and the value must not exist in prod),
   `ALLOW_SEED_DEMO` is unset (it no longer has any effect), and
   `ENABLE_DEMO` / `NEXT_PUBLIC_ENABLE_DEMO` /
   `NEXT_PUBLIC_ENABLE_DEMO_LOGIN` are unset or `false`.
2. Non-production demo deployments: set a fresh, strong
   `DEMO_ACCOUNT_PASSWORD` in the secret manager
   (`<new_demo_password_in_secret_manager>`), never reusing the retired
   shared password, and rotate it whenever demo access is shared more
   widely. Demo deployments must use synthetic data only, ideally a
   separate database.
3. Confirm the retired shared password is not accepted for any real
   account: any real user who chose it must reset (login blocks it in
   production when `DEMO_ACCOUNT_PASSWORD` is configured as a denylist;
   the durable fix is the reset).

## Rotate instead of delete (real staff account found in Step 1)

If an `@kynthai.app` address turns out to be a real person: do not delete.
Force a password reset in both stores (app DB hash and Supabase Auth),
revoke all their sessions (Step 2), clear `"isDemo"` only after Raj
confirms the account's owner and role, and re-verify provider profiles
through the normal verification flow (`verified` must not be set by hand).

## Step 6 — Verification (read-only)

All of these must return zero / fail as shown before closing the change:

```sql
SELECT count(*) FROM users
WHERE "isDemo" = true OR lower(email) LIKE '%@demo.kynthai.app';
-- expect 0 (Option A) or only soft-deleted tombstones (Option B)

SELECT count(*) FROM doctor_profiles dp JOIN users u ON u.id = dp."userId"
WHERE dp.verified = true
  AND (u."isDemo" = true OR lower(u.email) LIKE '%@demo.kynthai.app');
-- expect 0

SELECT count(*) FROM lab_profiles lp JOIN users u ON u.id = lp."userId"
WHERE lp.verified = true
  AND (u."isDemo" = true OR lower(u.email) LIKE '%@demo.kynthai.app');
-- expect 0
```

```sql
SELECT count(*) FROM auth.users
WHERE lower(email) LIKE '%@demo.kynthai.app';
-- expect 0 (or all rows banned, if the stopgap was approved)
```

Manual checks against production (no real credentials needed):

- `POST /api/auth/login` with a demo email → `403 DEMO_DISABLED`, with or
  without a CAPTCHA token.
- `POST /api/auth/demo-login` → `404`.
- `POST /api/system/seed-demo` (even with a valid system token) → `404`.
- A pre-purge demo session cookie (if one was captured for testing) →
  `403 DEMO_DISABLED` on any authenticated endpoint; logout still works.
- Provider directory / doctor & lab listings contain no demo profiles.
- Login page shows no "Try the demo" entry point.

## Step 7 — Record and follow up

- Record in the change log: approval, backup id, inventory counts,
  statements run (with placeholders, no secrets), verification results.
- Review audit logs for prior demo-account activity against real patient
  data; escalate to Raj / incident response if any is found.
- Remove remaining copies of the retired shared password from scripts,
  seeds, e2e fixtures, and docs, and consider git-history secret scanning
  in a controlled environment (the value remains in history until then —
  another reason the purge/rotation above is mandatory).
- Run demos only on a separate non-production deployment/database with
  synthetic data.
