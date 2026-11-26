import { readFile } from "node:fs/promises";
import { parseArgs } from "node:util";

const readJson = async (path) => JSON.parse(await readFile(new URL(path, import.meta.url), "utf8"));
const fieldsPath = (collection) => `/schema/collections/${collection}/fields`;

async function upgrade() {
	const { values: { url } } = parseArgs({ options: { url: { type: "string" } } });
	const token = process.env.EMDASH_TOKEN?.trim();
	if (!url || !token) {
		throw new Error("Set EMDASH_TOKEN to an admin API token and run npm run theme:upgrade -- --url <site-url>");
	}

	const site = new URL(url);
	const loopback = ["localhost", "127.0.0.1", "[::1]"].includes(site.hostname);
	if (site.username || site.password || (site.protocol !== "https:" && !(site.protocol === "http:" && loopback))) {
		throw new Error("Use an HTTPS site URL or an HTTP loopback address.");
	}

	const manifest = await readJson("../package.json");
	const seed = await readJson(`../${manifest.emdash.seed}`);
	const series = seed.collections.find((collection) => collection.slug === "series");
	const posts = seed.collections.find((collection) => collection.slug === "posts");
	const pages = seed.collections.find((collection) => collection.slug === "pages");
	const friends = seed.collections.find((collection) => collection.slug === "friends");
	const projects = seed.collections.find((collection) => collection.slug === "projects");
	const relation = seed.relations.find((item) => item.slug === "flyleaf_series_articles");
	const postFields = posts.fields.filter((field) => ["show_home_thumbnail", "series"].includes(field.slug));

	async function request(path, data) {
		const response = await fetch(new URL(`/_emdash/api${path}`, site), {
			method: data ? "POST" : "GET",
			redirect: "error",
			signal: AbortSignal.timeout(30000),
			headers: {
				Authorization: `Bearer ${token}`,
				"Content-Type": "application/json",
				"X-EmDash-Request": "1",
			},
			body: data ? JSON.stringify(data) : undefined,
		});
		const result = await response.json().catch(() => null);
		if (!response.ok || !result?.success) {
			const message = result?.error?.message ?? response.statusText;
			throw Object.assign(new Error(`${path} (${response.status}) ${message}`), { status: response.status });
		}
		return result.data;
	}

	async function add(path, definition, alreadyAdded) {
		try {
			await request(path, definition);
		} catch (error) {
			if (error.status !== 409 || !await alreadyAdded(await request(path))) throw error;
			return false;
		}
		return true;
	}

	const { items: collections } = await request("/schema/collections");
	if (!collections.some((collection) => collection.slug === "posts")) {
		throw new Error("No posts collection was found. Initialize this site before upgrading.");
	}
	const existingSeries = collections.find((collection) => collection.slug === "series");
	const existingFriends = collections.find((collection) => collection.slug === "friends");
	const existingProjects = collections.find((collection) => collection.slug === "projects");
	const existingPages = collections.find((collection) => collection.slug === "pages");
	if (existingSeries) checkCollection(series, existingSeries);

	const [{ items: existingPostFields }, { items: existingSeriesFields }, { items: existingFriendFields }, { items: existingProjectFields }, { items: existingPageFields }, { relations }] = await Promise.all([
		request(fieldsPath("posts")),
		existingSeries ? request(fieldsPath("series")) : { items: [] },
		existingFriends ? request(fieldsPath("friends")) : { items: [] },
		existingProjects ? request(fieldsPath("projects")) : { items: [] },
		existingPages ? request(fieldsPath("pages")) : { items: [] },
		request("/relations"),
	]);

	const existingRelation = relations.find((item) => item.slug === relation.slug);
	if (existingRelation) checkRelation(relation, existingRelation);

	const pageFields = existingPages
		? pages.fields.filter(({ slug }) => slug === "flyleaf_template")
		: pages.fields;
	const missingFields = [
		...fieldsToAdd("posts", postFields, existingPostFields),
		...fieldsToAdd("series", series.fields, existingSeriesFields),
		...fieldsToAdd("friends", friends.fields, existingFriendFields),
		...fieldsToAdd("projects", projects.fields, existingProjectFields),
		...fieldsToAdd("pages", pageFields, existingPageFields),
	];
	for (const definition of [!existingSeries && series, !existingFriends && friends, !existingProjects && projects, !existingPages && pages].filter(Boolean)) {
		const { fields, ...collection } = definition;
		if (await add("/schema/collections", collection, ({ items }) => {
			const current = items.find(({ slug }) => slug === collection.slug);
			return current && checkCollection(collection, current);
		})) console.log(`Added ${collection.slug} collection.`);
	}
	if (!existingRelation && await add("/relations", relation, ({ relations }) => {
		const current = relations.find(({ slug }) => slug === relation.slug);
		return current && checkRelation(relation, current);
	})) console.log("Added series-to-posts relation.");
	for (const { collection, field } of missingFields) {
		if (await add(fieldsPath(collection), field, ({ items }) => fieldsToAdd(collection, [field], items).length === 0)) {
			console.log(`Added ${collection}.${field.slug}.`);
		}
	}
	console.log("Flyleaf schema is up to date.");
}

function checkCollection(expected, current) {
	if (expected.urlPattern && current.urlPattern !== expected.urlPattern) {
		throw new Error(`The existing ${expected.slug} collection has a different URL pattern.`);
	}
	return true;
}

function checkRelation(expected, current) {
	if (current.parentCollection !== expected.parentCollection ||
		current.childCollection !== expected.childCollection ||
		current.maxParentsPerChild !== expected.maxParentsPerChild ||
		current.maxChildrenPerParent !== (expected.maxChildrenPerParent ?? null)) {
		throw new Error(`The existing ${expected.slug} relation has a different definition.`);
	}
	return true;
}

function fieldsToAdd(collection, expected, existing) {
	return expected.filter((field) => {
		const current = existing.find((item) => item.slug === field.slug);
		if (!current) return true;
		if (current.type !== field.type ||
			Boolean(current.required) !== Boolean(field.required) ||
			current.validation?.relation !== field.validation?.relation) {
			throw new Error(`The existing ${collection}.${field.slug} field has a different definition.`);
		}
		return false;
	}).map((field) => ({ collection, field }));
}

upgrade().catch((error) => {
	console.error(error.message);
	process.exitCode = 1;
});
