-- Takes the added meanings back (their places and translations go with them); entries stay, without a level.
UPDATE lex_entries SET cefr = NULL WHERE kind IN ('phrase', 'phrasal_verb') AND source = 'claude';
