import type { APIRoute } from "astro";
import { createHash } from "node:crypto";
import { CommentRepository, ContentRepository, getCollectionInfo } from "emdash";
import { getDb } from "emdash/runtime";

const missing = (cacheControl = "no-store") =>
	new Response(null, { status: 404, headers: { "Cache-Control": cacheControl } });
const avatarTypes = new Set(["image/png", "image/jpeg", "image/gif", "image/webp", "image/avif"]);

function isGravatarUrl(value: string, base: string) {
	if (!URL.canParse(value, base)) return null;
	const url = new URL(value, base);
	const host = url.hostname.toLowerCase();
	if (url.protocol !== "https:" || url.username || url.password) return null;
	if (host !== "gravatar.com" && !host.endsWith(".gravatar.com")) return null;
	return url.href;
}

async function fetchGravatar(url: string) {
	let target = url;
	for (let hop = 0; hop < 2; hop++) {
		const response = await fetch(target, {
			signal: AbortSignal.timeout(2500),
			redirect: "manual",
		});
		if (response.status >= 300 && response.status < 400 && hop === 0) {
			const location = response.headers.get("Location");
			await response.body?.cancel();
			const next = location ? isGravatarUrl(location, target) : null;
			if (!next) return null;
			target = next;
			continue;
		}
		return response;
	}
	return null;
}

export const GET: APIRoute = async ({ params }) => {
	const id = params.id;
	if (!id || !/^[0-9A-HJKMNP-TV-Z]{26}$/.test(id)) return missing();
	if (!(await getCollectionInfo("posts"))?.commentsEnabled) return missing();

	const db = await getDb();
	const comments = new CommentRepository(db);
	const comment = await comments.findById(id);
	if (comment?.collection !== "posts" || comment.status !== "approved") return missing();
	if (comment.parentId) {
		const parent = await comments.findById(comment.parentId);
		if (parent?.status !== "approved") return missing();
	}
	const post = await new ContentRepository(db).findById("posts", comment.contentId);
	if (post?.status !== "published") return missing();

	const email = (comment.authorEmail ?? "").trim().toLowerCase();
	if (!email) return missing();
	const hash = createHash("sha256").update(email).digest("hex");
	try {
		const avatar = await fetchGravatar(`https://gravatar.com/avatar/${hash}?s=80&d=identicon&r=g`);
		if (!avatar) return missing("public, max-age=300");
		const type = avatar.headers.get("Content-Type")?.split(";")[0]?.trim().toLowerCase() ?? "";
		if (avatar.ok && avatar.body && avatarTypes.has(type)) {
			return new Response(avatar.body, {
				headers: {
					"Content-Type": type,
					"Cache-Control": "public, max-age=3600, s-maxage=3600, stale-while-revalidate=86400",
					"X-Content-Type-Options": "nosniff",
				},
			});
		}
		await avatar.body?.cancel();
	} catch {
	}
	return missing("public, max-age=300");
};
