-- A rollback is safe only before any issued paper needs these frozen answers.
DO $$
BEGIN
    IF to_regclass('test_attempt_papers') IS NOT NULL
       AND EXISTS (SELECT 1 FROM test_attempt_papers) THEN
        RAISE EXCEPTION 'test_attempt_papers contains issued papers';
    END IF;
END $$;
DROP TABLE IF EXISTS test_attempt_papers;
