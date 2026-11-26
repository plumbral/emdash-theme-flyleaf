import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import cloudflare from "@astrojs/cloudflare";
import react from "@astrojs/react";
import { d1, r2 } from "@emdash-cms/cloudflare";
import { defineConfig } from "astro/config";
import emdash from "emdash/astro";
import { Features } from "lightningcss";
import { FLYLEAF_PLUGIN_ID } from "./src/flyleaf/appearance.ts";

const readJson = (path) => JSON.parse(readFileSync(new URL(path, import.meta.url), "utf8"));
const manifest = readJson("./package.json");
const seedOverride = "./.emdash/seed.json";
const seedPath = existsSync(new URL(seedOverride, import.meta.url)) ? seedOverride : manifest.emdash.seed;
const { defaultLocale = "zh-CN" } = readJson(seedPath);
const fontLocale = ["zh-CN", "zh-TW", "ja", "ko", "en"].includes(defaultLocale) ? defaultLocale : "zh-CN";

export default defineConfig({
	output: "server",
	adapter: cloudflare(),
	i18n: {
		defaultLocale,
		locales: [defaultLocale],
	},
	image: {
		layout: "constrained",
		responsiveStyles: true,
	},
	vite: {
		resolve: {
			alias: {
				"flyleaf-reading-font.css": fileURLToPath(new URL(`./src/styles/fonts/${fontLocale}.css`, import.meta.url)),
				"flyleaf-reading-font.woff2": fileURLToPath(new URL(
					`./src/styles/fonts/${fontLocale === "en" ? "PaperMono" : `${fontLocale}-common`}.woff2`,
					import.meta.url,
				)),
			},
		},
		css: {
			lightningcss: { exclude: Features.LightDark },
		},
		build: {
			assetsInlineLimit: (path) => /\.woff2?$/i.test(path) ? false : undefined,
			rolldownOptions: {
				output: {
					codeSplitting: {
						groups: [{ name: "article-prose", test: /[\\/]src[\\/]styles[\\/]prose\.css$/ }],
					},
				},
			},
		},
	},
	integrations: [
		react(),
		emdash({
			database: d1({ binding: "DB", session: "auto", coalesce: true }),
			storage: r2({ binding: "MEDIA" }),
			plugins: [{
				id: FLYLEAF_PLUGIN_ID,
				version: manifest.version,
				entrypoint: "/src/flyleaf/plugin.ts",
				adminEntry: "/src/flyleaf/admin.tsx",
				componentsEntry: "/src/flyleaf/blocks.ts",
				options: { locale: defaultLocale, version: manifest.version },
			}],
		}),
	],
	devToolbar: { enabled: false },
});
