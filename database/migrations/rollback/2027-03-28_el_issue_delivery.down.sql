DO $$
BEGIN
    LOCK TABLE el_issues IN ACCESS EXCLUSIVE MODE;
    IF EXISTS (SELECT 1 FROM el_issues WHERE delivery IS NOT NULL) THEN
        RAISE EXCEPTION 'Reported Extensive delivery context must be retained';
    END IF;
    ALTER TABLE el_issues DROP COLUMN delivery;
END $$;
