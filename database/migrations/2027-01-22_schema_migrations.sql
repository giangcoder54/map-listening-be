-- Which migrations a database has had (database/deploy/migrate.sh writes a row after each file it runs).
-- Read by GET /v1/version (applied / pending). Safe to run again.
--
-- Baseline: every file of migration-order.txt up to 2027-01-20 ran on production in the 2026-12-01 deploy
-- (local was loaded from the production dump of 2026-12-03), so they are marked as applied here.

CREATE TABLE IF NOT EXISTS schema_migrations (
	name        text PRIMARY KEY,
	applied_at  timestamptz NOT NULL DEFAULT now(),
	applied_by  text
);

INSERT INTO schema_migrations (name, applied_at, applied_by) VALUES
	('2026-11-13_heard_from.sql', '2026-12-01', 'baseline'),
	('2026-12-29_gems_polar.sql', '2026-12-01', 'baseline'),
	('2026-12-30_review_quotes.sql', '2026-12-01', 'baseline'),
	('2026-12-31_chest_odds_silver_gold.sql', '2026-12-01', 'baseline'),
	('2026-12-31_review_card_add_fix.sql', '2026-12-01', 'baseline'),
	('2027-01-01_intensive_vocab.sql', '2026-12-01', 'baseline'),
	('2027-01-02_remove_premium.sql', '2026-12-01', 'baseline'),
	('2027-01-03_chest_odds_platinum.sql', '2026-12-01', 'baseline'),
	('2027-01-04_intensive_parts.sql', '2026-12-01', 'baseline'),
	('2027-01-05_coop_voice_limit.sql', '2026-12-01', 'baseline'),
	('2027-01-05_match_misses.sql', '2026-12-01', 'baseline'),
	('2027-01-06_coop_intensive.sql', '2026-12-01', 'baseline'),
	('2027-01-08_shared_lines.sql', '2026-12-01', 'baseline'),
	('2027-01-09_shared_lines_el.sql', '2026-12-01', 'baseline'),
	('2027-01-10_shared_subs.sql', '2026-12-01', 'baseline'),
	('2027-01-11_shared_lines_cuts.sql', '2026-12-01', 'baseline'),
	('2027-01-12_shared_lines_ids.sql', '2026-12-01', 'baseline'),
	('2027-01-13_query_stats.sql', '2026-12-01', 'baseline'),
	('2027-01-14_lesson_plays.sql', '2026-12-01', 'baseline'),
	('2027-01-15_word_clip_picks.sql', '2026-12-01', 'baseline'),
	('2027-01-16_dashboard_stats.sql', '2026-12-01', 'baseline'),
	('2027-01-17_rate_hits.sql', '2026-12-01', 'baseline'),
	('2027-01-18_lesson_starts.sql', '2026-12-01', 'baseline'),
	('2027-01-19_il_clip_picks.sql', '2026-12-01', 'baseline'),
	('2027-01-20_burned_subs.sql', '2026-12-01', 'baseline'),
	('2027-01-22_schema_migrations.sql', now(), 'self')
ON CONFLICT (name) DO NOTHING;
