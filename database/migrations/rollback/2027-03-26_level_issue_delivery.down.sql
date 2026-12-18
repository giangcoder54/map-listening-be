DO $$
BEGIN
    LOCK TABLE level_issues IN ACCESS EXCLUSIVE MODE;
    IF EXISTS (SELECT 1 FROM level_issues WHERE delivery IS NOT NULL) THEN
        RAISE EXCEPTION 'Reported question delivery context must be retained';
    END IF;
    ALTER TABLE level_issues DROP COLUMN delivery;
END $$;
