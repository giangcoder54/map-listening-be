# Production deploys (guidelingo.com)

**What runs now is not this file: it is https://guidelingo.com/version.json** (web commit, backend commit,
migrations applied and still pending). This file is the history and the procedure. Newest deploy first.

Each deploy also gets a git tag `prod-YYYY-MM-DD` on the commit that went up, in **both** repos
(web `MapListeningProject`, backend `map-listening-backend`). What is not on production yet:

```bash
git log --oneline $(git tag -l 'prod-*' | sort | tail -1)..HEAD
```

## How to deploy

**Current process, with scripts: `docs/deploy-process.md` in the web repo** (check, fetch-dump.sh, rehearse.sh, ship.sh). The list below is the older manual version.

1. Commit and push both repos. Locally: `bash database/deploy/migrate.sh --dry-run` lists the migrations the deploy will run.
2. Server: dump the database first, copy it to `D:\backup-server\<date>\db.dump` on the dev machine.
   `docker exec map-listening-db pg_dump -U postgres -Fc map-listening > ~/backup-$(date +%F).dump`
3. Backend (`~/root/guidelingo/map-listening-be`): `git pull`, then the schema as ONE transaction (all or nothing):
   `bash database/deploy/migrate.sh --bundle` (`--bundle --dry-run` only writes `release-<date>.sql`; plain `migrate.sh` runs file by file).
   Then `cd extensions/custom && npm ci && npm run build && docker restart map-listening-api`.
4. Content made locally, run in this order (each file is one transaction and safe to run twice; the big ones are generated, not committed, copy them to the server):
   a. `node database/tools/content_sync.mjs --base <dump of what the server has> [--server <fresh dump>]` -> `database/deploy/content-sync.sql` (lessons, clips, videos, test questions). Ids are carried as they are.
   b. `node database/tools/lexicon_sync.mjs [--meanings]` -> `content-lexicon.sql` (word bank), `content-learn-tests.sql` (items of test questions), `content-word-meanings.sql` (148k rows). Matched by natural key, never by id. Needs a. first.
   c. On the server: `psql ... < content-sync.sql`, then `content-lexicon.sql`, `content-learn-tests.sql`, `content-word-meanings.sql`, then `SELECT learn_index_sync();` (the API hook also runs it on a schedule).
   Rehearse the whole chain on a restored dump first (2026-12-12: 12-03 dump + 12-04 content + this chain: every content count matched local).
5. Web (`~/root/guidelingo/map-listening`):
   `git checkout Dockerfile && git pull && GIT_COMMIT=$(git rev-parse --short HEAD) docker compose up -d --build`
6. Check https://guidelingo.com/version.json: both commits are the ones pushed, `migrations.pending` is empty,
   `api.dirty` is false.
7. Tag both repos and push the tags: `git tag -a prod-YYYY-MM-DD -m "<one line>" && git push origin prod-YYYY-MM-DD`.
8. Add an entry below.

## Log

### 2026-12-15
- Backend `b5f4629`, web `efe8e62` (both `refactor/phase-c`). Tags `prod-2026-12-15`. Checked at /version.json: pending none, not dirty, 73 migrations applied.
- Migrations: 46 files in one transaction (`2027-01-23_diagnostic.sql` to `2027-03-06_lex_occurrence_line.sql`), by `ship.sh`.
- Data: `content-sync.sql` (base `D:\backup-server\2026-12-14\db.dump`, 29 MB), `content-lexicon.sql`, `content-learn-tests.sql`, `content-word-meanings.sql`, `learn_index_sync()`. First deploy with the scripts of docs/deploy-process.md (deploy_check, fetch-dump, rehearse, ship). Counts after: el_lessons 245, test_questions 1336, question_lines 5022, lex_entries 8667, video_lines 36506, users 62 (as before).
- Server backup before: `~/backup-before-2026-12-15-0900.dump`. The content step took about 1 minute on the server (about 14 minutes in Docker on the dev machine).
- To do after: publish the listening test forms in /admin/library (they arrive as drafts). 17 tables are still `undecided` in tables.txt; `el_spare_questions` differs (local 703, server 682). Speed up content_sync (bulk writes) and stop it running the file twice itself.

### 2026-12-04
- Backend `6c168b9`, web `7e4f70d` (both `feature/rule-flow`). Tags `prod-2026-12-04`. Checked at /version.json: pending none, not dirty.
- Migrations: `2027-01-21_free_beta.sql`, `2027-01-22_schema_migrations.sql` (first run of migrate.sh: baseline up to 2027-01-20).
- Data: `content-sync.sql` (base `D:\backup-server\2026-12-03\db.dump`): 12 videos, 1221 lines, 14 Extensive (13 new + Tony Stark re-cut), 3 Intensive, all drafts. Ran clean, no warnings.
- Free beta switch shipped OFF; turned on from /admin/gems.
- Server backup before the deploy: `~/backup-2026-12-04.dump` on the server.

### 2026-12-01
- Backend `58b7729`, web `554ec03` (both `feature/rule-flow`). Tags `prod-2026-12-01`.
- Migrations: everything in `migration-order.txt` up to `2027-01-20_burned_subs.sql`.
- Data: `content-sync.sql` + `content-sync-roar.sql` run.
- Server dump of that morning: `D:\backup-server\2026-12-01-0718\db.dump` (base of the next content sync).
- Server `.env` uses LiveKit Cloud (no self-hosted livekit service).
- 2026-12-03: the local database was replaced by the server dump `D:\backup-server\2026-12-03\db.dump`.

### 2026-11-24
- Database replaced by local content merged with the real server users. Commits not recorded.
- Files: `D:\backup-server\2026-11-24-0812\` (server as pulled), `to-upload\db-merged.dump` + `cleanup-test-data.sql` (what went up).
- The web `Dockerfile` on the server was edited by hand: `git checkout Dockerfile` before every pull.
