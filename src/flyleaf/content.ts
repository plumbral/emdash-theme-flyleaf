import type { APIContext } from "astro";
import { InvalidCursorError } from "emdash";
import { getDb } from "emdash/runtime";
import { sql } from "kysely";

export function isInvalidCursorError(error: unknown): boolean {
	let current: unknown = error;
	for (let depth = 0; depth < 5 && current; depth++) {
		if (current instanceof InvalidCursorError) return true;
		if (current instanceof Error) {
			if (current.name === "InvalidCursorError" || current.message.includes("Invalid pagination cursor")) return true;
			current = current.cause;
		} else {
			break;
		}
	}
	return false;
}

export function withoutCursor(url: URL): string {
	const next = new URL(url);
	next.searchParams.delete("cursor");
	return next.pathname + next.search;
}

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
	const eligible = sql`p.locale IS a.locale AND p.status = 'published' AND p.deleted_at IS NULL AND p.slug IS NOT NULL`;
	const stamp = sql`coalesce(p.published_at, p.created_at)`;
	const { rows } = await sql<PostLink & { direction: "previous" | "next" }>`WITH anchor AS (
		SELECT id, locale, coalesce(published_at, created_at) AS stamp FROM ec_posts WHERE id = ${postId}
	)
	SELECT * FROM (
		SELECT p.slug, p.title, 'previous' AS direction FROM anchor a CROSS JOIN ec_posts p
		WHERE ${eligible} AND (${stamp}, p.id) > (a.stamp, a.id)
		ORDER BY ${stamp} ASC, p.id ASC LIMIT 1
	)
	UNION ALL
	SELECT * FROM (
		SELECT p.slug, p.title, 'next' AS direction FROM anchor a CROSS JOIN ec_posts p
		WHERE ${eligible} AND (${stamp}, p.id) < (a.stamp, a.id)
		ORDER BY ${stamp} DESC, p.id DESC LIMIT 1
	)`.execute(db);
	return {
		previous: rows.find(({ direction }) => direction === "previous"),
		next: rows.find(({ direction }) => direction === "next"),
	};
}
