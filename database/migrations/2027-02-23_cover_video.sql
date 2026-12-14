-- A question whose picture gives the answer away (words or numbers drawn on screen): the learner hears it with the
-- picture covered. Ticked in the admin (weekly-test questions). Safe to run again.
-- Rollback: rollback/2027-02-23_cover_video.down.sql
ALTER TABLE learn_items ADD COLUMN IF NOT EXISTS cover_video boolean NOT NULL DEFAULT false;
