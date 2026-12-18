import { isDeepStrictEqual } from 'node:util';

type StoredRevision = { revision: number; content: unknown };
export type BankRevisionRef = { clip_id: string; revision: number };
export type BankQuestionContent = { questions: Record<string, string>; answer: string; wrong: string[] };
export type BankChannelVersion = { clip_id: string; revision: number; content: BankQuestionContent };

export function applyBankChannelVersion<T extends object>(row: T, version: BankChannelVersion | null | undefined) {
	return version ? { ...row, questions: version.content.questions, answer: version.content.answer, choices: version.content.wrong, answer_format: 'choice' } : row;
}

/** A direct edit outside the question form can leave the saved history behind the current clip. */
export function matchingBankRevision(
	row: { questions: Record<string, string> | null; answer: string | null; choices: unknown },
	saved: StoredRevision | null | undefined,
): number | null {
	if (!row.questions || !saved) return null;
	const content = { questions: row.questions, answer: row.answer || '', wrong: Array.isArray(row.choices) ? row.choices : [] };
	return isDeepStrictEqual(saved.content, content) ? saved.revision : null;
}
