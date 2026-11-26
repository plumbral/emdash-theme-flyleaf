import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

try {
	const root = fileURLToPath(new URL("../", import.meta.url));
	const source = process.argv[2] ?? execFileSync("git", ["remote", "get-url", "origin"], {
		cwd: root,
		encoding: "utf8",
		stdio: ["ignore", "pipe", "ignore"],
	}).trim();
	const repository = source.replace(/^(https:\/\/github\.com\/|git@github\.com:|ssh:\/\/git@github\.com\/)/i, "")
		.replace(/\/$/, "").replace(/\.git$/i, "");
	if (!/^[a-z\d][a-z\d-]*\/[a-z\d_.-]+$/i.test(repository) || repository.endsWith("/.") || repository.endsWith("/..")) {
		throw new Error("Expected a GitHub repository in owner/repo form.");
	}

	const target = new URL("https://deploy.workers.cloudflare.com/");
	target.searchParams.set("url", `https://github.com/${repository}`);
	const badge = `[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](${target})`;
	const readmes = ["README.md", "docs/README.zh-CN.md", "docs/README.zh-TW.md", "docs/README.ja.md", "docs/README.ko.md"];
	const deployLink = /^\[(?:!\[Deploy to Cloudflare\]\(https:\/\/deploy\.workers\.cloudflare\.com\/button\)|Deploy to Cloudflare)\]\(https:\/\/[^)\r\n]+\)/m;
	const updates = readmes.map((path) => {
		const readme = new URL(`../${path}`, import.meta.url);
		const original = readFileSync(readme, "utf8");
		if (!deployLink.test(original)) throw new Error(`The Cloudflare deploy link is missing from ${path}.`);
		return { readme, original, updated: original.replace(deployLink, badge) };
	});
	for (const { readme, original, updated } of updates) {
		if (original !== updated) writeFileSync(readme, updated);
	}
	console.log(target.href);
} catch (error) {
	console.error(error.status ? "Set a GitHub origin or run npm run release:link -- owner/repo." : error.message);
	process.exitCode = 1;
}
