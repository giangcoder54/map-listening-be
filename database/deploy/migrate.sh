#!/usr/bin/env bash
# Run the migrations of migration-order.txt that this database has not had yet, in that order,
# and write each one into schema_migrations (2027-01-22_schema_migrations.sql). Stops at the first error.
#
#   bash database/deploy/migrate.sh            run what is missing
#   bash database/deploy/migrate.sh --dry-run  only list what would run
#
# Run from anywhere on the machine that has the database container (server or local).
# DB_CONTAINER (default map-listening-db), DB_NAME (default map-listening) change the target.
set -euo pipefail
cd "$(dirname "$0")/../.."

DB_CONTAINER=${DB_CONTAINER:-map-listening-db}
DB_NAME=${DB_NAME:-map-listening}
DRY=0
[ "${1:-}" = "--dry-run" ] && DRY=1

psqlc() { docker exec -i -e PGOPTIONS=--client-min-messages=warning "$DB_CONTAINER" psql -v ON_ERROR_STOP=1 -qAt -U postgres -d "$DB_NAME" "$@"; }

# The table and its baseline first: safe to run again
[ "$DRY" = 1 ] || psqlc < database/migrations/2027-01-22_schema_migrations.sql >/dev/null
applied=$(psqlc -c "SELECT name FROM schema_migrations" 2>/dev/null || true)
# Dry run on a database without the table yet: count its baseline as applied
[ -n "$applied" ] || applied=$(grep -oE "'[0-9]{4}-[0-9]{2}-[0-9]{2}_[a-z0-9_]+\.sql'" database/migrations/2027-01-22_schema_migrations.sql | tr -d "'")

n=0
while IFS= read -r f || [ -n "$f" ]; do
	f=${f%$'\r'}
	[ -z "$f" ] && continue
	case "$f" in \#*) continue ;; esac
	if grep -qxF "$f" <<<"$applied"; then continue; fi
	n=$((n + 1))
	if [ "$DRY" = 1 ]; then echo "would run: $f"; continue; fi
	echo "-> $f"
	psqlc < "database/migrations/$f" >/dev/null
	psqlc -c "INSERT INTO schema_migrations (name, applied_by) VALUES ('$f', 'migrate.sh') ON CONFLICT (name) DO NOTHING" </dev/null
done < database/deploy/migration-order.txt

[ "$n" = 0 ] && echo "Nothing to run: every migration in migration-order.txt is applied." || echo "$n migration(s) $([ "$DRY" = 1 ] && echo 'waiting' || echo 'applied')."
