import type { APIContext } from "astro";
import { getDb } from "emdash/runtime";
import { sql } from "kysely";

export function requireContent<T extends { error?: Error }>(result: T): T {
	if (result.error) throw result.error;
	return result;
}

export interface PostLink {
	slug: string;
	title: string | null;
}

export async function adjacentPosts(postId: string, cache: APIContext["cache"]) {
	if (cache?.enabled) cache.set({ tags: ["posts"] });
	const db = await getDb();
	const eligible = sql`p.locale = a.locale AND p.status = 'published' AND p.deleted_at IS NULL AND p.slug IS NOT NULL`;
	const { rows } = await sql<PostLink & { direction: "previous" | "next" }>`WITH anchor AS (
		SELECT id, locale, published_at FROM ec_posts WHERE id = ${postId}
	)
	SELECT * FROM (
		SELECT p.slug, p.title, 'previous' AS direction FROM anchor a CROSS JOIN ec_posts p
		WHERE ${eligible} AND (p.published_at, p.id) > (a.published_at, a.id)
		ORDER BY p.published_at ASC, p.id ASC LIMIT 1
	)
	UNION ALL
	SELECT * FROM (
		SELECT p.slug, p.title, 'next' AS direction FROM anchor a CROSS JOIN ec_posts p
		WHERE ${eligible} AND (p.published_at, p.id) < (a.published_at, a.id)
		ORDER BY p.published_at DESC, p.id DESC LIMIT 1
	)`.execute(db);
	return {
		previous: rows.find(({ direction }) => direction === "previous"),
		next: rows.find(({ direction }) => direction === "next"),
	};
}
