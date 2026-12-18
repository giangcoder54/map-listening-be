DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM plan_session_content) THEN
        RAISE EXCEPTION 'plan_session_content contains issued content';
    END IF;
END $$;
DROP TABLE plan_session_content;
