import { existsSync, readFileSync, writeFileSync } from "node:fs";

const options = {
	"zh-CN": ["简体中文", "seed/seed.json"],
	"zh-TW": ["繁體中文", "seed/zh-TW.json"],
	ja: ["日本語", "seed/ja.json"],
	ko: ["한국어", "seed/ko.json"],
	en: ["English", "seed/en.json"],
};

const locale = process.argv[2];
if (!locale || !Object.hasOwn(options, locale)) {
	console.log("npm run locale -- <locale>");
	for (const [code, [label]] of Object.entries(options)) console.log(`  ${code}  ${label}`);
	process.exitCode = locale ? 1 : 0;
} else {
	const override = new URL("../.emdash/seed.json", import.meta.url);
	if (existsSync(override)) {
		console.error(".emdash/seed.json takes precedence. Set defaultLocale there for this site's seed.");
		process.exit(1);
	}
	const path = new URL("../package.json", import.meta.url);
	const manifest = JSON.parse(readFileSync(path, "utf8"));
	const [label, seed] = options[locale];
	manifest.emdash.seed = seed;
	writeFileSync(path, JSON.stringify(manifest, null, 2) + "\n");
	console.log(`${label} (${locale}) · ${seed}`);
}
