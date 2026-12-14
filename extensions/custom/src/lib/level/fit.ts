/**
 * Questions that fit the learner (web docs/adaptive-practice-spec.md 3). Pure functions, no database.
 *
 * A question is picked so the learner has about `fit_target` chance to get it right, read with the same curve the
 * skills are scored with (ability.ts chance): p = 1 / (1 + e^-(θ - b)). The learner's θ is the one of the question's
 * own skill, so a learner good at one skill and weak at another gets harder questions in the first and easier in the
 * second. Questions are drawn by weighted random sampling (Efraimidis-Spirakis: key = -ln(u) / w, smallest first):
 * the closer to the target, the likelier, but a session is never the same ten questions.
 *
 * b of a question starts at its level's (level - 5) / 2 and moves after each first, unassisted answer, by a step that
 * shrinks as it gets more answers (nextB); it is trusted for picking once it has fit_item_trust answers.
 */
import { bOfLevel, chance, type LevelRules } from './ability';

type FitRules = Pick<LevelRules, 'fit_target' | 'fit_target_easy' | 'fit_target_hard' | 'fit_width' | 'fit_topic_boost' | 'fit_item_k0' | 'fit_item_half' | 'fit_item_trust' | 'fit_item_cap'>;

/** Chance of a right answer */
export const pOf = (theta: number, b: number) => chance(theta, b);

/** How much a question is wanted: 1 at the target, less the further its p is from it; a favourite topic counts more */
export function weightOf(p: number, target: number, favourite: boolean, r: FitRules) {
	const d = (p - target) / r.fit_width;
	return Math.exp(-d * d) * (favourite ? r.fit_topic_boost : 1);
}

/** Sort key of weighted random sampling without replacement: take the smallest first */
export const sampleKey = (weight: number, u = Math.random()) => (weight > 0 ? -Math.log(1 - u) / weight : Infinity);

/** Today's target from the right share of the last two sessions: easier after two hard ones, harder after two easy ones */
export function targetOf(shares: (number | null)[], r: FitRules) {
	if (shares.length < 2 || shares.some((x) => x == null)) return r.fit_target;
	if (shares.every((x) => x! < 0.6)) return r.fit_target_easy;
	if (shares.every((x) => x! > 0.9)) return r.fit_target_hard;
	return r.fit_target;
}

/** The b a question is picked by: its own once enough learners answered it, else its level's */
export const bForChoice = (item: { b: number; level: number; uses: number }, r: FitRules) =>
	Number(item.uses) >= r.fit_item_trust ? Number(item.b) : bOfLevel(Number(item.level));

/** A question's b after an answer: a step that shrinks with its answers, kept within fit_item_cap of its level's b */
export function nextB(item: { b: number; level: number; uses: number }, theta: number, right: boolean, r: FitRules) {
	const b = Number(item.b);
	const k = r.fit_item_k0 / (1 + Number(item.uses) / r.fit_item_half);
	const next = b - k * ((right ? 1 : 0) - pOf(theta, b));
	const home = bOfLevel(Number(item.level));
	return Math.min(home + r.fit_item_cap, Math.max(home - r.fit_item_cap, next));
}
