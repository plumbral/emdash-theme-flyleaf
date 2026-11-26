import { FTSManager, search, type SearchResponse } from "emdash";
import { getDb } from "emdash/runtime";
import { sql } from "kysely";
import { getSiteLocale } from "../utils/locale";

export const SEARCH_QUERY_LIMIT = 120;
const collections = ["posts", "pages"];
const limit = 30;

type Match = {
	collection: string;
	id: string;
	slug: string;
	title: string | null;
	context: string;
	rank: number;
	stamp: string;
};

export function escapeHtml(text: string) {
	return text.replace(/[&<>"']/g, (character) => ({
		"&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
	})[character]!);
}

function snippet(text: string, query: string) {
	const index = text.toLowerCase().indexOf(query.toLowerCase());
	if (index < 0) return escapeHtml(text.slice(0, 160));
	const start = Math.max(0, index - 56);
	const end = index + query.length;
	const tail = text.slice(end, end + 88);
	return (start ? "…" : "") + escapeHtml(text.slice(start, index))
		+ "<mark>" + escapeHtml(text.slice(index, end)) + "</mark>"
		+ escapeHtml(tail) + (end + tail.length < text.length ? "…" : "");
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
	if (!/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}]/u.test(query)) return search(query, options);

	const db = await getDb();
	const fts = new FTSManager(db);
	const metadata = await fts.getSearchMetadata(collections);
	if ([...query].length >= 3 && [...metadata.values()].every(({ config }) => config.tokenize === "trigram")) {
		return search(query, options);
	}

	const selects = [...metadata].flatMap(([collection, { config, searchableFields, hasTitle }]) => {
		if (!searchableFields.length) return [];
		const titleField = config.titleField ?? (hasTitle ? "title" : null);
		const title = titleField ? sql.ref(`c.${titleField}`) : sql`NULL`;
		const matches = (field: string) => sql`instr(lower(${sql.ref(`f.${field}`)}), lower(${query})) > 0`;
		const contexts = searchableFields.map((field) => sql`WHEN ${matches(field)} THEN ${sql.ref(`f.${field}`)}`);
		const matchesTitle = titleField && searchableFields.includes(titleField) ? matches(titleField) : sql`0`;
		return [sql`SELECT ${collection} AS collection, c.id, c.slug, ${title} AS title,
			CASE ${sql.join(contexts, sql` `)} END AS context,
			CASE WHEN ${matchesTitle} THEN CASE WHEN lower(${title}) = lower(${query}) THEN 2 ELSE 1 END ELSE 0 END AS rank,
			coalesce(c.published_at, c.created_at) AS stamp
			FROM ${sql.ref(fts.getContentTableName(collection))} AS c
			JOIN ${sql.ref(fts.getFtsTableName(collection))} AS f ON f.rowid = c.rowid
			WHERE c.status = 'published' AND c.deleted_at IS NULL AND c.slug IS NOT NULL AND c.locale = ${locale}
			AND (${sql.join(searchableFields.map(matches), sql` OR `)})`];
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
			collection, id, slug, locale, title: title ?? undefined, score: rank,
			snippet: snippet(rank && title ? title : context, query),
		})),
		nextCursor: rows.length > limit && last
			? Buffer.from(JSON.stringify([last.rank, last.stamp, last.id, last.collection])).toString("base64url")
			: undefined,
	};
}
