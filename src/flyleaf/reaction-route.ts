import { createHmac, randomBytes, randomUUID, timingSafeEqual } from "node:crypto";
import type { RouteContext, StorageCollection } from "emdash";
import { getDb } from "emdash/runtime";
import { sql } from "kysely";
import { FLYLEAF_PLUGIN_ID } from "./appearance";
import { isReactionId, isReactionReader, type ReactionId } from "./reactions";

type ReaderReaction = { article: string; emoji: ReactionId };
const signingKey = "reactions:signing-key";
const windowSeconds = 60;

async function reactionSecret(kv: RouteContext["kv"]) {
	const existing = await kv.get(signingKey);
	if (typeof existing === "string") return existing;
	const generated = randomBytes(32).toString("base64url");
	if ((await kv.compareAndSet(signingKey, null, generated)).applied) return generated;
	const current = await kv.get(signingKey);
	if (typeof current !== "string") throw new Error("Unable to initialize reaction signing");
	return current;
}

function digest(secret: string, value: string) {
	return createHmac("sha256", secret).update(value).digest("base64url");
}

function verifyReader(secret: string, token: unknown) {
	if (typeof token !== "string" || token.length !== 80) return;
	const [id, signature] = token.split(".");
	if (!isReactionReader(id) || !signature || !/^[\w-]{43}$/.test(signature)) return;
	if (timingSafeEqual(Buffer.from(signature), Buffer.from(digest(secret, "reader:" + id)))) return id;
}

async function takeBucket(db: Awaited<ReturnType<typeof getDb>>, key: string, window: string, limit: number) {
	const { rows } = await sql<{ key: string }>`INSERT INTO _emdash_rate_limits (key, "window", count)
		VALUES (${key}, ${window}, 1)
		ON CONFLICT (key, "window") DO UPDATE SET count = _emdash_rate_limits.count + 1
		WHERE _emdash_rate_limits.count < ${limit}
		RETURNING key`.execute(db);
	return rows.length === 1;
}

async function allowReactionWrite(db: Awaited<ReturnType<typeof getDb>>, secret: string, reader: string, ip: string | null) {
	const visitor = "flyleaf:reaction:reader:" + reader;
	const network = "flyleaf:reaction:network:" + digest(secret, ip ?? "unknown");
	const now = Date.now() / 1000;
	const start = Math.floor(now / windowSeconds) * windowSeconds;
	const window = new Date(start * 1000).toISOString();
	const retryAfter = Math.ceil(start + windowSeconds - now);
	if (!(await takeBucket(db, visitor, window, 12))) return retryAfter;
	if (!(await takeBucket(db, network, window, ip ? 30 : 100))) return retryAfter;
	return 0;
}

export async function handleReactions({ input, request, requestMeta, content, settings, storage, kv }: RouteContext) {
	if (request.headers.get("Origin") !== new URL(request.url).origin) return { available: false };
	if (await settings.get("enableReactions") !== true) return { available: false };
	if (typeof input !== "object" || input === null || !content) return { available: false };

	const { article, token, emoji } = input as Record<string, unknown>;
	if (typeof article !== "string" || !/^[0-9A-HJKMNP-TV-Z]{26}$/.test(article)) return { available: false };
	if (emoji !== undefined && emoji !== null && !isReactionId(emoji)) return { available: false };
	const post = await content.get("posts", article);
	if (!post || post.status !== "published") return { available: false };

	const db = await getDb();
	const secret = await reactionSecret(kv);
	const authenticated = verifyReader(secret, token);
	if (emoji !== undefined && !authenticated) return { available: true, renew: true };
	const identity = authenticated ?? randomUUID();
	const assignedToken = identity + "." + digest(secret, "reader:" + identity);
	if (emoji !== undefined) {
		const retryAfter = await allowReactionWrite(db, secret, identity, requestMeta.ip);
		if (retryAfter) return { available: true, retryAfter };
	}

	const votes = storage.reactions as StorageCollection<ReaderReaction>;
	const key = `${article}:${identity}`;
	const selected = emoji === undefined
		? (authenticated ? (await votes.get(key))?.emoji ?? null : null)
		: emoji;

	if (emoji === null) await votes.delete(key);
	else if (emoji !== undefined) await votes.put(key, { article, emoji });

	const { rows } = await sql<{ emoji: string; count: number }>`SELECT json_extract(data, '$.emoji') AS emoji, count(*) AS count
		FROM _plugin_storage
		WHERE plugin_id = ${FLYLEAF_PLUGIN_ID} AND collection = 'reactions' AND json_extract(data, '$.article') = ${article}
		GROUP BY emoji`.execute(db);
	return {
		available: true,
		token: assignedToken,
		selected,
		counts: Object.fromEntries(rows.filter((row) => isReactionId(row.emoji)).map(({ emoji, count }) => [emoji, count])),
	};
}
