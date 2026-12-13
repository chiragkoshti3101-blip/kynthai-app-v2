#!/usr/bin/env bash
# Export to a private directory. Configure credentials in the job environment.
# See docs/DATABASE_BACKUP.md for prerequisites and the restore drill.
set -euo pipefail
umask 077

BACKUP_DIR="${BACKUP_DIR:-./backups}"
RETENTION_DAYS="${BACKUP_RETENTION_DAYS:-30}"
DATABASE_URL="${BACKUP_DATABASE_URL:-${DIRECT_URL:-${DATABASE_URL:-}}}"
# Never treat a general-purpose application bucket as a database archive.
DESTINATION="${BACKUP_S3_BUCKET:-${S3_BUCKET:-}}"
if [[ -z "$DATABASE_URL" || ! "$RETENTION_DAYS" =~ ^[1-9][0-9]*$ ]]; then
  echo '[backup] Set a database connection and positive retention days.' >&2
  exit 1
fi
if [[ -n "$DESTINATION" && -z "${GPG_KEY:-}" ]]; then
  echo '[backup] Remote archives require a trusted GPG_KEY.' >&2
  exit 1
fi

mkdir -p -- "$BACKUP_DIR"
stage=$(mktemp -d "$BACKUP_DIR/.kynthai-backup.XXXXXXXX")
trap 'rm -rf -- "$stage"' EXIT
trap 'exit 1' HUP INT TERM
filename="kynthai_backup_$(date -u +%Y%m%dT%H%M%SZ).sql.gz"
if [[ -n "${GPG_KEY:-}" ]]; then filename="$filename.gpg"; fi

dump_sql() {
  # Preserve libpq TLS options. Strip Prisma-only options and keep the
  # password out of command-line arguments and error output.
  DATABASE_URL="$DATABASE_URL" node <<'NODE'
const { spawnSync } = require('node:child_process');
let url;
try {
  url = new URL(process.env.DATABASE_URL);
  if (!['postgres:', 'postgresql:'].includes(url.protocol)) throw new Error();
  for (const key of ['schema', 'pgbouncer', 'connection_limit', 'pool_timeout',
    'statement_cache_size', 'socket_timeout']) url.searchParams.delete(key);
  const password = url.searchParams.get('password') ?? decodeURIComponent(url.password);
  if (password) process.env.PGPASSWORD = password;
  url.password = '';
  url.searchParams.delete('password');
} catch {
  console.error('[backup] Expected a PostgreSQL connection URL.');
  process.exit(1);
}
const dump = spawnSync('pg_dump', [
  '--no-password', '--format=plain', '--no-owner', '--no-acl', '--dbname', url.href
], { stdio: ['ignore', 'inherit', 'inherit'] });
if (dump.status !== 0) {
  console.error('[backup] pg_dump failed. No archive was published.');
  process.exit(1);
}
NODE
}

# Only SQL goes to gzip. A failed stage cannot publish a partial archive.
if [[ -n "${GPG_KEY:-}" ]]; then
  dump_sql | gzip -c | gpg --batch --encrypt --recipient "$GPG_KEY" --output "$stage/archive"
else
  dump_sql | gzip -c > "$stage/archive"
  gzip -t "$stage/archive"
fi
test -s "$stage/archive"
# The temporary file is on the same volume. Never replace a prior export.
ln "$stage/archive" "$BACKUP_DIR/$filename"
echo "[backup] Local archive created: $filename"

if [[ -n "$DESTINATION" ]]; then
  export AWS_DEFAULT_REGION="${AWS_REGION:-${AWS_DEFAULT_REGION:-us-east-1}}"
  aws s3 cp "$BACKUP_DIR/$filename" "s3://$DESTINATION/backups/$filename" --only-show-errors
  echo '[backup] Encrypted archive uploaded.'
fi

# Retain older copies on any failure, including a remote upload failure.
find "$BACKUP_DIR" -type f \( -name 'kynthai_backup_*.sql.gz' -o -name 'kynthai_backup_*.sql.gz.gpg' \) \
  -mtime "+$RETENTION_DAYS" -delete
echo '[backup] Done.'
