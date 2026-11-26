import type { APIRoute } from "astro";
import { pageSitemap } from "../flyleaf/sitemap";

export const GET: APIRoute = (context) => {
	const page = Number(context.params.page);
	if (!Number.isSafeInteger(page) || page < 2 || page > 100_000) return new Response(null, { status: 404 });
	return pageSitemap(context, page);
};
