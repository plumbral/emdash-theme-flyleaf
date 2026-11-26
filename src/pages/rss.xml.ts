import type { APIRoute } from "astro";
import { getEmDashCollection, getSiteSettingsWithCacheHint } from "emdash";

import { requireContent } from "../flyleaf/content";
import { getSiteLocale, t } from "../utils/locale";
import { publicSiteOrigin, resolveBlogSiteIdentity } from "../utils/site-identity";
import { escapeXml, xmlResponse } from "../utils/xml";

export const GET: APIRoute = async (context) => {
	const [settings, data] = await Promise.all([
		getSiteSettingsWithCacheHint(),
		getEmDashCollection("posts", { status: "published", orderBy: { published_at: "desc" }, limit: 20 }).then(requireContent),
	]);
	if (context.cache?.enabled) {
		context.cache.set(settings.cacheHint);
		context.cache.set(data.cacheHint);
	}
	const siteUrl = new URL(publicSiteOrigin(context, settings.data));
	const { siteTitle, siteTagline } = resolveBlogSiteIdentity(settings.data);
	const posts = data.entries;
	const updated = Math.max(...posts.map(({ data }) => (data.updatedAt ?? data.publishedAt)?.getTime() ?? 0));

	const items = posts
		.map((post) => {
			if (!post.data.publishedAt) return null;
			const pubDate = post.data.publishedAt.toUTCString();

			const postUrl = escapeXml(new URL(`/posts/${encodeURIComponent(post.id)}`, siteUrl).href);
			const title = escapeXml(post.data.title || t("untitled"));
			const description = escapeXml(post.data.excerpt || "");

			return `    <item>
      <title>${title}</title>
      <link>${postUrl}</link>
      <guid isPermaLink="true">${postUrl}</guid>
      <pubDate>${pubDate}</pubDate>
      <description>${description}</description>
    </item>`;
		})
		.filter(Boolean)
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
