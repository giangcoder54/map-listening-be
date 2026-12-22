# Load tests

A copy of the site limited like the production server (2 CPUs, about 1.5 GB for database, API, Redis, web and nginx),
filled with synthetic history, loaded from outside those CPUs. Needs the local stack running (its database is copied;
nothing in it is changed). Results and conclusions: `docs/performance-fix-plan.md` in the web repo.

```bash
bash database/tools/perf/sim.sh up                    # build the web image if missing, start, copy the local database
bash database/tools/perf/sim.sh sql seed_users.sql    # a new learner and a long-time learner
bash database/tools/perf/sim.sh config
bash database/tools/perf/sim.sh load features         # small history
bash database/tools/perf/sim.sh sql seed.sql -v users=5000 -v days=300
bash database/tools/perf/sim.sh sql seed_history.sql
bash database/tools/perf/sim.sh config
bash database/tools/perf/sim.sh load features         # large history: compare with the first run
bash database/tools/perf/sim.sh load mix 20,40,60,80,100,130,160 60
bash database/tools/perf/sim.sh down
```

- Change the API (rebuild the extension, then `sim.sh api`) or the web (`docker rmi gl-web-sim`, `sim.sh up`).
- `netlag.mjs`: a slow network in front of the copy, for timing pages in a browser:
  `docker run -d --name sim-lag --network gl-sim -p 127.0.0.1:8099:8099 -v <this folder>:/perf:ro --entrypoint node directus/directus:11.10.0 /perf/netlag.mjs 150 1600`
- `cpu.mjs`: compare CPU speed with the server. On each machine, from a folder holding the file:
  `docker run --rm --cpus 2 -v "$PWD/cpu.mjs:/cpu.mjs:ro" --entrypoint node directus/directus:11.10.0 /cpu.mjs`
  (this uses 2 CPUs for 20 seconds; on a busy server do it in a quiet hour).
- Compare two builds on the same machine in turn (`EXT=<folder> sim.sh api`): absolute rates swing from day to day.
- Not covered: the server's real disk, the other projects on it, Caddy, Cloudflare.

## Before and after a data change

`sim.sh core` starts only the database, Redis and the API, on a network with no way out. Personal data is removed from the
copy before the API starts (`scrub.sql`, also for `up`). `bench.mjs` then measures each request and what it costs the database.

```bash
bash database/tools/perf/sim.sh core
bash database/tools/perf/sim.sh sql seed_users.sql
bash database/tools/perf/sim.sh sql seed.sql -v users=2000 -v days=300
bash database/tools/perf/sim.sh sql seed_history.sql
bash database/tools/perf/sim.sh sql seed_normalize.sql    # Levels, a year of sessions, words by meaning
bash database/tools/perf/sim.sh config
bash database/tools/perf/sim.sh sql reset_plans.sql       # before every run: planning is measured once per learner
bash database/tools/perf/sim.sh bench 100
```

Run one bench at a time. Compare queries, rows and blocks first: they hardly change between runs, times do.

`sim.sh smoke smoke_transcript.mjs` checks over HTTP that the word, clip, Intensive and Extensive screens go through the shared lines. It writes to the copy: run it last. A test stopped by a timeout keeps running inside `sim-api` and spoils a bench: restart the API (`sim.sh api`) first.
