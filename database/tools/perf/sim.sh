#!/usr/bin/env bash
# A copy of the site limited like the production server: database, API, Redis, web and nginx together on 2 CPUs and
# about 1.5 GB of memory, on their own Docker network, with their own random secrets. The load generator runs outside
# those 2 CPUs. See README.md.
#   sim.sh up      build the web image, start the stack, copy the local database into it
#   sim.sh core    the same without web and nginx, on a network with no way out: for bench.mjs
#   sim.sh load …  run load.mjs against it (see load.mjs)
#   sim.sh bench … run bench.mjs (cost of each request, for before / after comparisons)
#   sim.sh smoke f run a check script of this folder on the copy, e.g. smoke_transcript.mjs (it writes to the copy)
#   sim.sh sql f   run a SQL file on the copy (psql variables: sim.sh sql seed.sql -v users=5000)
#   sim.sh config  pick the lessons and learners load.mjs uses (after seeding)
#   sim.sh down    remove everything
set -euo pipefail
DIR="$(cd "$(dirname "$0")" && pwd)"
ROOT="$(cd "$DIR/../../.." && pwd)"
WEB_REPO="${WEB_REPO:-$ROOT/../MapListeningProject}"
host() { if command -v cygpath >/dev/null; then cygpath -w "$1"; else echo "$1"; fi; }
export MSYS_NO_PATHCONV=1
NET=gl-sim
CPUS="${CPUS:-0,1}"                      # the "server": these CPUs only
LOAD_CPUS="${LOAD_CPUS:-2-$(($(docker info --format '{{.NCPU}}') - 1))}"
SOURCE_DB="${SOURCE_DB:-map-listening-db}"   # the local database container that is copied
PG_IMAGE="$(docker inspect "$SOURCE_DB" --format '{{.Config.Image}}')"
NGINX_IMAGE="$(docker inspect map-listening-web --format '{{.Config.Image}}')"
API_IMAGE=directus/directus:11.10.0
# EXT=<folder> runs another build of the extensions (to compare old and new: EXT=… sim.sh api)
WEB_IMAGE="${WEB_IMAGE:-gl-web-sim}"
ENVF="$DIR/.sim.env"

limit() { echo "--cpuset-cpus=$CPUS --memory=$1 --memory-swap=$2 --network=$NET"; }
psql_sim() { docker exec -i sim-db psql -q -v ON_ERROR_STOP=1 -U sim -d perf "$@"; }

up() {
	local core="${1:-}"
	[ -f "$ENVF" ] || printf 'PGPASS=%s\nSECRET=%s\n' "$(openssl rand -hex 16)" "$(openssl rand -hex 24)" > "$ENVF"
	. "$ENVF"
	[ -n "$core" ] || docker image inspect "$WEB_IMAGE" >/dev/null 2>&1 || docker build -q -t "$WEB_IMAGE" "$(host "$WEB_REPO")"
	docker network inspect $NET >/dev/null 2>&1 || docker network create ${core:+--internal} $NET >/dev/null
	docker rm -f sim-db sim-redis sim-api sim-web sim-nginx >/dev/null 2>&1 || true
	# Same server settings as docker-compose.yml
	docker run -d --name sim-db $(limit 640m 960m) --shm-size=256m -e POSTGRES_USER=sim -e "POSTGRES_PASSWORD=$PGPASS" -e POSTGRES_DB=perf "$PG_IMAGE" \
		postgres -c shared_preload_libraries=pg_stat_statements -c log_min_duration_statement=500 -c log_parameter_max_length=0 >/dev/null
	docker run -d --name sim-redis $(limit 64m 96m) redis:8.2-alpine >/dev/null
	until docker exec sim-db pg_isready -q -h 127.0.0.1 -U sim -d perf; do read -t 2 <> <(:) || true; done
	echo "copying the database of $SOURCE_DB ..."
	docker exec "$SOURCE_DB" sh -c 'pg_dump -U "$POSTGRES_USER" -Fc -Z1 "$POSTGRES_DB"' | docker exec -i sim-db pg_restore --no-owner -U sim -d perf
	psql_sim < "$DIR/scrub.sql"
	psql_sim -c 'vacuum analyze'
	start_api
	[ -z "$core" ] || { echo "up: database, redis, api on CPUs $CPUS"; return 0; }
	docker run -d --name sim-web $(limit 256m 384m) -e NUXT_DIRECTUS_URL=http://sim-api:8055 "$WEB_IMAGE" >/dev/null
	docker run -d --name sim-nginx $(limit 32m 64m) -v "$(host "$DIR/nginx.conf"):/etc/nginx/conf.d/default.conf:ro" "$NGINX_IMAGE" >/dev/null
	echo "up: database, redis, api, web, nginx on CPUs $CPUS"
}

