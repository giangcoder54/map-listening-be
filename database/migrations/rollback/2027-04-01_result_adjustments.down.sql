-- The log is the only record of what was changed for learners: refuse to drop it once it holds rows.
DO $$
BEGIN
    IF to_regclass('result_adjustments') IS NOT NULL AND EXISTS (SELECT 1 FROM result_adjustments) THEN
        RAISE EXCEPTION 'result_adjustments holds adjustments already made; keep it';
    END IF;
    DROP TABLE IF EXISTS result_adjustments;
END $$;
