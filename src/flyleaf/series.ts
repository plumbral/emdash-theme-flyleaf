import type { APIContext } from "astro";
import { getEmDashReferences, type InferCollectionData } from "emdash";
import { getDb } from "emdash/runtime";
import { sql } from "kysely";
import { getSiteLocale } from "../utils/locale";
import { requireContent, type PostLink } from "./content";

export async function getSeriesPage(seriesId: string, cache: APIContext["cache"], cursor?: string) {
	const page = requireContent(await getEmDashReferences<InferCollectionData<"posts">>("series", seriesId, "articles", {
		locale: getSiteLocale(), cursor, limit: 32,
	}));
	if (cache?.enabled) cache.set({ tags: ["posts", ...(page.cacheHint?.tags ?? [])] });
	return { ...page, entries: page.entries.filter((post) => post.data.status === "published" && post.data.slug) };
}

export async function getSeriesWindow(seriesId: string, postId: string, cache: APIContext["cache"]) {
	if (cache?.enabled) cache.set({ tags: ["posts", "series", seriesId] });
	const db = await getDb();
	const { rows } = await sql<PostLink & { id: string; position: number; total: number }>`WITH ordered AS (
		SELECT p.id, p.slug, p.title, row_number() OVER (ORDER BY edge.sort_order, edge.id) AS position, count(*) OVER () AS total
		FROM ec_series s
		JOIN _emdash_content_references edge ON edge.parent_group = s.translation_group
		JOIN _emdash_relations relation ON relation.id = edge.relation_id AND relation.slug = 'flyleaf_series_articles'
		JOIN ec_posts p ON p.translation_group = edge.child_group AND p.locale = s.locale
		WHERE s.id = ${seriesId} AND s.status = 'published' AND s.deleted_at IS NULL
		AND p.status = 'published' AND p.deleted_at IS NULL AND p.slug IS NOT NULL
	)
	SELECT * FROM ordered
	WHERE position BETWEEN (SELECT max(1, position - 3) FROM ordered WHERE id = ${postId})
		AND (SELECT position + 3 FROM ordered WHERE id = ${postId})
	ORDER BY position`.execute(db);
	const index = rows.findIndex((entry) => entry.id === postId);
	if (index < 0) return null;
	return { entries: rows, index, position: rows[index].position, total: rows[index].total };
}
