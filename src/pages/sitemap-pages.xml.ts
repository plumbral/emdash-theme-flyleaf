import type { APIRoute } from "astro";
import { pageSitemap } from "../flyleaf/sitemap";

export const GET: APIRoute = (context) => pageSitemap(context, 1);
