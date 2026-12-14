# Database export and recovery

The repository provides an on-demand export, a synthetic recovery drill and an optional daily timer for a dedicated backup host. The timer is inactive until installed and enabled. The last successful encrypted production export and recovery drill must be recorded separately by operations. Do not infer coverage from a passing build or from settings in an example environment file.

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

## Enable daily encrypted exports on a trusted Linux runner

The systemd units in `ops/backup` run at 02:15 UTC and catch up after downtime. Use a private host approved for production data. Never put database access, key material or production exports in the repository or Actions artifacts.

1. Create a dedicated unprivileged `kynthai-backup` user and group. Use a 0700 state directory at `/var/lib/kynthai-backup`, owned by that user. Install compatible PostgreSQL tools, Node, gzip, GnuPG and the AWS CLI. Set up a restricted workload identity with write access to the intended bucket prefix. Block public access and set retention independently.
2. Place only the verified **public** OpenPGP key in the service user's `/var/lib/kynthai-backup/gnupg` keyring. Establish trust after checking the full fingerprint independently. Keep the private decryption key offline.
3. Provision root-only `/etc/kynthai/backup.env` with `BACKUP_DATABASE_URL`, `BACKUP_S3_BUCKET`, `GPG_KEY` (full fingerprint) and `AWS_REGION`. Use a dedicated read-only role and a direct TLS connection with `sslmode=verify-full` and the correct CA. The scheduled entry point rejects missing configuration. Keep host credentials out of shell history.
4. Install the scripts and units from the reviewed release. Start a single export and verify the encrypted object and a successful isolated restore before enabling the timer.

```bash
install -D -m 0755 scripts/backup.sh /opt/kynthai-backup/backup.sh
install -D -m 0755 scripts/backup-scheduled.sh /opt/kynthai-backup/backup-scheduled.sh
install -m 0644 ops/backup/kynthai-backup.{service,timer} /etc/systemd/system/
systemctl daemon-reload
systemctl start kynthai-backup.service
```

After verification, use `systemctl enable --now kynthai-backup.timer` and check `systemctl list-timers kynthai-backup.timer`. Monitor failures and alert when the remote archive or `/var/lib/kynthai-backup/archives/last-success` is older than 26 hours. A local marker confirms upload completion only. Check restore ability regularly. Disable scheduling with `systemctl disable --now kynthai-backup.timer`.

## Legacy doctor name recovery

Use Node 22.18 or newer with the generated Prisma client. Set the intended database connection, current 64-digit hex encryption key and authenticated previous key through the trusted runner's secret manager. Keep old keys available until all affected data has been inventoried and recovered.

Run `node scripts/reencrypt-legacy.mjs --doctor-names-only --dry-run` first. Output is limited to counts. Exit status 2 flags unreadable or concurrently changed values. Do not guess a missing key or fill in an identity. A verified doctor can explicitly replace a missing display name from their own dashboard.

After verifying a protected restore point and the scope, use `--apply` in place of `--dry-run`. Each write checks the original ciphertext and the doctor relationship again. Repeat the dry run to confirm the result. The separate `--all-configured-fields` option covers only the script's allowlist and is outside a doctor-name repair.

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
