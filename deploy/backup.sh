#!/usr/bin/env bash
set -euo pipefail
umask 077
cd "$(dirname "$0")"
: "${RESTIC_REPOSITORY:?Set the independent restic repository}"
: "${RESTIC_PASSWORD_FILE:?Set the restricted restic password file}"
archive_dir="$(mktemp -d)"
trap 'rm -f -- "$archive_dir/flowers.dump" && rmdir -- "$archive_dir"' EXIT
docker compose exec -T postgres sh -ec 'pg_dump --format=custom --no-owner --no-privileges -U "$POSTGRES_USER" "$POSTGRES_DB"' > "$archive_dir/flowers.dump"
test -s "$archive_dir/flowers.dump"
docker compose exec -T postgres pg_restore --list < "$archive_dir/flowers.dump" >/dev/null
(
  cd "$archive_dir"
  restic backup --tag flowers-postgres flowers.dump
)
restic forget --tag flowers-postgres --group-by host,tags --keep-daily 14 --keep-weekly 8

# Uploaded images (FLORIST_MEDIA_STORAGE=local) live in the compose "media" volume.
media_volume="$(docker volume ls --quiet --filter "label=com.docker.compose.volume=media" | head -n 1)"
if [ -n "$media_volume" ]; then
  media_path="$(docker volume inspect --format '{{ .Mountpoint }}' "$media_volume")"
  restic backup --tag flowers-media "$media_path"
  restic forget --tag flowers-media --group-by host,tags --keep-daily 14 --keep-weekly 8
fi
restic check
