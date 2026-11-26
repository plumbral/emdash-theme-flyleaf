import { FTSManager, search, type SearchResponse } from "emdash";
import { getDb } from "emdash/runtime";
import { sql } from "kysely";
import { getSiteLocale } from "../utils/locale";

export const SEARCH_QUERY_LIMIT = 120;
const collections = ["posts", "pages"];
const limit = 30;
const cjkPattern = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}]/u;

type Match = {
	collection: string;
	id: string;
	slug: string;
	title: string | null;
	context: string | null;
	rank: number;
	stamp: string;
};

export function escapeHtml(text: string) {
	return text.replace(/[&<>"']/g, (character) => ({
		"&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
	})[character]!);
}

export function queryTerms(query: string) {
	return [...new Set(query.trim().split(/\s+/).filter(Boolean))];
}

function escapeRegex(value: string) {
	return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function termMatcher(terms: string[]) {
	const sorted = [...terms].sort((a, b) => b.length - a.length);
	if (!sorted.length) return null;
	return new RegExp(`(${sorted.map(escapeRegex).join("|")})`, "gi");
}

export function highlightTerms(text: string, query: string) {
	const matcher = termMatcher(queryTerms(query));
	if (!matcher) return escapeHtml(text);
	let result = "";
	let cursor = 0;
	for (const match of text.matchAll(matcher)) {
		const index = match.index ?? 0;
		if (index > cursor) result += escapeHtml(text.slice(cursor, index));
		result += `<mark>${escapeHtml(match[0])}</mark>`;
		cursor = index + match[0].length;
	}
	if (cursor < text.length) result += escapeHtml(text.slice(cursor));
	return result;
}

function sliceByCodePoints(text: string, start: number, end: number) {
	return Array.from(text).slice(start, end).join("");
}

function snippet(text: string, query: string) {
	const chars = Array.from(text);
	const terms = queryTerms(query);
	const matcher = termMatcher(terms);
	const firstMatch = matcher ? text.match(matcher) : null;
	if (!firstMatch || !matcher) {
		const head = chars.slice(0, 160).join("");
		return escapeHtml(head) + (chars.length > 160 ? "…" : "");
	}
	matcher.lastIndex = 0;
	const found = matcher.exec(text);
	if (!found) {
		const head = chars.slice(0, 160).join("");
		return escapeHtml(head) + (chars.length > 160 ? "…" : "");
	}
	const startPoint = Array.from(text.slice(0, found.index)).length;
	const matchPoints = Array.from(found[0]).length;
	const from = Math.max(0, startPoint - 56);
	const to = Math.min(chars.length, startPoint + matchPoints + 88);
	const excerpt = sliceByCodePoints(text, from, to);
	return (from > 0 ? "…" : "") + highlightTerms(excerpt, query) + (to < chars.length ? "…" : "");
}

function unpackCursor(cursor?: string) {
	if (!cursor || cursor.length > 480) return;
	try {
		const [rank, stamp, id, collection] = JSON.parse(Buffer.from(cursor, "base64url").toString());
		if ([0, 1, 2].includes(rank) && typeof stamp === "string" && typeof id === "string" && collections.includes(collection)) {
			return { rank: Number(rank), stamp, id, collection: String(collection) };
		}
	} catch {
	}
}

export async function searchFlyleaf(query: string, cursor?: string): Promise<SearchResponse> {
	const locale = getSiteLocale();
	const options = { collections, locale, status: "published", limit, cursor };
	const terms = queryTerms(query);
	if (!terms.length) return { items: [] };
	if (!cjkPattern.test(query)) return search(query, options);

	const db = await getDb();
	const fts = new FTSManager(db);
	const metadata = await fts.getSearchMetadata(collections);
	const allTrigram = [...metadata.values()].every(({ config }) => config.tokenize === "trigram");
	if (allTrigram && terms.every((term) => Array.from(term).length >= 3)) {
		return search(query, options);
	}

	const selects = [...metadata].flatMap(([collection, { config, searchableFields, hasTitle }]) => {
		if (!searchableFields.length) return [];
		const titleField = config.titleField ?? (hasTitle ? "title" : null);
		const title = titleField ? sql.ref(`c.${titleField}`) : sql`NULL`;
		const fieldMatches = (field: string, term: string) =>
			sql`instr(lower(coalesce(${sql.ref(`f.${field}`)}, '')), lower(${term})) > 0`;
		const termMatchesAnyField = (term: string) =>
			sql`(${sql.join(searchableFields.map((field) => fieldMatches(field, term)), sql` OR `)})`;
		const bodyFields = searchableFields.filter((field) => field !== titleField);
		const contextFields = bodyFields.length ? bodyFields : searchableFields;
		const matchingContextCases = contextFields.map((field) =>
			sql`WHEN (${sql.join(terms.map((term) => fieldMatches(field, term)), sql` OR `)}) THEN ${sql.ref(`f.${field}`)}`,
		);
		const fallbackContextCases = contextFields.map((field) =>
			sql`WHEN trim(coalesce(${sql.ref(`f.${field}`)}, '')) <> '' THEN ${sql.ref(`f.${field}`)}`,
		);
		const titleIndexed = titleField && searchableFields.includes(titleField);
		const titleMatchesAllTerms = titleIndexed
			? sql`(${sql.join(terms.map((term) => fieldMatches(titleField, term)), sql` AND `)})`
			: sql`0`;
		const titleMatchesAnyTerm = titleIndexed
			? sql`(${sql.join(terms.map((term) => fieldMatches(titleField, term)), sql` OR `)})`
			: sql`0`;
		return [sql`SELECT ${collection} AS collection, c.id, c.slug, ${title} AS title,
			CASE ${sql.join([...matchingContextCases, ...fallbackContextCases], sql` `)} ELSE NULL END AS context,
			CASE
				WHEN ${titleMatchesAllTerms} THEN CASE WHEN lower(${title}) = lower(${query}) THEN 2 ELSE 1 END
				WHEN ${titleMatchesAnyTerm} THEN 1
				ELSE 0
			END AS rank,
			coalesce(c.published_at, c.created_at) AS stamp
			FROM ${sql.ref(fts.getContentTableName(collection))} AS c
			JOIN ${sql.ref(fts.getFtsTableName(collection))} AS f ON f.rowid = c.rowid
			WHERE c.status = 'published' AND c.deleted_at IS NULL AND c.slug IS NOT NULL AND c.locale = ${locale}
			AND (${sql.join(terms.map(termMatchesAnyField), sql` AND `)})`];
	});
	if (!selects.length) return { items: [] };

	const after = unpackCursor(cursor);
	const boundary = after
		? sql`WHERE (rank, stamp, id, collection) < (${after.rank}, ${after.stamp}, ${after.id}, ${after.collection})`
		: sql``;
	const { rows } = await sql<Match>`SELECT * FROM (${sql.join(selects, sql` UNION ALL `)}) ${boundary}
		ORDER BY rank DESC, stamp DESC, id DESC, collection DESC LIMIT ${limit + 1}`.execute(db);
	const page = rows.slice(0, limit);
	const last = page.at(-1);
	return {
		items: page.map(({ collection, id, slug, title, context, rank }) => ({
			collection,
			id,
			slug,
			locale,
			title: title ?? undefined,
			score: rank,
			snippet: context ? snippet(context, query) : undefined,
		})),
		nextCursor: rows.length > limit && last
			? Buffer.from(JSON.stringify([last.rank, last.stamp, last.id, last.collection])).toString("base64url")
			: undefined,
	};
}
