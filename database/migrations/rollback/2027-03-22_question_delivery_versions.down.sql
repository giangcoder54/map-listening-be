BEGIN;

LOCK TABLE plan_session_content, plan_session_question_versions, question_delivery_versions IN ACCESS EXCLUSIVE MODE;

-- Restore the app's previous snapshot shape before dropping references.
WITH issued AS (
    SELECT s.session_id, jsonb_object_agg(s.item_id::text, v.content) AS entries
    FROM plan_session_question_versions s
    JOIN question_delivery_versions v USING (item_id, version_hash)
    GROUP BY s.session_id
)
UPDATE plan_session_content p
SET content = jsonb_set(p.content, '{entries}', p.content->'entries' || issued.entries)
FROM issued
WHERE p.session_id = issued.session_id;

DROP TABLE plan_session_question_versions;
DROP TABLE question_delivery_versions;

COMMIT;
