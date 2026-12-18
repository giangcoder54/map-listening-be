ALTER TABLE el_issues
    ADD COLUMN delivery jsonb CHECK (jsonb_typeof(delivery) = 'object');
