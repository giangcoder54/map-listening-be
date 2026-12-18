-- Inventory only: spelling matches are candidates, not proof of the saved sense.
BEGIN READ ONLY;
WITH saved AS (
    SELECT word, count(*) AS saves FROM user_words GROUP BY word
), candidates AS (
    SELECT e.norm, count(s.id) AS senses
    FROM lex_entries e JOIN saved w ON w.word = e.norm
    LEFT JOIN lex_senses s ON s.entry_id = e.id
    GROUP BY e.norm
)
SELECT CASE WHEN coalesce(c.senses, 0) = 0 THEN 'no_candidate'
            WHEN c.senses = 1 THEN 'one_candidate_unverified'
            ELSE 'multiple_candidates' END AS category,
       count(*) AS distinct_spellings, sum(w.saves) AS saves
FROM saved w LEFT JOIN candidates c ON c.norm = w.word
GROUP BY 1 ORDER BY 1;
ROLLBACK;
