-- The team's answer to a learner's lesson feedback. Saving it sends a notice to the learner's bell.
ALTER TABLE listening_feedback ADD COLUMN IF NOT EXISTS reply text;
