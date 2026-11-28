import type { APIRoute } from "astro";
import { getEmDashCollection, getPluginSettings, getSiteSettingsWithCacheHint } from "emdash";

import { FLYLEAF_PLUGIN_ID, readAppearance } from "../flyleaf/appearance";
import { requireContent } from "../flyleaf/content";
import { getSiteLocale, t } from "../utils/locale";
import { resolvePostExcerpt } from "../utils/reading-time";
import { publicSiteOrigin, resolveBlogSiteIdentity } from "../utils/site-identity";
import { escapeXml, xmlResponse } from "../utils/xml";

export const GET: APIRoute = async (context) => {
	const [settings, data, storedAppearance] = await Promise.all([
		getSiteSettingsWithCacheHint(),
		getEmDashCollection("posts", { status: "published", orderBy: { published_at: "desc" }, limit: 20 }).then(requireContent),
		getPluginSettings(FLYLEAF_PLUGIN_ID),
	]);
	if (context.cache?.enabled) {
		context.cache.set(settings.cacheHint);
		context.cache.set(data.cacheHint);
	}
	const appearance = readAppearance(storedAppearance);
	const siteUrl = new URL(publicSiteOrigin(context, settings.data));
	const { siteTitle, siteTagline } = resolveBlogSiteIdentity(settings.data);
	const publishedPosts = data.entries.filter((post) => Boolean(post.data.publishedAt));
	const updated = Math.max(...publishedPosts.map(({ data }) => (data.updatedAt ?? data.publishedAt)?.getTime() ?? 0));

	const items = publishedPosts
		.map((post) => {
			const pubDate = post.data.publishedAt!.toUTCString();
			const postUrl = escapeXml(new URL(`/posts/${encodeURIComponent(post.id)}`, siteUrl).href);
			const title = escapeXml(post.data.title || t("untitled"));
			const summary = resolvePostExcerpt(post.data.excerpt, post.data.content, appearance.autoExcerptLength)?.text ?? "";
			const description = escapeXml(summary);
			const labels = [
				...(post.data.terms?.category ?? []).map((term) => term.label),
				...(post.data.terms?.tag ?? []).map((term) => term.label),
			].filter(Boolean);
			const categories = [...new Set(labels)]
				.map((label) => `\n      <category>${escapeXml(label)}</category>`)
				.join("");

			return `    <item>
      <title>${title}</title>
      <link>${postUrl}</link>
      <guid isPermaLink="true">${postUrl}</guid>
      <pubDate>${pubDate}</pubDate>${categories}
      <description>${description}</description>
    </item>`;
		})
		.join("\n");

	const rss = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>${escapeXml(siteTitle)}</title>
    <description>${escapeXml(siteTagline)}</description>
    <link>${escapeXml(siteUrl.href)}</link>
    <atom:link href="${escapeXml(new URL("/rss.xml", siteUrl).href)}" rel="self" type="application/rss+xml"/>
    <language>${getSiteLocale()}</language>${updated > 0 ? "\n    <lastBuildDate>" + new Date(updated).toUTCString() + "</lastBuildDate>" : ""}
${items}
  </channel>
</rss>`;

	return xmlResponse(rss, "application/rss+xml");
};
