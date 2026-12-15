#!/usr/bin/env bash
# Step 2 of a deploy, on the dev machine: the whole deploy on a COPY of production, nothing real is touched.
#   check -> restore the dump into its own database -> migrations (one transaction) -> content files -> word bank
#   -> learn_index_sync() -> a report: is any content missing, did any learner row disappear?
#
#   bash database/deploy/rehearse.sh --dump D:/backup-server/2026-12-15/db.dump
#   options: --db <name> (default rehearsal), --skip-check (do not run deploy_check.mjs)
#
# The content file takes about 15 minutes on a big release (see docs/deploy-process.md). Output also goes to
# database/deploy/rehearsal-<date>.log. Exit code 1 = do NOT deploy.
set -euo pipefail
cd "$(dirname "$0")/../.."
export MSYS_NO_PATHCONV=1

DUMP=""; DB=rehearsal; CHECK=1
while [ $# -gt 0 ]; do
	case "$1" in
		--dump) DUMP=$2; shift 2 ;;
		--db) DB=$2; shift 2 ;;
		--skip-check) CHECK=0; shift ;;
		*) echo "unknown option: $1" >&2; exit 2 ;;
	esac
done
[ -n "$DUMP" ] && [ -f "$DUMP" ] || { echo "--dump <file> is required (bash database/deploy/fetch-dump.sh makes one)" >&2; exit 2; }
[ "$DB" != "map-listening" ] || { echo "refusing to touch the working database" >&2; exit 2; }

LOG="database/deploy/rehearsal-$(date +%F).log"
exec > >(tee "$LOG") 2>&1

C=map-listening-db
psqlq() { docker exec -i "$C" psql -qAt -v ON_ERROR_STOP=1 -U postgres -d "$1"; }
step() { printf '\n== %s\n' "$*"; }
FAIL=0
bad() { echo "PROBLEM: $*"; FAIL=1; }

[ "$CHECK" = 0 ] || { step "1. check (tables, migrations, git)"; node database/tools/deploy_check.mjs; }

step "2. restore the dump into database $DB"
docker exec "$C" dropdb -U postgres --if-exists --force "$DB"
docker exec "$C" createdb -U postgres "$DB"
docker exec -i "$C" pg_restore --no-owner -U postgres -d "$DB" < "$DUMP"

# Row counts of learner tables before, content tables of local
kind() { grep -E "^[a-z0-9_]+ $1\$" database/deploy/tables.txt | cut -d' ' -f1; }
# name|rows of the listed tables that exist in that database (a table the migrations add later is simply not there yet)
counts_of() {
	local db=$1; shift
	local names; names=$(printf "'%s'," "$@"); names=${names%,}
	echo "select format('select %L, count(*) from %I', table_name, table_name) from information_schema.tables where table_schema = 'public' and table_name in ($names) \\gexec" | psqlq "$db" | LC_ALL=C sort
}
USERS=$(kind user); CONTENT="$(kind content) $(kind lexicon)"
counts_of "$DB" $USERS > /tmp/rh_users_before.txt
echo "learner tables counted: $(wc -l < /tmp/rh_users_before.txt)"

step "3. migrations in one transaction"
DB_NAME="$DB" bash database/deploy/migrate.sh --bundle

step "4. content files (made from local, compared with the dump)"
node database/tools/content_sync.mjs --base "$DUMP"
node database/tools/lexicon_sync.mjs --meanings

step "5. apply the files to the copy"
for f in content-sync content-lexicon content-learn-tests content-word-meanings; do
	docker cp "database/deploy/$f.sql" "$C:/tmp/rh_$f.sql"
	s=$(date +%s)
	docker exec "$C" psql -q -v ON_ERROR_STOP=1 -U postgres -d "$DB" -f "/tmp/rh_$f.sql" || { bad "$f failed on the copy"; break; }
	echo "$f: $(( $(date +%s) - s )) s"
done
echo "select learn_index_sync();" | psqlq "$DB" > /dev/null

step "6. report"
echo "-- learner tables must not lose rows"
counts_of "$DB" $USERS > /tmp/rh_users_after.txt
LC_ALL=C join -t'|' /tmp/rh_users_before.txt /tmp/rh_users_after.txt | awk -F'|' '$3 < $2 { print "LOST ROWS: " $1 " " $2 " -> " $3; r = 1 } END { exit r }' || bad "learner rows were lost"
echo "ok if nothing above"
echo "-- content tables: the copy must have every local row"
counts_of map-listening $CONTENT > /tmp/rh_local.txt
counts_of "$DB" $CONTENT > /tmp/rh_copy.txt
LC_ALL=C join -t'|' /tmp/rh_local.txt /tmp/rh_copy.txt | awk -F'|' '$3 < $2 { print "MISSING ON COPY: " $1 " local " $2 " copy " $3; r = 1 } $3 > $2 { print "info: " $1 " copy has " ($3 - $2) " more than local (older rows the server keeps)" } END { exit r }' || bad "content is missing on the copy"
echo "-- uploaded files (directus_files) that production does not have"
psqlq map-listening <<< "select id || '|' || coalesce(filename_disk, '') from directus_files order by 1" | sort > /tmp/rh_files_local.txt
psqlq "$DB" <<< "select id || '|' || coalesce(filename_disk, '') from directus_files order by 1" | sort > /tmp/rh_files_copy.txt
missing=$(comm -23 /tmp/rh_files_local.txt /tmp/rh_files_copy.txt | cut -d'|' -f2)
if [ -n "$missing" ]; then echo "WARN: these local uploads are not on production, copy them to uploads/ on the server:"; echo "$missing"; else echo "none"; fi
echo "-- sentence lines: pairs of lines over the same moment (local has the same number on purpose)"
q="select count(*) from video_lines a join video_lines b on b.source_video_id = a.source_video_id and b.kind = 'sentence' and b.id <> a.id and (a.start_ms + a.end_ms) / 2 >= b.start_ms and (a.start_ms + a.end_ms) / 2 < b.end_ms where a.kind = 'sentence'"
l=$(echo "$q" | psqlq map-listening); c=$(echo "$q" | psqlq "$DB")
echo "local $l, copy $c"; [ "$c" -le "$l" ] || bad "sentence lines doubled on the copy"
echo "-- tests of the listening test must be published after the deploy"
echo "select code || ' ' || status from diag_forms order by code" | psqlq "$DB" | tr '\n' ' '; echo

echo
if [ "$FAIL" = 0 ]; then echo "REHEARSAL PASSED. Next: copy the 4 content-*.sql files to the server and run database/deploy/ship.sh there (docs/deploy-process.md)."
else echo "REHEARSAL FAILED: do not deploy. Send $LOG to Claude."; exit 1; fi
