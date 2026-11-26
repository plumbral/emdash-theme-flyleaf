import type { APIContext } from "astro";
import { decodeSlug, getEmDashCollection, type InferCollectionData, type MenuItem } from "emdash";
import messages from "../utils/messages.json";
import { requireContent } from "./content";

export type PageWithTemplate = InferCollectionData<"pages"> & { flyleaf_template?: string };

const templatePaths = new Map<string, string>([
	["RSS", "/rss.xml"],
	["作品集", "/projects"],
]);
for (const { archive, projects, seriesMenu, blogroll } of Object.values(messages)) {
	templatePaths.set(archive, "/posts");
	templatePaths.set(projects, "/projects");
	templatePaths.set(seriesMenu, "/series");
	templatePaths.set(blogroll, "/links");
}

export function pageTemplatePath(template?: string) {
	return template ? templatePaths.get(template) : undefined;
}

export async function pageMenuTargets(
	items: MenuItem[],
	currentUrl: URL,
	cache: APIContext["cache"],
) {
	const links = new Map<string, { slug: string; suffix: string }>();
	const remaining = [...items];
	while (remaining.length) {
		const { url, children } = remaining.pop()!;
		remaining.push(...children);
		if (!URL.canParse(url, currentUrl)) continue;
		const href = new URL(url, currentUrl);
		if (href.origin !== currentUrl.origin) continue;
		const slug = decodeSlug(/^\/pages\/([^/]+)\/?$/.exec(href.pathname)?.[1]);
		if (slug) links.set(url, { slug, suffix: href.search + href.hash });
	}

	const targets = new Map<string, string>();
	if (links.size === 0) return targets;

	const slugs = [...new Set([...links.values()].map(({ slug }) => slug))].sort();
	const pages = requireContent(await getEmDashCollection<"pages", PageWithTemplate>("pages", {
		status: "published",
		where: { slug: slugs },
		limit: slugs.length,
	}));
	if (cache?.enabled) cache.set(pages.cacheHint);

	const templates = new Map(pages.entries.map((page) => [page.id, pageTemplatePath(page.data.flyleaf_template)]));
	for (const [url, { slug, suffix }] of links) {
		const path = templates.get(slug);
		if (path) targets.set(url, path + suffix);
	}
	return targets;
}
