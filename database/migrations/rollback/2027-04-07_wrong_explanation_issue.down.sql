-- The reports stay, as 'other'; their comment is kept.
UPDATE level_issues SET issue = 'other' WHERE issue = 'wrong_explanation';
UPDATE il_issues SET issue = 'other' WHERE issue = 'wrong_explanation';
UPDATE el_issues SET issue = 'other' WHERE issue = 'wrong_explanation';
ALTER TABLE level_issues DROP CONSTRAINT IF EXISTS level_issues_issue_check;
ALTER TABLE level_issues ADD CONSTRAINT level_issues_issue_check CHECK (issue IN ('subtitle_off','wrong_answer','marked_wrong','video_issue','other'));
ALTER TABLE il_issues DROP CONSTRAINT IF EXISTS il_issues_issue_check;
ALTER TABLE il_issues ADD CONSTRAINT il_issues_issue_check CHECK (issue IN ('subtitle_off','wrong_answer','marked_wrong','video_issue','other'));
ALTER TABLE el_issues DROP CONSTRAINT IF EXISTS el_issues_issue_check;
ALTER TABLE el_issues ADD CONSTRAINT el_issues_issue_check CHECK (issue IN ('subtitle_off','wrong_answer','marked_wrong','video_issue','other'));
