-- Limits of the public forms (sign-up, contact, error reports, suggestions, AI explanations), counted in the
-- database. They were kept in each API process's memory, so with two processes everyone got twice the limit.
-- Only a hash of "bucket:caller" is kept, and only until its window has passed. UNLOGGED: losing the counts in a
-- database crash is fine. Used by extensions/custom/src/lib/rateLimit.ts. Safe to run again.

BEGIN;

CREATE UNLOGGED TABLE IF NOT EXISTS rate_hits (
	key   uuid NOT NULL,
	until timestamptz NOT NULL
);
CREATE INDEX IF NOT EXISTS rate_hits_key ON rate_hits (key, until);
CREATE INDEX IF NOT EXISTS rate_hits_until ON rate_hits (until);

-- true when the caller already made max_calls in the last window_ms (this call is then not counted)
CREATE OR REPLACE FUNCTION rate_limited(caller text, max_calls integer, window_ms bigint) RETURNS boolean LANGUAGE plpgsql AS $$
DECLARE
	k uuid := md5(caller)::uuid;
BEGIN
	-- One caller at a time, across processes
	PERFORM pg_advisory_xact_lock(hashtext(caller));
	DELETE FROM rate_hits WHERE key = k AND until <= clock_timestamp();
	IF (SELECT count(*) FROM rate_hits WHERE key = k) >= max_calls THEN
		RETURN true;
	END IF;
	INSERT INTO rate_hits (key, until) VALUES (k, clock_timestamp() + window_ms * interval '1 millisecond');
	RETURN false;
END $$;

COMMIT;

-- Down: DROP FUNCTION rate_limited(text, integer, bigint); DROP TABLE rate_hits;
