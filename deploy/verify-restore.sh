#!/usr/bin/env bash
set -euo pipefail
umask 077
cd "$(dirname "$0")"
: "${RESTIC_REPOSITORY:?Set the independent restic repository}"
: "${RESTIC_PASSWORD_FILE:?Set the restricted restic password file}"

snapshot="${1:-latest}"
case "$snapshot" in
  latest) ;;
  *[!0-9a-f]*|'') echo "Choose latest or a restic snapshot ID." >&2; exit 2 ;;
esac

restore_db="flowers_restore_$(date -u +%Y%m%d%H%M%S)"
archive_dir="$(mktemp -d)"
trap 'rm -f -- "$archive_dir/flowers.dump" && rmdir -- "$archive_dir"' EXIT
restic dump --tag flowers-postgres "$snapshot" /flowers.dump > "$archive_dir/flowers.dump"
test -s "$archive_dir/flowers.dump"

docker compose exec -T -e FLOWERS_RESTORE_DB="$restore_db" postgres sh -ec '
  [ "$FLOWERS_RESTORE_DB" != "$POSTGRES_DB" ]
  createdb -U "$POSTGRES_USER" "$FLOWERS_RESTORE_DB"
  pg_restore --exit-on-error --no-owner --no-privileges -U "$POSTGRES_USER" -d "$FLOWERS_RESTORE_DB"
' < "$archive_dir/flowers.dump"

docker compose exec -T -e FLOWERS_RESTORE_DB="$restore_db" postgres sh -ec '
  psql --set=ON_ERROR_STOP=1 -U "$POSTGRES_USER" -d "$FLOWERS_RESTORE_DB" -c "SELECT count(*) FROM product;"
'
printf 'Restore verified in isolated database %s\n' "$restore_db"
