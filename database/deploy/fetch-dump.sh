#!/usr/bin/env bash
# Step 1 of a deploy, on the dev machine: a fresh copy of the production database in D:\backup-server\<date>\db.dump.
# One ssh connection (one password prompt), nothing is left behind on the server.
#
#   bash database/deploy/fetch-dump.sh
#
# The server address: DEPLOY_HOST (root@1.2.3.4) or the first line of database/deploy/.server (not committed).
# Process: docs/deploy-process.md in the web repo.
set -euo pipefail
cd "$(dirname "$0")/../.."

HOST=${DEPLOY_HOST:-}
[ -z "$HOST" ] && [ -f database/deploy/.server ] && HOST=$(head -1 database/deploy/.server | tr -d '\r ')
[ -n "$HOST" ] || { echo "No server address: put root@<ip> in database/deploy/.server or set DEPLOY_HOST" >&2; exit 2; }

BACKUPS=${BACKUP_DIR:-/d/backup-server}
DIR="$BACKUPS/$(date +%F)"
[ -e "$DIR/db.dump" ] && DIR="$BACKUPS/$(date +%F-%H%M)"
mkdir -p "$DIR"
OUT="$DIR/db.dump"

echo "Dumping production into $OUT (about a minute) ..."
ssh "$HOST" "docker exec map-listening-db pg_dump -U postgres -Fc map-listening" > "$OUT"

size=$(wc -c < "$OUT")
[ "$size" -gt 1000000 ] || { echo "The dump is only $size bytes: something went wrong, not using it." >&2; rm -f "$OUT"; exit 1; }
items=$(MSYS_NO_PATHCONV=1 docker exec -i map-listening-db pg_restore -l < "$OUT" | grep -c . || true)
[ "$items" -gt 100 ] || { echo "pg_restore reads only $items entries: the dump is broken." >&2; exit 1; }
echo "OK: $OUT ($((size / 1048576)) MB, $items entries). Next: bash database/deploy/rehearse.sh --dump $OUT"
