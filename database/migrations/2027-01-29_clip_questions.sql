-- A clip asked as a listening question (hear the part, pick the answer; the transcript shows only
-- after). Used by the "Meaning" items of the practice bank (a speaker changes their mind).
-- The right answer is listening_clips.answer and the wrong ones listening_clips.choices (English,
-- like IELTS); only the question is written per language.
CREATE TABLE IF NOT EXISTS listening_clip_questions (
	clip_id  uuid NOT NULL REFERENCES listening_clips(id) ON DELETE CASCADE,
	lang     varchar(10) NOT NULL,
	question text NOT NULL,
	PRIMARY KEY (clip_id, lang)
);
