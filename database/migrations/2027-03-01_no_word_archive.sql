-- "My words" has no archive any more (a word is kept or removed): a word put aside earlier comes back to the list
-- and to review, with its progress. Data only, safe to run twice.
BEGIN;
UPDATE review_cards SET suspended_at = NULL WHERE kind = 'word' AND suspended_at IS NOT NULL;
COMMIT;
