-- One row per check: phase | code | what | n | goal at the end of the phase ('-' = a fact, no goal).
-- Read only, counts only. Run by quality.mjs. Add a check here when a phase finds a new kind of mistake.
WITH el_no_lines AS (
	SELECT l.id, jsonb_typeof(v.transcript) = 'array' AND v.transcript <> '[]'::jsonb AS has_words FROM el_lessons l JOIN source_videos v ON v.id = l.source_video_id
	WHERE l.status = 'published' AND NOT EXISTS (SELECT 1 FROM video_lines x WHERE x.source_video_id = l.source_video_id AND x.kind = 'sentence' AND x.start_ms < l.end_ms AND x.end_ms > l.start_ms)
), clip_words AS (
	SELECT c.id, clip_key(c.transcript) AS said, (SELECT string_agg(clip_key(v.text), '' ORDER BY x.sort) FROM listening_clip_lines x JOIN video_lines v ON v.id = x.line_id WHERE x.clip_id = c.id) AS lines
	FROM listening_clips c WHERE c.status = 'published' AND c.role IS NOT NULL
), vocab AS (
	SELECT 'el' AS src, id, lower(trim(term)) AS term FROM el_vocab UNION ALL SELECT 'il', id, lower(trim(term)) FROM il_vocab
), vocab_senses AS (
	SELECT v.src, v.id, count(DISTINCT e.id) AS entries, count(s.id) AS senses FROM vocab v LEFT JOIN lex_entries e ON e.norm = v.term LEFT JOIN lex_senses s ON s.entry_id = e.id GROUP BY 1, 2
), both_stop AS (
	SELECT i.id, i.source_id, i.state FROM learn_items i WHERE i.source = 'clip'
), known AS (
	SELECT k.user_id, k.entry_id, count(s.id) AS senses FROM lex_known k LEFT JOIN lex_senses s ON s.entry_id = k.entry_id GROUP BY 1, 2
)
SELECT * FROM (VALUES
	-- 1 transcript, subtitles, passages
	('1', 'T01', 'video không có dòng câu', (SELECT count(*) FROM source_videos v WHERE NOT EXISTS (SELECT 1 FROM video_lines l WHERE l.source_video_id = v.id AND l.kind = 'sentence')), '-'),
	('1', 'T02', 'bài Extensive đã phát hành có lời ở bản nhập nhưng chưa có dòng', (SELECT count(*) FROM el_no_lines WHERE has_words), '0'),
	('1B', 'T02b', 'bài Extensive đã phát hành không có lời thoại ở đâu cả (cần người làm transcript)', (SELECT count(*) FROM el_no_lines WHERE has_words IS NOT TRUE), '0'),
	('1', 'T03', 'clip đang phát hành không gắn dòng nào', (SELECT count(*) FROM listening_clips c WHERE c.status = 'published' AND c.role IS NOT NULL AND NOT EXISTS (SELECT 1 FROM listening_clip_lines x WHERE x.clip_id = c.id)), '0'),
	('1', 'T04', 'câu Intensive không gắn dòng', (SELECT count(*) FROM il_sentences WHERE line_id IS NULL), '0'),
	('1B', 'T05', 'clip đang phát hành có lời khác các dòng của nó', (SELECT count(*) FROM clip_words WHERE said IS DISTINCT FROM lines), '0'),
	('1', 'T06', 'câu đề thi (heard) không nằm trong dòng đã gắn', (SELECT count(*) FROM test_questions q WHERE q.heard IS NOT NULL AND NOT EXISTS (SELECT 1 FROM question_lines x WHERE x.source = 'test_question' AND x.source_id = q.id)), '0'),
	('1', 'T07', 'câu Intensive gắn dòng của video khác', (SELECT count(*) FROM il_sentences s JOIN il_lessons i ON i.id = s.lesson_id JOIN video_lines l ON l.id = s.line_id WHERE l.source_video_id <> i.source_video_id), '0'),
	('1', 'T08', 'dòng câu có mốc sai hoặc lời trống', (SELECT count(*) FROM video_lines WHERE kind = 'sentence' AND (end_ms <= start_ms OR start_ms < 0 OR trim(text) = '')), '0'),
	('1', 'T09', 'cặp dòng câu cùng video, cùng mốc đầu', (SELECT coalesce(sum(n - 1), 0) FROM (SELECT count(*) AS n FROM video_lines WHERE kind = 'sentence' GROUP BY source_video_id, start_ms HAVING count(*) > 1) x), '0'),
	('1', 'T10', 'clip có mốc sai (cuối không sau đầu)', (SELECT count(*) FROM listening_clips WHERE status = 'published' AND role IS NOT NULL AND end_ms <= start_ms), '0'),
	('1', 'T11', 'dòng phụ đề cách chỗ clip phát quá 4 giây', (SELECT count(*) FROM listening_clips c CROSS JOIN LATERAL clip_items(c.id) i JOIN listening_clip_lines x ON x.clip_id = c.id AND x.sort = i.sort JOIN video_lines v ON v.id = x.line_id WHERE c.status = 'published' AND c.role IS NOT NULL AND i.sort = 0 AND abs(v.start_ms - i.start_ms) > 4000), '0'),
	('1B', 'T12', 'dòng câu lặp lời của dòng khác trong bài Extensive đang phát hành (chồng giờ quá nửa, chưa có bản dịch)', (SELECT count(DISTINCT a.id) FROM el_lessons l JOIN video_lines a ON a.source_video_id = l.source_video_id AND a.kind = 'sentence' AND a.start_ms < l.end_ms AND a.end_ms > l.start_ms
		JOIN video_lines b ON b.source_video_id = a.source_video_id AND b.kind = 'sentence' AND b.id <> a.id AND b.start_ms < a.end_ms AND b.end_ms > a.start_ms
		WHERE l.status = 'published' AND NOT EXISTS (SELECT 1 FROM video_line_translations t WHERE t.line_id = a.id) AND EXISTS (SELECT 1 FROM video_line_translations t WHERE t.line_id = b.id)
			AND least(a.end_ms, b.end_ms) - greatest(a.start_ms, b.start_ms) > 0.4 * least(a.end_ms - a.start_ms, b.end_ms - b.start_ms)), '0'),
	('1', 'S05', 'clip còn cột giây hoặc dòng phụ đề ghi giây', (SELECT count(*) FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'listening_clips' AND column_name IN ('start_time', 'end_time')) + (SELECT count(*) FROM listening_clips WHERE jsonb_typeof(cues) = 'array' AND cues::text LIKE '%"start"%'), '0'),
	('1', 'S01', 'bảng, cột còn giữ bản sao lời hoặc phụ đề', (SELECT count(*) FROM information_schema.columns WHERE table_schema = 'public' AND ((table_name = 'il_sentences' AND column_name IN ('text', 'start_ms', 'end_ms', 'sub')) OR (table_name = 'lex_occurrences' AND column_name IN ('line_text', 'line_tr')) OR (table_name = 'el_line_subs' AND column_name = 'text'))), '0'),
	('1', 'S02', 'ví dụ của từ (clip riêng) không gắn dòng', (SELECT count(*) FROM lex_occurrences WHERE owner_type = 'word' AND source_video_id IS NOT NULL AND line_id IS NULL), '0'),
	('1', 'S04', 'bản dịch dòng đã cũ so với lời', (SELECT count(*) FROM video_line_translations t JOIN video_lines l ON l.id = t.line_id WHERE t.source_hash <> md5(l.text)), '-'),
	-- 2 lexicon
	('2', 'W01', 'nghĩa chưa ai duyệt', (SELECT count(*) FROM lex_senses WHERE NOT reviewed), '-'),
	('2', 'W02', 'mục từ chưa có CEFR', (SELECT count(*) FROM lex_entries WHERE cefr IS NULL), '-'),
	('2', 'W03', 'mục từ chưa có IPA Mỹ', (SELECT count(*) FROM lex_entries WHERE ipa_us IS NULL), '-'),
	('2', 'W04', 'mục từ không có nghĩa', (SELECT count(*) FROM lex_entries e WHERE NOT EXISTS (SELECT 1 FROM lex_senses s WHERE s.entry_id = e.id)), '-'),
	('2', 'W05', 'ví dụ trỏ nghĩa của mục từ khác', (SELECT count(*) FROM lex_occurrences o JOIN lex_senses s ON s.id = o.sense_id WHERE s.entry_id <> o.entry_id), '0'),
	('2', 'W06', 'ví dụ mất chủ (bài, câu, clip không còn)', (SELECT count(*) FROM lex_occurrences o WHERE (o.owner_type = 'el_lesson' AND NOT EXISTS (SELECT 1 FROM el_lessons x WHERE x.id = o.owner_id)) OR (o.owner_type = 'il_sentence' AND NOT EXISTS (SELECT 1 FROM il_sentences x WHERE x.id = o.owner_id)) OR (o.owner_type = 'll_clip' AND NOT EXISTS (SELECT 1 FROM listening_clips x WHERE x.id = o.owner_id))), '0'),
	('2', 'W07', 'từ của bài Extensive (el_vocab)', (SELECT count(*) FROM el_vocab), '0'),
	('2', 'W08', '  trong đó bài đã gắn sẵn đúng một nghĩa trong kho', (SELECT count(*) FROM (SELECT v.id FROM el_vocab v JOIN lex_occurrences o ON o.owner_type = 'el_lesson' AND o.owner_id = v.lesson_id AND o.sense_id IS NOT NULL JOIN lex_entries e ON e.id = o.entry_id AND e.norm = lower(trim(v.term)) GROUP BY v.id HAVING count(DISTINCT o.sense_id) = 1) x), '-'),
	('2', 'W09', '  trong đó không có trong kho', (SELECT count(*) FROM vocab_senses WHERE src = 'el' AND entries = 0), '-'),
	('2', 'W10', 'từ của bài Intensive (il_vocab)', (SELECT count(*) FROM il_vocab), '0'),
	('2', 'W11', '  trong đó khớp đúng một nghĩa', (SELECT count(*) FROM vocab_senses WHERE src = 'il' AND senses = 1), '-'),
	('2', 'W12', '  trong đó không có trong kho', (SELECT count(*) FROM vocab_senses WHERE src = 'il' AND entries = 0), '-'),
	('2', 'W13', 'từ vừa có trong kho vừa có trong từ điển rộng', (SELECT count(DISTINCT e.norm) FROM lex_entries e JOIN word_meanings m ON m.word = e.norm), '-'),
	('2', 'P01', 'cụm Phrase Lab chưa có trong kho', (SELECT count(*) FROM phrases p WHERE NOT EXISTS (SELECT 1 FROM lex_entries e WHERE e.norm = lower(p.text_normalized))), '0'),
	-- 3 questions and channels
	('3', 'Q01', 'câu trong learn_items mất nguồn', (SELECT count(*) FROM learn_items i WHERE (i.source = 'el_question' AND NOT EXISTS (SELECT 1 FROM el_questions x WHERE x.id = i.source_id)) OR (i.source = 'il_gist' AND NOT EXISTS (SELECT 1 FROM il_lessons x WHERE x.id = i.source_id)) OR (i.source = 'il_trap' AND NOT EXISTS (SELECT 1 FROM il_sentences x WHERE x.id = i.source_id)) OR (i.source = 'clip' AND NOT EXISTS (SELECT 1 FROM listening_clips x WHERE x.id = i.source_id)) OR (i.source = 'test_question' AND NOT EXISTS (SELECT 1 FROM test_questions x WHERE x.id = i.source_id))), '0'),
	('3', 'Q02', 'câu bẫy lấy chữ làm khóa', (SELECT count(*) FROM learn_items WHERE source = 'il_trap'), '-'),
	('3', 'Q03', 'câu Extensive chưa chỉ dòng chứa đáp án', (SELECT count(*) FROM el_questions q JOIN el_lessons l ON l.id = q.lesson_id WHERE l.status = 'published' AND NOT EXISTS (SELECT 1 FROM question_lines x WHERE x.source = 'el_question' AND x.source_id = q.id)), '0'),
	('3', 'Q04', 'clip dừng Hằng ngày bằng cờ riêng', (SELECT count(*) FROM daily_hidden_clips), '0'),
	('3', 'Q05', 'clip dừng ở Kho bằng cờ riêng', (SELECT count(*) FROM practice_hidden_clips), '0'),
	('3', 'Q06', 'câu clip bị dừng bằng state = retired', (SELECT count(*) FROM both_stop WHERE state = 'retired'), '-'),
	('3', 'Q07', 'video vừa dùng để thi vừa dùng để luyện', (SELECT count(*) FROM (SELECT video_id FROM video_content_pool_uses WHERE video_id IS NOT NULL GROUP BY 1 HAVING count(DISTINCT pool) > 1) x), '0'),
	('3', 'Q08', '  trong đó thuộc đề đầu vào đang phát hành', (SELECT count(DISTINCT x.v) FROM (SELECT coalesce(l.source_video_id, il.source_video_id) AS v FROM diag_forms f JOIN diag_items d ON d.form_id = f.id LEFT JOIN video_lines l ON l.id = d.line_id LEFT JOIN il_sentences s ON s.id = d.il_sentence_id LEFT JOIN il_lessons il ON il.id = s.lesson_id WHERE f.status = 'published' UNION SELECT passage_video_id FROM diag_forms WHERE status = 'published') x JOIN video_content_pool_uses u ON u.video_id = x.v AND u.pool = 'practice'), '0'),
	-- 4 delivered copies
	('4', 'D01', 'lượt Extensive đang mở chưa ghim nội dung', (SELECT count(*) FROM el_attempts a WHERE a.finished_at IS NULL AND NOT EXISTS (SELECT 1 FROM el_attempt_versions v WHERE v.attempt_id = a.id)), '0'),
	('4', 'D02', 'lượt Intensive đang mở chưa ghim nội dung', (SELECT count(*) FROM il_attempts a WHERE a.finished_at IS NULL AND NOT EXISTS (SELECT 1 FROM il_attempt_versions v WHERE v.attempt_id = a.id)), '0'),
	('4', 'D03', 'buổi đang mở chưa ghim nội dung', (SELECT count(*) FROM plan_sessions s WHERE s.status = 'active' AND NOT EXISTS (SELECT 1 FROM plan_session_content c WHERE c.session_id = s.id)), '0'),
	('4', 'D04', 'bài thi đang mở chưa ghim đề', (SELECT count(*) FROM test_attempts a WHERE a.submitted_at IS NULL AND NOT EXISTS (SELECT 1 FROM test_attempt_papers p WHERE p.attempt_id = a.id)), '0'),
	('4', 'R01', 'báo cáo còn trong review_issues', (SELECT count(*) FROM review_issues), '0'),
	-- 5 learner words and ability
	('5', 'U01', 'từ đã lưu chưa có nghĩa rõ (user_words chưa có sense_id)', (SELECT count(*) FROM user_words), '-'),
	('5', 'U02', 'lịch ôn thứ hai (learner_sense_reviews)', (SELECT count(*) FROM learner_sense_reviews), '0'),
	('5', 'U03', '  trong đó đã có thẻ FSRS', (SELECT count(*) FROM learner_sense_reviews WHERE fsrs_card IS NOT NULL), '-'),
	('5', 'U04', 'thẻ ôn từ mất từ', (SELECT count(*) FROM review_cards c WHERE c.kind = 'word' AND NOT EXISTS (SELECT 1 FROM user_words w WHERE w.id = c.ref_id)), '0'),
	('5', 'U05', 'từ tự khai đã biết, khóa theo mục từ (lex_known)', (SELECT count(*) FROM lex_known), '0'),
	('5', 'U06', '  trong đó mục từ có đúng một nghĩa', (SELECT count(*) FROM known WHERE senses = 1), '-'),
	('5', 'U07', 'từ lưu ở bảng cũ (user_lex, el_saved_words)', (SELECT (SELECT count(*) FROM user_lex) + (SELECT count(*) FROM el_saved_words)), '0'),
	('5', 'L01', 'người chỉ có Level ở el_levels', (SELECT count(*) FROM el_levels e WHERE NOT EXISTS (SELECT 1 FROM learner_profile p WHERE p.user_id = e.user_id AND p.level IS NOT NULL)), '0'),
	('5', 'L02', 'người còn kết quả xếp lớp cũ', (SELECT count(DISTINCT user_id) FROM placement_results), '0'),
	-- 6 quality
	('6', 'C01', 'câu đang luyện dựa trên dòng chưa người nào duyệt', (SELECT count(DISTINCT (q.source, q.source_id)) FROM question_lines q JOIN video_lines l ON l.id = q.line_id JOIN learn_items i ON i.source = q.source AND i.source_id = q.source_id AND i.active AND i.state IN ('practice', 'test') WHERE NOT l.verified), '-'),
	('6', 'C02', 'câu đang luyện chưa người nào duyệt', (SELECT count(*) FROM learn_items WHERE active AND state IN ('practice', 'test') AND NOT reviewed), '-'),
	('6', 'C03', 'câu có từ 10 lượt trả lời trở lên (đủ để xét độ khó)', (SELECT count(*) FROM learn_items WHERE uses >= 10), '-'),
	('6', 'C04', 'câu đã nghe duyệt âm', (SELECT count(*) FROM sound_checks), '-'),
	('6', 'C05', 'video chưa có chủ đề', (SELECT count(*) FROM source_videos v LEFT JOIN video_tags t ON t.source_video_id = v.id LEFT JOIN channel_tags c ON c.channel_name = v.channel_name WHERE effective_topic(t.topic, c.apply_all, c.topic, t.ai_topic) IS NULL), '-')
) AS q(phase, code, what, n, goal)
