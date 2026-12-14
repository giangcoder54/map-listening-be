-- The values already written stay: they are labels only.
DROP TRIGGER IF EXISTS learn_passages_label ON learn_passages;
DROP FUNCTION IF EXISTS learn_passage_label();
DROP FUNCTION IF EXISTS learn_passage_labels();
DROP FUNCTION IF EXISTS learn_video_wpm(uuid, integer, integer);
DROP FUNCTION IF EXISTS learn_video_accent(uuid);
