# Database export and recovery

The repository provides an on-demand export and a synthetic recovery drill. Neither one schedules a production backup. The last successful encrypted production export and recovery drill must be recorded separately by operations. Do not infer coverage from a passing build or from settings in an example environment file.

## Coverage and limits

- The script streams PostgreSQL SQL into gzip, with optional local OpenPGP encryption. It omits owner and grant statements. It does not capture cluster roles, infrastructure settings or project secrets.
- Supabase Storage objects need their own protected copies. Database metadata alone cannot recover document contents. Check [Supabase backup coverage](https://supabase.com/docs/guides/platform/backups).
- Retain application encryption key versions and the backup decryption key separately in approved secret storage. A successful SQL restore cannot recover encrypted values without the keys.
- The local retention default is 30 days. Remote retention, access control, encryption and recovery objectives require separate configuration and verification.

## Run a controlled export

Use a dedicated trusted runner with Node.js, Bash, gzip and a compatible PostgreSQL client. Supply settings through the runner's secret manager. The script does not source a local environment file.

1. Set `BACKUP_DATABASE_URL` to a direct PostgreSQL connection with transport verification. The fallbacks are `DIRECT_URL` and then `DATABASE_URL`. Use a role with read access to all required tables. Confirm the selected project before running.
2. Set `BACKUP_DIR` to a private directory on a protected volume outside the repository. Set `GPG_KEY` to the verified recipient fingerprint for real data. A local export without this key is compressed only. Reserve it for disposable fixtures.
3. For an approved remote archive, set `BACKUP_S3_BUCKET` and configure the AWS CLI with limited access. The legacy variable `S3_BUCKET` is also recognized. The general-purpose `AWS_S3_BUCKET` is ignored. Remote exports require encryption.
4. Run `bash scripts/backup.sh`. Check its exit code and confirm the expected artifact in the destination. A failed upload retains the encrypted local file. Only completed exports trigger local retention cleanup. Set `BACKUP_RETENTION_DAYS` to adjust the local period.
5. Use a monitored external scheduler for production. Alert on job failure or a missing recovery point. Keep real exports, passwords and decrypted output out of CI artifacts, issue trackers and logs.

## Verify recovery

For synthetic tests, run `bash scripts/backup-restore-test.sh` as a non-root user with PostgreSQL server and client tools, Node.js and GnuPG on the path. The test starts a private temporary cluster with TCP disabled, restores sample rows and checks failed exports, encryption and upload selection. The cloud destination is a local test double.

For a production restore exercise, select an approved restricted environment and a fresh empty target. Verify the archive source, integrity, target and trusted GPG identity before processing SQL. Provision matching extensions, roles and required platform services. Use an isolated target with external message delivery disabled. For an encrypted plain SQL archive, supply the recovery connection through a libpq service profile pointing only to that target.

```bash
set -euo pipefail
: "${RECOVERY_SERVICE:?Set an isolated recovery service}"
: "${ARCHIVE:?Select the verified .sql.gz.gpg archive}"
gpg --batch --decrypt "$ARCHIVE" | gzip -dc | \
  PGSERVICE="$RECOVERY_SERVICE" psql -X --no-password --single-transaction --set ON_ERROR_STOP=1
```

Reapply and verify the intended grants and policies before exposing the restored service. Compare schema versions, record counts and application-level consistency with the export. Verify a synthetic encrypted record, document retrieval from restored object storage and access separation. Record downtime, recovery point, evidence and failures. Do not switch production traffic as part of the drill.
