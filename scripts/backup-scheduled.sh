#!/usr/bin/env bash
# Scheduled runs require a specific protected destination and key.
set -euo pipefail
umask 077
: "${BACKUP_DATABASE_URL:?Missing a dedicated backup database connection}"
: "${BACKUP_DIR:?Missing private archive directory}"
: "${BACKUP_S3_BUCKET:?Missing dedicated backup bucket}"
: "${GPG_KEY:?Missing trusted recipient fingerprint}"
[[ "$BACKUP_DIR" == /* && "$BACKUP_DIR" != / && ! -L "$BACKUP_DIR" ]] || exit 1
[[ "$BACKUP_S3_BUCKET" =~ ^[a-z0-9][a-z0-9.-]{1,61}[a-z0-9]$ ]] || exit 1
[[ "$GPG_KEY" =~ ^[0-9a-fA-F]{40}$ || "$GPG_KEY" =~ ^[0-9a-fA-F]{64}$ ]] || exit 1
for cmd in pg_dump gpg node gzip aws; do command -v "$cmd" >/dev/null; done

# Use a Unix socket on a trusted host or verify the remote hostname and CA.
node <<'NODE'
try {
  const url = new URL(process.env.BACKUP_DATABASE_URL)
  if (!['postgres:', 'postgresql:'].includes(url.protocol)) throw new Error()
  const socket = !url.hostname && url.searchParams.get('host')?.startsWith('/')
  if (url.searchParams.has('service') || url.searchParams.has('hostaddr') ||
      (!socket && (!url.hostname || url.searchParams.has('host') ||
      url.searchParams.getAll('sslmode').length !== 1 || url.searchParams.get('sslmode') !== 'verify-full'))) throw new Error()
} catch {
  console.error('[backup] Expected a local socket or a verified TLS connection.')
  process.exit(1)
}
NODE
gpg --batch --list-keys "$GPG_KEY" >/dev/null 2>&1
mkdir -p -- "$BACKUP_DIR"
[[ -O "$BACKUP_DIR" && "$(stat -c '%a' "$BACKUP_DIR")" == '700' ]] || exit 1
export PGOPTIONS='-c default_transaction_read_only=on'
# Provider errors can include connection strings and SQL. Keep them out of logs.
if ! bash "$(dirname "$0")/backup.sh" >/dev/null 2>&1; then
  echo '[backup] Encrypted export or upload failed.' >&2
  exit 1
fi
date -u +%FT%TZ > "$BACKUP_DIR/.last-success.tmp"
mv -f -- "$BACKUP_DIR/.last-success.tmp" "$BACKUP_DIR/last-success"
echo '[backup] Encrypted database upload completed.'
