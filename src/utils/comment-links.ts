export type CommentSegment = { text: string; href?: string };

const urlCandidate = /https?:\/\/[A-Za-z0-9\-._~:/?#[\]@!$&'()*+,;=%]+/g;
const trailingPunctuation = /[.,;:!?]+$/;

function countChar(value: string, target: string) {
	let count = 0;
	for (const char of value) if (char === target) count++;
	return count;
}

function trimUrlCandidate(raw: string) {
	let url = raw;
	while (url.length > 0) {
		const stripped = url.replace(trailingPunctuation, "");
		if (stripped !== url) {
			url = stripped;
			continue;
		}
		const last = url.at(-1);
		if (last === ")" && countChar(url, ")") > countChar(url, "(")) {
			url = url.slice(0, -1);
			continue;
		}
		if (last === "]" && countChar(url, "]") > countChar(url, "[")) {
			url = url.slice(0, -1);
			continue;
		}
		break;
	}
	return url;
}

export function splitCommentLinks(paragraph: string): CommentSegment[] {
	const segments: CommentSegment[] = [];
	let cursor = 0;
	for (const match of paragraph.matchAll(urlCandidate)) {
		const index = match.index ?? 0;
		const cleaned = trimUrlCandidate(match[0]);
		const parsed = URL.canParse(cleaned) ? new URL(cleaned) : null;
		if (!parsed || !["http:", "https:"].includes(parsed.protocol)) continue;
		if (index > cursor) segments.push({ text: paragraph.slice(cursor, index) });
		segments.push({ text: cleaned, href: parsed.href });
		cursor = index + cleaned.length;
	}
	if (cursor < paragraph.length) segments.push({ text: paragraph.slice(cursor) });
	return segments;
}
