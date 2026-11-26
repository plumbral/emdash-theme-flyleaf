import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { setTimeout } from "node:timers/promises";

const readJson = async (path) => JSON.parse(await readFile(new URL(path, import.meta.url), "utf8"));
const manifest = await readJson("../package.json");
const seed = await readJson(`../${manifest.emdash.seed}`);
const messages = await readJson("../src/utils/messages.json");
const locale = seed.defaultLocale;
assert.deepEqual(Object.keys(messages[locale]).sort(), Object.keys(messages["zh-CN"]).sort());

const url = new URL(process.argv[2]);
assert.equal(url.protocol, "http:");
assert.equal(url.hostname, "127.0.0.1");
assert(url.port && !url.username && !url.password, "A new loopback development instance is required");
const request = (path, options) => fetch(new URL(path, url), { signal: AbortSignal.timeout(15000), ...options });

const deadline = Date.now() + 120000;
let setup;
while (Date.now() < deadline) {
	const response = await request("/_emdash/api/setup/status").catch(() => null);
	if (response?.ok) {
		setup = await response.json();
		break;
	}
	await setTimeout(1000);
}
assert(setup?.data?.needsSetup === true, "Expected a fresh site awaiting setup");
const initialized = await request("/_emdash/api/setup/dev-bypass?content=1");
assert.equal(initialized.status, 200, "Development initialization failed");
await initialized.body?.cancel();

async function get(path, status = 200) {
	const response = await request(path, { redirect: "manual" });
	assert.equal(response.status, status, path);
	return { body: await response.text(), response };
}

const post = seed.content.posts.find((entry) => entry.status === "published");
assert(post, "Expected a published demo article");
const slug = encodeURIComponent(post.slug);
const cjkTitle = post.data.title.match(/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}]{3,}/u)?.[0];
const keywords = cjkTitle
	? [cjkTitle.slice(1, 3), cjkTitle.slice(0, 3)]
	: post.data.title.match(/[A-Za-z]{4,}/)?.slice(0, 1);
assert(keywords?.length, "Expected a searchable demo title");
const paths = ["/", "/posts", `/posts/${slug}`, "/series", "/projects", "/links", "/pages/about", "/search"];
const pages = await Promise.all(paths.map((path) => get(path)));
for (const { body } of pages) assert(body.includes(`lang="${locale}"`), `Expected the site language ${locale}`);
assert(pages[0].body.includes(messages[locale].homeTitle));
assert(pages[2].body.includes(`rel="canonical" href="${url.origin}/posts/${slug}"`));
for (const keyword of keywords) {
	const { body } = await get(`/search?q=${encodeURIComponent(keyword)}`);
	assert(body.includes(`href="/posts/${slug}"`), `Article missing from search for ${keyword}`);
	assert(body.includes(`<mark>${keyword}</mark>`), `Search term ${keyword} was not highlighted`);
}
const videoPost = seed.content.posts.find((entry) => entry.status === "published"
	&& entry.data.content?.some((block) => block._type === "embed" && block.provider === "youtube"));
if (videoPost) {
	const { body } = await get(`/posts/${encodeURIComponent(videoPost.slug)}`);
	const player = body.match(/<template\b[^>]*\bdata-video-player[^>]*>[\s\S]*?<\/template>/)?.[0];
	const youtubeFrame = /<iframe\b[^>]*\bsrc="https:\/\/www\.youtube\.com\/embed\//;
	assert(player && youtubeFrame.test(player), "The video player should be rendered inside an inert template");
	assert.doesNotMatch(body.replace(player, ""), youtubeFrame, "The video should not load before activation");
}
const series = seed.content.series.find((entry) => entry.status === "published");
if (series) {
	const { body } = await get(`/series/${encodeURIComponent(series.slug)}`);
	assert(body.includes(`lang="${locale}"`) && body.includes("series-posts"));
}
const { body: feed } = await get("/rss.xml");
assert(feed.includes(`${url.origin}/posts/${slug}`), "The feed should use the site origin");
assert(feed.includes(`<language>${locale}</language>`), "The feed should declare the site language");
const { body: sitemap } = await get("/sitemap-pages.xml");
assert(sitemap.includes(`<loc>${url.origin}/posts</loc>`), "The archive's final URL should appear in the sitemap");
assert(!sitemap.includes("/pages/flyleaf-") && !sitemap.includes("/rss.xml"), "Alias and feed URLs should not appear in the sitemap");
const alias = await get("/pages/flyleaf-archive", 302);
assert.equal(alias.response.headers.get("location"), "/posts");
const draft = seed.content.posts.find((entry) => entry.status === "draft");
if (draft) await get(`/posts/${encodeURIComponent(draft.slug)}`, 404);
console.log(`Flyleaf initialized successfully and passed the ${locale} smoke test.`);
