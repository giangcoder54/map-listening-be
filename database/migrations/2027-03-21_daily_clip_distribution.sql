BEGIN;

LOCK TABLE practice_hidden_clips IN SHARE ROW EXCLUSIVE MODE;
CREATE TABLE daily_hidden_clips (
    clip_id uuid PRIMARY KEY REFERENCES listening_clips(id) ON DELETE CASCADE
);

INSERT INTO daily_hidden_clips (clip_id)
SELECT clip_id FROM practice_hidden_clips;

-- The shared index tracks source availability. Channel restrictions apply when selecting a new session.
DO $$
DECLARE
    definition text := pg_get_functiondef('public.learn_index_sync()'::regprocedure);
    bank_filter text := 'AND NOT EXISTS (SELECT 1 FROM practice_hidden_clips h WHERE h.clip_id = c.id)';
BEGIN
    IF strpos(definition, bank_filter) = 0 THEN
        RAISE EXCEPTION 'Unexpected learn_index_sync definition';
    END IF;
    EXECUTE replace(definition, bank_filter, '/* distribution is applied at selection */');
END $$;

CREATE VIEW daily_learn_items AS
SELECT i.*
FROM learn_items i
WHERE i.source <> 'clip'
   OR NOT EXISTS (SELECT 1 FROM daily_hidden_clips h WHERE h.clip_id = i.source_id);

COMMIT;
