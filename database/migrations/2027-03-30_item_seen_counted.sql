-- A place can be met without being counted: a trial question, a hint, a review, a second try. Only the first independent
-- answer moves a skill (lib/level/ability.ts recordAnswers). Until now a first assisted look used the place up, so a
-- later independent answer was ignored. counted_at is when the place first counted; null = met, not counted yet.
ALTER TABLE learn_item_seen ADD COLUMN IF NOT EXISTS counted_at timestamptz;
-- Rows written before this were all treated as counted
UPDATE learn_item_seen SET counted_at = first_at WHERE counted_at IS NULL;
