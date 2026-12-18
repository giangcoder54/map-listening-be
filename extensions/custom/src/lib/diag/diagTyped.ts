/**
 * Typed answers on the listening test: the learner types the phrase that fills the blank. Graded with the same word
 * checker as Intensive (spelling slips pass, another real word does not), against the asked phrase and the right option.
 * Casual forms count both ways: "gonna" = "going to".
 */
import { bare, diffWords, isRight, tokens } from '../ilGrade';

/**
 * A whole sentence typed (mode 'full'): `right` = the phrase the question is about was heard, which is all that speaks
 * for a skill; `share` = the part of the sentence's words that are right, which is what it adds to the percent.
 */
export function typedWhole(sentence: string, target: string, typed: string | null | undefined): { right: boolean; share: number } {
	const d = diffWords(sentence, String(typed || ''));
	const all = tokens(sentence);
	const want = tokens(target);
	let from = -1;
	for (let i = 0; want.length && from < 0 && i + want.length <= all.length; i++) if (want.every((w, k) => all[i + k] === w)) from = i;
	const share = d.total ? d.right / d.total : 0;
	const right = from < 0 ? isRight(d) : d.words.slice(from, from + want.length).every((w) => !!w.name || w.status === 'ok' || w.status === 'typo');
	return { right: right && !!String(typed || '').trim(), share };
}

const EXPAND: [RegExp, string][] = [
	[/\bgonna\b/g, 'going to'], [/\bwanna\b/g, 'want to'], [/\bgotta\b/g, 'got to'], [/\bkinda\b/g, 'kind of'], [/\bsorta\b/g, 'sort of'],
	[/\blemme\b/g, 'let me'], [/\bgimme\b/g, 'give me'], [/\bdunno\b/g, "don't know"], [/\bgotcha\b/g, 'got you'], [/\blotta\b/g, 'lot of'],
	[/\boutta\b/g, 'out of'], [/\bcuz\b/g, 'because'], [/(^|\s)'em\b/g, '$1them'],
];
const expand = (s: string) => EXPAND.reduce((t, [re, to]) => t.replace(re, to), String(s || '').toLowerCase().replace(/[‘’ʼ`]/g, "'"));

/** True when what was typed is the phrase (or one of the accepted forms of it) */
export function typedRight(references: string[], typed: string | null | undefined): boolean {
	const t = String(typed || '').trim();
	if (!t) return false;
	const typedForms = [t, expand(t)];
	for (const ref of references) {
		if (!ref) continue;
		for (const r of [ref, expand(ref)]) for (const x of typedForms) if (isRight(diffWords(r, x))) return true;
	}
	return false;
}

/** The option text a typed answer is the same as ("I won to" typed = the distractor "I won to"), to say which rule it fell for */
export const sameAsOption = (typed: string | null | undefined, optionText: string) => tokens(optionText).map(bare).join(' ') === tokens(String(typed || '')).map(bare).join(' ');
