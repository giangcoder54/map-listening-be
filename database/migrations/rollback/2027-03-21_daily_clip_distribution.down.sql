BEGIN;

LOCK TABLE listening_clips IN EXCLUSIVE MODE;
LOCK TABLE practice_hidden_clips, daily_hidden_clips IN SHARE ROW EXCLUSIVE MODE;
DO $$
DECLARE
    definition text := pg_get_functiondef('public.learn_index_sync()'::regprocedure);
    marker text := '/* distribution is applied at selection */';
BEGIN
    IF EXISTS (
        SELECT 1 FROM practice_hidden_clips b
        FULL JOIN daily_hidden_clips d USING (clip_id)
        WHERE b.clip_id IS NULL OR d.clip_id IS NULL
    ) THEN
        RAISE EXCEPTION 'Cannot collapse different practice bank and daily clip settings';
    END IF;
    IF strpos(definition, marker) = 0 THEN
        RAISE EXCEPTION 'Unexpected learn_index_sync definition';
    END IF;
    EXECUTE replace(definition, marker, 'AND NOT EXISTS (SELECT 1 FROM practice_hidden_clips h WHERE h.clip_id = c.id)');
END $$;

DROP VIEW daily_learn_items;
DROP TABLE daily_hidden_clips;
SELECT learn_index_sync();

COMMIT;
