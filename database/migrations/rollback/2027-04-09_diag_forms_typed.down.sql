-- Removes the new listening tests that nobody has taken yet; one with results is hidden instead. The videos and lines stay (content).
UPDATE diag_forms SET status = 'archived' WHERE code IN ('N2','E2','A2','C2');
DELETE FROM diag_forms f WHERE f.code IN ('N2','E2','A2','C2') AND NOT EXISTS (SELECT 1 FROM diag_attempts a WHERE a.form_id = f.id);
