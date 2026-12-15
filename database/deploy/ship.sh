#!/usr/bin/env bash
# Step 3 of a deploy, ON THE SERVER (in tmux, so a dropped connection does not stop it):
#   backup -> API off -> code -> migrations (one transaction) -> content files -> API build + on -> web build -> version
#
#   tmux new -A -s deploy
#   cd ~/root/guidelingo/map-listening-be
#   bash database/deploy/ship.sh --branch refactor/phase-c --content ~/content-1215
#   options: --dry-run (print the steps, run nothing), --yes (do not ask), --schema-only (no content files)
#
# It stops at the first error and leaves the API OFF: nothing half-finished goes live. Then do not continue by
# hand: send the output to Claude. Rollback = restore the backup it printed (docs/deploy-process.md).
set -euo pipefail
cd "$(dirname "$0")/../.."
BACK=$(pwd)
WEB=${WEB_DIR:-$(cd .. && pwd)/map-listening}
DB_C=map-listening-db; API_C=map-listening-api

BRANCH=""; CONTENT=""; DRY=0; YES=0; SCHEMA_ONLY=0
while [ $# -gt 0 ]; do
	case "$1" in
		--branch) BRANCH=$2; shift 2 ;;
		--content) CONTENT=$2; shift 2 ;;
		--dry-run) DRY=1; shift ;;
		--yes) YES=1; shift ;;
		--schema-only) SCHEMA_ONLY=1; shift ;;
		*) echo "unknown option: $1" >&2; exit 2 ;;
	esac
done
[ -n "$BRANCH" ] || { echo "--branch <name> is required" >&2; exit 2; }
[ "$SCHEMA_ONLY" = 1 ] || [ -n "$CONTENT" ] || { echo "--content <folder with the 4 content-*.sql> or --schema-only is required" >&2; exit 2; }
FILES="content-sync content-lexicon content-learn-tests content-word-meanings"

STAMP=$(date +%F-%H%M)
BACKUP="$HOME/backup-before-$STAMP.dump"
LOG="$HOME/deploy-$STAMP.log"
[ "$DRY" = 1 ] || exec > >(tee "$LOG") 2>&1

STEP="start"
step() { STEP="$*"; printf '\n== %s\n' "$STEP"; }
run() { if [ "$DRY" = 1 ]; then echo "[dry-run] $*"; else eval "$@"; fi; }
on_error() {
	echo; echo "!!! STOPPED at: $STEP"
	echo "!!! The API stays OFF on purpose. Backup: $BACKUP   Log: $LOG"
	echo "!!! Do not run the next steps by hand. Send this output to Claude."
}
trap on_error ERR

if [ "$DRY" = 0 ]; then
	docker ps --format '{{.Names}}' | grep -qx "$DB_C" || { echo "container $DB_C is not running" >&2; exit 1; }
	[ -d "$WEB/.git" ] || { echo "web folder $WEB not found (set WEB_DIR)" >&2; exit 1; }
	if [ "$SCHEMA_ONLY" = 0 ]; then
		for f in $FILES; do [ -s "$CONTENT/$f.sql" ] || { echo "missing or empty: $CONTENT/$f.sql" >&2; exit 1; }; done
	fi
	[ -z "$(git status --porcelain --untracked-files=no)" ] || { echo "backend folder has local changes on the server:"; git status --short; echo "Fix that first (git stash)." >&2; exit 1; }
	echo "Server: backend $BACK, web $WEB, branch $BRANCH, content ${CONTENT:-none}"
	echo "This takes the site down (the API) for about 20-30 minutes."
	if [ "$YES" = 0 ]; then read -r -p 'Type DEPLOY to start: ' a; [ "$a" = DEPLOY ] || { echo cancelled; exit 1; }; fi
fi

step "1. backup of the database -> $BACKUP"
run "docker exec $DB_C pg_dump -U postgres -Fc map-listening > '$BACKUP'"
[ "$DRY" = 1 ] || { [ "$(wc -c < "$BACKUP")" -gt 1000000 ] || { echo "backup too small"; false; }; ls -lh "$BACKUP"; }

step "2. API off"
run "docker stop $API_C"

step "3. code: backend $BRANCH"
run "git fetch origin"
run "git checkout $BRANCH"
run "git pull --ff-only"

step "4. migrations (one transaction, all or nothing)"
run "bash database/deploy/migrate.sh --bundle"

if [ "$SCHEMA_ONLY" = 0 ]; then
	for f in $FILES; do
		step "5. content: $f (the first one is slow, no output for ~15 minutes is normal)"
		run "docker exec -i $DB_C psql -q -v ON_ERROR_STOP=1 -U postgres -d map-listening < '$CONTENT/$f.sql'"
	done
	step "5b. learn_index_sync()"
	run "docker exec $DB_C psql -U postgres -d map-listening -c 'SELECT learn_index_sync();'"
fi

step "6. API: build and start"
run "(cd extensions/custom && npm ci && npm run build)"
run "docker start $API_C"

step "7. web: build ($WEB)"
run "(cd '$WEB' && git checkout Dockerfile && git fetch origin && git checkout $BRANCH && git pull --ff-only && GIT_COMMIT=\$(git rev-parse --short HEAD) docker compose up -d --build)"

step "8. what production runs now"
run "sleep 20; curl -s https://guidelingo.com/version.json | head -c 700; echo"

trap - ERR
printf '\nDONE. Backup kept: %s\n' "$BACKUP"
cat <<'EOF'
Now, by hand:
  1. https://guidelingo.com/version.json: both commits are the ones you pushed, migrations.pending is empty, api.dirty is false.
  2. /admin/library -> listening test: publish the forms that should be live.
  3. Log in, do the listening test and one session. Look at the API log: docker logs --tail 50 map-listening-api
  4. Tell Claude: it tags both repos and writes the entry in DEPLOYS.md.
EOF