start_api() {
	. "$ENVF"
	docker rm -f sim-api >/dev/null 2>&1 || true
	# Rate limit off: all load comes from one address
	docker run -d --name sim-api $(limit 512m 768m) -v "$(host "${EXT:-$ROOT/extensions}"):/directus/extensions:ro" \
		-e DB_CLIENT=pg -e "DB_CONNECTION_STRING=postgres://sim:$PGPASS@sim-db:5432/perf" -e "SECRET=$SECRET" -e REDIS=redis://sim-redis:6379 \
		-e CACHE_ENABLED=true -e CACHE_AUTO_PURGE=true -e CACHE_STORE=redis -e SYNCHRONIZATION_STORE=redis -e CACHE_SCHEMA_FREEZE_ENABLED=true \
		-e RATE_LIMITER_ENABLED=false -e WEBSOCKETS_ENABLED=true -e "PM2_INSTANCES=${PM2_INSTANCES:-1}" -e TELEGRAM_BOT_TOKEN= -e IL_EXPLAIN_AI=off \
		"$API_IMAGE" >/dev/null
	for _ in $(seq 1 90); do
		docker exec sim-api node -e "fetch('http://127.0.0.1:8055/server/ping').then(r=>process.exit(r.ok?0:1),()=>process.exit(1))" 2>/dev/null && return 0
		read -t 2 <> <(:) || true
	done
	echo "the API did not start"; docker logs --tail 30 sim-api; return 1
}

config() { psql_sim -At < "$DIR/config.sql" > "$DIR/.sim.json"; echo "config: $(wc -c < "$DIR/.sim.json") bytes"; }

load() {
	. "$ENVF"
	docker run --rm --network=$NET --cpuset-cpus="$LOAD_CPUS" -e "SECRET=$SECRET" -v "$(host "$DIR"):/perf:ro" --entrypoint node "$API_IMAGE" /perf/load.mjs "$@"
}

bench() {
	. "$ENVF"
	docker run --rm --name sim-bench --network=$NET --cpuset-cpus="$LOAD_CPUS" -e "SECRET=$SECRET" -e "DB=postgres://sim:$PGPASS@sim-db:5432/perf" -v "$(host "$DIR"):/perf:ro" --entrypoint node "$API_IMAGE" /perf/${BENCH:-bench.mjs} "$@"
}

case "${1:-}" in
	up) up ;;
	core) up core ;;
	bench) shift; bench "$@" ;;
	smoke) BENCH="$2" bench ;;
	api) start_api ;;
	config) config ;;
	load) shift; load "$@" ;;
	sql) f="$2"; shift 2; psql_sim "$@" < "$DIR/$f" ;;
	down) docker rm -f sim-db sim-redis sim-api sim-web sim-nginx >/dev/null 2>&1 || true; docker network rm $NET >/dev/null 2>&1 || true; rm -f "$ENVF" "$DIR/.sim.json"; echo removed ;;
	*) sed -n 2,14p "$0" ;;
esac
