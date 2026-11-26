import type { APIContext } from "astro";
import { getCollectionInfo, getSiteSettingsWithCacheHint, SchemaRegistry } from "emdash";
import { getDb } from "emdash/runtime";
import { sql } from "kysely";
import { getSiteLocale } from "../utils/locale";
import { publicSiteOrigin } from "../utils/site-identity";
import { escapeXml, xmlResponse } from "../utils/xml";
import { pageTemplatePath } from "./page-templates";

const pageSize = 2000;

function formatLastMod(value: string | null) {
	if (!value) return undefined;
	const parsed = new Date(value);
	return Number.isNaN(parsed.getTime()) ? undefined : parsed.toISOString();
}

export async function pageSitemap(context: APIContext, page: number) {
	const { cache } = context;
	const [collection, settings] = await Promise.all([getCollectionInfo("pages"), getSiteSettingsWithCacheHint()]);
	if (!collection) return new Response(null, { status: 404 });
	const db = await getDb();
	const fields = await new SchemaRegistry(db).listFields(collection.id);
	const template = fields.some(({ slug }) => slug === "flyleaf_template") ? sql.ref("p.flyleaf_template") : sql`NULL`;
	const origin = publicSiteOrigin(context, settings.data);
	const locale = getSiteLocale();
	const { rows } = await sql<{ slug: string; template: string | null; canonical: string | null; updated: string | null }>`
		SELECT p.slug, ${template} AS template, s.seo_canonical AS canonical, coalesce(p.updated_at, p.published_at) AS updated
		FROM ec_pages p LEFT JOIN _emdash_seo s ON s.collection = 'pages' AND s.content_id = p.id
		WHERE p.status = 'published' AND p.deleted_at IS NULL AND p.locale = ${locale} AND trim(p.slug) <> ''
		AND coalesce(s.seo_no_index, 0) = 0
		ORDER BY p.id LIMIT ${pageSize} OFFSET ${(page - 1) * pageSize}`.execute(db);
	if (page > 1 && !rows.length) return new Response(null, { status: 404 });
	if (cache?.enabled) {
		cache.set(settings.cacheHint);
		cache.set({ tags: ["pages"], maxAge: 300 });
	}

	const urls = new Map<string, string | undefined>(page === 1 ? [[new URL("/", origin).href, undefined]] : []);
	for (const row of rows) {
		const alias = pageTemplatePath(row.template ?? undefined);
		if (alias === "/rss.xml") continue;
		const path = alias ?? row.canonical ?? `/pages/${encodeURIComponent(row.slug)}`;
		if (!URL.canParse(path, origin)) continue;
		const url = new URL(path, origin);
		if (url.origin === origin && !url.hash && !urls.has(url.href)) {
			urls.set(url.href, alias ? undefined : formatLastMod(row.updated));
		}
	}
	return xmlResponse(
		'<?xml version="1.0" encoding="UTF-8"?>\n' +
		'<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
		[...urls].map(([url, lastmod]) =>
			lastmod
				? `  <url><loc>${escapeXml(url)}</loc><lastmod>${escapeXml(lastmod)}</lastmod></url>`
				: `  <url><loc>${escapeXml(url)}</loc></url>`,
		).join("\n") +
		"\n</urlset>",
	);
}
