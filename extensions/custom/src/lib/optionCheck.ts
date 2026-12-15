/**
 * A quick look at a question's choices: warnings, never a block (whether a wrong choice is a believable mishearing
 * cannot be measured, a person judges that). The same three rules as tools/test_write.py in the web repo:
 *   - the right choice is the longest, clearly longer than the wrong ones
 *   - the right choice opens in a different way from wrong ones that open alike (e.g. only it starts with "Không phải")
 *   - the right choice repeats the question's own words more than any wrong one (the question gives it away)
 */
const words = (t: string) => t.toLowerCase().replace(/[^\p{L}\p{N}' ]/gu, ' ').split(/\s+/).filter(Boolean);
// Words too common to give anything away
const COMMON = new Set(['là', 'và', 'của', 'có', 'cho', 'được', 'một', 'những', 'các', 'này', 'đó', 'không', 'thì', 'mà', 'the', 'and', 'that', 'this', 'with', 'for', 'was', 'are', 'what', 'why', 'how', 'did', 'does', 'sao', 'gì', 'nào', 'khi', 'trong', 'với', 'lại', 'hơn']);
const content = (t: string) => new Set(words(t).filter((w) => w.length >= 3 && !COMMON.has(w)));

export function optionWarnings(prompt: string, options: string[], answer: number): string[] {
	const out: string[] = [];
	if (options.length < 2 || answer < 0 || answer >= options.length) return out;
	const right = options[answer] ?? '';
	const wrong: string[] = options.filter((_, i) => i !== answer);
	const len = (t: string) => t.trim().length;
	const mean = wrong.reduce((n, o) => n + len(o), 0) / wrong.length;
	if (options.length >= 3 && wrong.every((o) => len(right) > len(o)) && len(right) >= mean * 1.2) {
		out.push(`Đáp án đúng dài nhất (${len(right)} ký tự, các lựa chọn sai trung bình ${Math.round(mean)}): người làm bài chọn câu dài mà không cần nghe. Viết thêm ý cho các lựa chọn sai hoặc rút gọn đáp án đúng.`);
	}
	if (wrong.length >= 2) {
		const open = (t: string) => words(t)[0] ?? '';
		const o = open(right);
		const same = wrong.filter((w) => open(w) === open(wrong[0] ?? ''));
		if (o && same.length >= 2 && same.length === wrong.length && open(wrong[0] ?? '') !== o) {
			out.push(`Các lựa chọn sai đều mở đầu bằng “${open(wrong[0] ?? '')}”, chỉ đáp án đúng mở đầu bằng “${o}”: khác khuôn nên lộ đáp án.`);
		}
	}
	const asked = content(prompt);
	const shared = (t: string) => [...content(t)].filter((w) => asked.has(w)).length;
	const r = shared(right);
	if (r >= 2 && r > Math.max(...wrong.map(shared))) {
		out.push('Đáp án đúng lặp lại nhiều chữ của câu hỏi hơn mọi lựa chọn sai: câu hỏi đang gợi ra đáp án.');
	}
	return out;
}
