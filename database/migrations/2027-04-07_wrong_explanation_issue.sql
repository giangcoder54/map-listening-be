-- "Report a problem" takes one more reason: 'wrong_explanation' (the explanation is wrong or hard to understand).
-- Same list as QUESTION_ISSUES in extensions/custom/src/lib/issueDelivery.ts. review_issues is no longer written to.
-- Run before the backend that sends it. Rollback: rollback/2027-04-07_wrong_explanation_issue.down.sql
ALTER TABLE level_issues DROP CONSTRAINT IF EXISTS level_issues_issue_check;
ALTER TABLE level_issues ADD CONSTRAINT level_issues_issue_check CHECK (issue IN ('subtitle_off','wrong_answer','marked_wrong','wrong_explanation','video_issue','other'));
ALTER TABLE il_issues DROP CONSTRAINT IF EXISTS il_issues_issue_check;
ALTER TABLE il_issues ADD CONSTRAINT il_issues_issue_check CHECK (issue IN ('subtitle_off','wrong_answer','marked_wrong','wrong_explanation','video_issue','other'));
ALTER TABLE el_issues DROP CONSTRAINT IF EXISTS el_issues_issue_check;
ALTER TABLE el_issues ADD CONSTRAINT el_issues_issue_check CHECK (issue IN ('subtitle_off','wrong_answer','marked_wrong','wrong_explanation','video_issue','other'));
