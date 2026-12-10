-- Extensive: a lesson may show a part's questions and answers while it plays (the learner picks as
-- they listen, as in IELTS), checked only when the part ends. For lessons asking for small details
-- (Map: where things are). Off: questions appear after the part, as before.
ALTER TABLE el_lessons ADD COLUMN IF NOT EXISTS preview_questions boolean NOT NULL DEFAULT false;
