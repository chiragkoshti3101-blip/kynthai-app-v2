# Field encryption backfill (non-destructive)

Kynthai stores sensitive columns in encrypted shadow fields (`*_enc`, plus optional `*_hash` for exact lookups). Legacy rows may still hold plaintext in the original columns until a controlled backfill runs.

## Runtime behavior (Batch 0–1)

- **Writes:** Prisma encryption middleware and `encryptSensitiveFields()` encrypt plaintext into `*_enc`, clear the plaintext column (empty string when the schema requires non-null), and never leave stale plaintext when only `*_enc` is supplied.
- **Reads (H4):** Strict by default in BOTH the Prisma middleware and the REST adapter (`decryptSensitiveFields`): `*_enc` only, plaintext-only rows read back null. Legacy plaintext fallback requires the explicit opt-in `ENCRYPTION_TRANSITIONAL=true` and is only acceptable during an active backfill window.

## Backfill script (do not run in CI)

The reviewed, **non-destructive** backfill lives at `scripts/encrypt-existing-data.mjs`.

| Flag | Purpose |
|------|---------|
| *(default)* | Dry run — counts rows that need backfill, prints no PHI |
| `--apply` | Encrypt legacy plaintext into `*_enc` and clear plaintext in batches |
| `--verify` | Confirm `*_enc` decrypts and plaintext columns are empty |
| `--apply --verify` | Apply then verify in one run |

**Prerequisites:** database backup, `DATABASE_URL`, `ENCRYPTION_KEY` (same as production), maintenance window.

**Production cutover:** strict mode is now the default, so deploying it
before the backfill blanks plaintext-only fields. Sequence: (1) set
`ENCRYPTION_TRANSITIONAL=true` in production, (2) deploy, (3) run
`--apply --verify`, (4) confirm zero plaintext-only rows, (5) remove the
env var. Read-only prod check on 2026-12-16 found plaintext-only values in
`users.name` (12), `users.phone` (10), `users.dateOfBirth` (10) and one
doctor profile (`licenseNumber`/`degreeType`/`medicalCouncil`); all other
encrypted pairs were zero. No live lab share / prescription invite /
family relation tokens were stored.

This script does **not** drop columns or run destructive migrations. Dropping plaintext columns is a separate batch after legal/ops sign-off.
