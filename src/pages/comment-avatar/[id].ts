import type { APIRoute } from "astro";
import { createHash } from "node:crypto";
import { CommentRepository, ContentRepository, getCollectionInfo } from "emdash";
import { getDb } from "emdash/runtime";

const missing = (cacheControl = "no-store") =>
	new Response(null, { status: 404, headers: { "Cache-Control": cacheControl } });
const avatarTypes = new Set(["image/png", "image/jpeg", "image/gif", "image/webp", "image/avif"]);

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

	const email = comment.authorEmail.trim().toLowerCase();
	if (!email) return missing();
	const hash = createHash("sha256").update(email).digest("hex");
	try {
		const avatar = await fetch(`https://gravatar.com/avatar/${hash}?s=80&d=identicon&r=g`, {
			signal: AbortSignal.timeout(2500),
			redirect: "manual",
		});
		const type = avatar.headers.get("Content-Type")?.split(";")[0] ?? "";
		if (avatar.ok && avatar.body && avatarTypes.has(type)) {
			return new Response(avatar.body, {
				headers: {
					"Content-Type": type,
					"Cache-Control": "public, max-age=3600",
					"X-Content-Type-Options": "nosniff",
				},
			});
		}
		await avatar.body?.cancel();
	} catch {
	}
	return missing("public, max-age=300");
};
