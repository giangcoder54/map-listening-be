import type { BankRevisionRef } from './bankQuestionRevision';
import type { Proof } from './answerLines';
import type { Format } from './runs';

export const QUESTION_ISSUES = ['subtitle_off', 'wrong_answer', 'marked_wrong', 'video_issue', 'other'];

export type IssueDelivery = {
	channel?: 'bank' | 'sense' | 'test' | 'review';
	attempt_id?: string;
	session_id?: string;
	run_id?: string;
	pinned?: boolean;
	format?: Format;
	lang: string;
	version_hash: string | null;
	bank_revision: BankRevisionRef | null;
	source: { type: string; id: string } | null;
	options: { id: string; text: string }[];
	answer_id: string;
	submitted_option_id: string | null;
	lines: Proof[];
};
