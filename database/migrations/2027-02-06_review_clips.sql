-- The old clip review queue (listening_reviews, Leitner boxes) joins the one review queue, review_cards, as kind
-- 'clip' (docs/level-db-design.md 2.3). The old rows stay where they are; nothing writes them any more.
-- Safe to run again.
INSERT INTO review_cards (user_id, kind, ref_id, due, lapses, last_review, date_created, state, reps, stability, scheduled_days)
SELECT user_id, 'clip', clip_id, due_at, lapses, last_reviewed_at, date_created,
       CASE WHEN last_reviewed_at IS NULL THEN 0 ELSE 2 END, box,
       CASE WHEN last_reviewed_at IS NULL THEN 0 ELSE (ARRAY[1,3,7,14,30])[LEAST(box, 4) + 1] END,
       CASE WHEN last_reviewed_at IS NULL THEN 0 ELSE (ARRAY[1,3,7,14,30])[LEAST(box, 4) + 1] END
FROM listening_reviews
ON CONFLICT (user_id, kind, ref_id) DO NOTHING;
