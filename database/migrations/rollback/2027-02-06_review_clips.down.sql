DELETE FROM review_cards c USING listening_reviews r WHERE c.kind = 'clip' AND c.user_id = r.user_id AND c.ref_id = r.clip_id;
