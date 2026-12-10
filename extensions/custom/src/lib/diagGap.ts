/** The sentence with the asked phrase cut out: { before, after }, so the learner sees where the options go. Null when the phrase is not found in the text */
const WORD = /[\p{L}\p{N}]+(?:['’][\p{L}\p{N}]+)*/gu;
const norm = (w: string) => w.toLowerCase().replace(/’/g, "'");
export function gapOf(sentence: string | null, target: string | null): { before: string; after: string } | null {
	if (!sentence || !target) return null;
	const words = [...sentence.matchAll(WORD)].map((m) => ({ w: norm(m[0]), a: m.index ?? 0, b: (m.index ?? 0) + m[0].length }));
	const want = [...target.matchAll(WORD)].map((m) => norm(m[0]));
	if (!want.length) return null;
	for (let i = 0; i + want.length <= words.length; i++) {
		if (want.every((w, k) => words[i + k].w === w)) return { before: sentence.slice(0, words[i].a).trim(), after: sentence.slice(words[i + want.length - 1].b).trim() };
	}
	return null;
}

