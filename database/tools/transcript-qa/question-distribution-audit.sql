BEGIN READ ONLY;

SELECT i.source, i.format, p.pool,
       count(*) FILTER (WHERE i.active) AS active_questions,
       count(*) FILTER (WHERE NOT i.active) AS inactive_questions,
       count(*) FILTER (WHERE i.skill_id IS NULL) AS missing_skill,
       count(*) FILTER (WHERE i.answer_hash IS NULL) AS missing_answer_hash
FROM learn_items i
JOIN learn_passages p ON p.id = i.passage_id
GROUP BY i.source, i.format, p.pool
ORDER BY i.source, i.format, p.pool;

WITH shared_passages AS (
    SELECT passage_id, count(*) AS questions
    FROM learn_items WHERE active
    GROUP BY passage_id HAVING count(*) > 1
)
SELECT count(*) AS shared_passages, coalesce(sum(questions), 0) AS linked_questions
FROM shared_passages;

SELECT count(*) AS hidden_clips,
       count(i.id) FILTER (WHERE i.active) AS still_active_in_index,
       count(i.id) FILTER (WHERE NOT i.active) AS inactive_in_index,
       count(*) FILTER (WHERE i.id IS NULL) AS absent_from_index
FROM practice_hidden_clips h
LEFT JOIN learn_items i ON i.source = 'clip' AND i.source_id = h.clip_id AND i.source_key = '';

ROLLBACK;
