import type { PortableTextBlock } from "emdash";

const WORDS_PER_MINUTE = 200;
const CJK_CHARACTERS_PER_MINUTE = 450;
const CODE_WORDS_PER_MINUTE = 120;
const WHITESPACE_REGEX = /\s+/;
const CJK_CHARACTER_REGEX =
	/\p{Script=Han}|\p{Script=Hangul}|\p{Script=Hiragana}|\p{Script=Katakana}/gu;

type PortableTextSpan = {
	_type: string;
	text?: string;
};

type PortableTextRecord = PortableTextBlock & Record<string, unknown>;

function countWords(text: string): number {
	return text.split(WHITESPACE_REGEX).filter(Boolean).length;
}

function countCjkCharacters(text: string): number {
	return text.match(CJK_CHARACTER_REGEX)?.length ?? 0;
}

function extractBlockProse(block: PortableTextRecord): string {
	if (block._type === "block" && Array.isArray(block.children)) {
		return (block.children as PortableTextSpan[])
			.filter((child) => child._type === "span" && typeof child.text === "string")
			.map((span) => span.text)
			.join("");
	}
	if (block._type === "pullquote") {
		return [block.text, block.citation].filter((value): value is string => typeof value === "string").join(" ");
	}
	if (block._type === "flyleafDisclosure") {
		return [block.title, block.markdown].filter((value): value is string => typeof value === "string").join(" ");
	}
	if (block._type === "table" && Array.isArray(block.rows)) {
		return block.rows
			.flatMap((row) => {
				if (!row || typeof row !== "object" || !Array.isArray((row as { cells?: unknown }).cells)) return [];
				return (row as { cells: unknown[] }).cells.filter((cell): cell is string => typeof cell === "string");
			})
			.join(" ");
	}
	return "";
}

export function extractText(blocks: PortableTextBlock[] | undefined): string {
	if (!blocks || !Array.isArray(blocks)) return "";
	return blocks
		.map((block) => extractBlockProse(block as PortableTextRecord))
		.filter(Boolean)
		.join(" ");
}

export function extractExcerpt(blocks: PortableTextBlock[] | undefined, maxChars = 200): string {
	const clean = extractText(blocks).replace(/\s+/g, " ").trim();
	const chars = Array.from(clean);
	if (chars.length <= maxChars) return clean;
	return chars.slice(0, maxChars).join("").trimEnd() + "…";
}

export function getReadingTime(
	content: PortableTextBlock[] | undefined,
): number {
	if (!content || !Array.isArray(content)) return 1;
	const prose = extractText(content);
	const code = content
		.filter((block) => block._type === "code" && typeof (block as PortableTextRecord).code === "string")
		.map((block) => (block as PortableTextRecord).code as string)
		.join(" ");
	const cjkCharacterCount = countCjkCharacters(prose);
	const proseWords = countWords(prose.replace(CJK_CHARACTER_REGEX, " "));
	const codeCjkCount = countCjkCharacters(code);
	const codeWords = countWords(code.replace(CJK_CHARACTER_REGEX, " "));
	const minutes = Math.ceil(
		proseWords / WORDS_PER_MINUTE +
		codeWords / CODE_WORDS_PER_MINUTE +
		(cjkCharacterCount + codeCjkCount) / CJK_CHARACTERS_PER_MINUTE,
	);
	return Math.max(1, minutes);
}
