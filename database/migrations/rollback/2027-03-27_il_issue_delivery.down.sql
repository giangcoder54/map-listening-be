DO $$
BEGIN
    LOCK TABLE il_issues IN ACCESS EXCLUSIVE MODE;
    IF EXISTS (SELECT 1 FROM il_issues WHERE delivery IS NOT NULL) THEN
        RAISE EXCEPTION 'Reported Intensive delivery context must be retained';
    END IF;
    ALTER TABLE il_issues DROP COLUMN delivery;
END $$;
