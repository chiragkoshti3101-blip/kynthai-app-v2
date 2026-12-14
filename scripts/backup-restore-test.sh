#!/usr/bin/env bash
# Synthetic restore drill. No network listeners, external storage or project secrets.
set -euo pipefail
umask 077
script="$(cd "$(dirname "$0")" && pwd)/backup.sh"
root=$(mktemp -d /tmp/kynthai-drill.XXXXXXXX)
finish() {
  if [[ -f "$root/data/postmaster.pid" ]]; then
    pg_ctl -D "$root/data" -m immediate -w stop >/dev/null || return 1
  fi
  if [[ -d "$root/.gnupg" ]]; then
    GNUPGHOME="$root/.gnupg" gpgconf --kill gpg-agent || true
  fi
  rm -rf -- "$root"
}
trap finish EXIT
trap 'exit 1' HUP INT TERM
mkdir "$root/bin" "$root/copies"
# Ignore any PostgreSQL or cloud configuration inherited from the calling shell.
clean() { env -i PATH="$root/bin:$PATH" HOME="$root" LC_ALL=C "$@"; }
clean initdb -D "$root/data" --auth-local=trust --auth-host=reject -U fixture >/dev/null
clean pg_ctl -D "$root/data" -l "$root/postgres.log" -o "-k $root -h ''" -w start >/dev/null
query() { clean psql -h "$root" -U fixture -X -v ON_ERROR_STOP=1 "$@"; }
query -d postgres -c 'create database original;' -c 'create database recovered;' >/dev/null
query -d original -c 'create table fixture (id integer primary key, value text not null);' \
  -c "insert into fixture values (1, 'synthetic'), (2, 'synthetic-2');" >/dev/null
backup() {
  clean BACKUP_DIR="$root/copies" DATABASE_URL="postgresql:///original?user=fixture&host=$root&schema=public" \
    "$@" bash "$script"
}

backup
gzip -dc "$root"/copies/*.sql.gz | query -d recovered -1 >/dev/null
test "$(query -d recovered -Atc "select string_agg(value, ',' order by id) from fixture")" = "synthetic,synthetic-2"
echo 'PASS PostgreSQL dump, restore and synthetic row comparison'

# Verify that failures never appear as completed archives, even with partial SQL.
mkdir "$root/errors"
cat > "$root/bin/pg_dump" <<'STUB'
#!/usr/bin/env bash
echo 'partial output'
exit 1
STUB
chmod +x "$root/bin/pg_dump"
if backup BACKUP_DIR="$root/errors" 2>/dev/null; then exit 1; fi
test -z "$(ls -A "$root/errors")"
rm "$root/bin/pg_dump"
echo 'PASS failed export leaves no archive'

# Test encryption with a throwaway local identity. AWS is always a test double.
mkdir -m 700 "$root/.gnupg"
clean gpg --batch --pinentry-mode loopback --passphrase '' --quick-generate-key \
  'Synthetic backup drill <fixture@example.invalid>' rsa2048 encr 1d
cat > "$root/bin/aws" <<'STUB'
#!/usr/bin/env bash
set -eu
test "$1 $2" = 's3 cp'
test -s "$3"
[[ "$3" == *.sql.gz.gpg ]]
test "$4" = "s3://fixture/backups/$(basename "$3")"
echo 'recorded' > "$HOME/mock-upload"
STUB
chmod +x "$root/bin/aws"
if backup BACKUP_S3_BUCKET=fixture BACKUP_DIR="$root/errors" 2>/dev/null; then exit 1; fi
test -z "$(ls -A "$root/errors")"
test ! -e "$root/mock-upload"
backup GPG_KEY=fixture@example.invalid BACKUP_S3_BUCKET=fixture
test -s "$root/mock-upload"
clean gpg --batch --decrypt "$root"/copies/*.sql.gz.gpg | gzip -dc | grep 'synthetic-2' >/dev/null
echo 'PASS GPG round trip, encrypted upload path (mock AWS) and plaintext refusal'

# Exercise the actual scheduled entry point with a local socket, temporary key
# and the same fake upload command. No cloud credentials or real bucket.
mkdir -m 700 "$root/scheduled"
fingerprint=$(clean gpg --batch --with-colons --list-keys | awk -F: '$1 == "fpr" && !found { print $10; found=1 }')
scheduled() {
  clean BACKUP_DIR="$root/scheduled" BACKUP_S3_BUCKET=fixture GPG_KEY="$fingerprint" \
    BACKUP_DATABASE_URL="postgresql:///original?user=fixture&host=$root" \
    "$@" bash "$(dirname "$script")/backup-scheduled.sh"
}
if scheduled GPG_KEY='' >/dev/null 2>&1; then exit 1; fi
if scheduled BACKUP_S3_BUCKET='' >/dev/null 2>&1; then exit 1; fi
if scheduled BACKUP_DATABASE_URL='postgresql://example.invalid/db?sslmode=disable' >/dev/null 2>&1; then exit 1; fi
test -z "$(ls -A "$root/scheduled")"
rm "$root/mock-upload"
scheduled
test -s "$root/mock-upload"
test -s "$root/scheduled/last-success"
clean gpg --batch --decrypt "$root"/scheduled/*.sql.gz.gpg | gzip -dc | grep 'synthetic-2' >/dev/null
echo 'PASS scheduled backup guardrails, encrypted round trip and success marker'
