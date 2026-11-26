import type { APIContext } from "astro";
import { t } from "./locale";

export const SITE_ICON = "/site-icon.svg";

const DEFAULT_SITE_TITLE = "Flyleaf";

export function resolveBlogSiteIdentity(settings?: { title?: string; tagline?: string }) {
	const title = settings?.title?.trim();
	return {
		siteTitle: title || DEFAULT_SITE_TITLE,
		siteTagline: settings?.tagline ?? t("tagline"),
	};
}

export function publicSiteOrigin(
	context: Pick<APIContext, "locals" | "site" | "url">,
	settings?: { url?: string },
) {
	const candidates = [
		settings?.url, context.locals.emdash?.config?.siteUrl,
		process.env.EMDASH_SITE_URL || process.env.SITE_URL, context.site?.href,
	];
	for (const candidate of candidates) {
		if (!candidate || !URL.canParse(candidate)) continue;
		const parsed = new URL(candidate);
		if (["https:", "http:"].includes(parsed.protocol) && !parsed.username && !parsed.password) return parsed.origin;
	}
	return context.url.origin;
}
