# Flyleaf

A minimalist EmDash blog theme with refined typography and a focus on reading.

Flyleaf 是一款专注阅读体验的极简 EmDash 博客主题，采用细致的纸本风格排版。

English · [简体中文](docs/README.zh-CN.md) · [繁體中文](docs/README.zh-TW.md) · [日本語](docs/README.ja.md) · [한국어](docs/README.ko.md)

![An open book with an ivory page curling above its navy cover](docs/images/readme-en.webp)

[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https%3A%2F%2Fgithub.com%2Fplumbral%2Femdash-theme-flyleaf)

## Deploy to Cloudflare

You can deploy Flyleaf on the Cloudflare Workers Free plan. You’ll need to [enable R2 Object Storage](https://developers.cloudflare.com/r2/get-started/) first.

Import this repository in **Workers & Pages**. Use Node.js 24, set the build command to `npm run build`, and set the deploy command to `npx wrangler deploy`. For a manual deployment, create the R2 bucket named in `wrangler.jsonc` before deploying. Wrangler can provision D1 and the session KV on the first deploy. If a retry reports that the KV namespace already exists, bind its ID as `SESSION` under `kv_namespaces` in `wrangler.jsonc`. [EmDash Cloudflare guide](https://docs.emdashcms.com/deployment/cloudflare/)

For a custom domain, set `EMDASH_SITE_URL` to your public site URL in the `vars` section of `wrangler.jsonc` and in Workers Builds. Open `/_emdash/admin/setup` on the deployed site to create the first administrator. You can import the demo content during setup. When ready, go to **Settings → General → Site status** to make the site discoverable by search engines.

### Rate limiting and alerts (optional)

If you use Workers Paid, we recommend adding a rate limiting rule to curb bursts of requests. Cloudflare also offers a Workers spending limit to help manage usage charges. Budget alerts send email notifications. Metering delays can allow charges to exceed the spending limit.

In the site's Cloudflare zone, go to **Security rules → Create rule → Rate limiting rules**. Select **Edit expression** and paste the rule below. [Rate limiting setup](https://developers.cloudflare.com/waf/rate-limiting-rules/create-zone-dashboard/)

```text
(http.request.uri.path in {
  "/search" "/search/"
  "/_emdash/api/search" "/_emdash/api/search/"
  "/_emdash/api/search/suggest" "/_emdash/api/search/suggest/"
  "/_emdash/api/plugins/flyleaf/reactions" "/_emdash/api/plugins/flyleaf/reactions/"
} or starts_with(http.request.uri.path, "/_emdash/api/comments/posts/"))
```

For a personal blog on Cloudflare Free, start with **IP** counting, **30** requests over **10 seconds**, and **Block** for **10 seconds**. Under **Security Events**, check whether normal searches or other reader activity trigger the rule. If they do, raise the threshold to **40 requests per 10 seconds**. If your plan supports hostname matching, scope the rule to your blog’s hostname. [Plan limits](https://developers.cloudflare.com/waf/rate-limiting-rules/#availability)

- Once the custom domain works, set `workers_dev` and `preview_urls` to `false` in your deployment's Wrangler config if you only want public traffic on that domain. [Worker routes](https://developers.cloudflare.com/workers/configuration/routing/workers-dev/) · [Version URLs](https://developers.cloudflare.com/workers/versions-and-deployments/version-urls/)
- Set up available product usage emails under **Notifications → Add → Billable Usage**. For usage-based charges across the account, use **Billing → Billable Usage → Create budget alert**. Set an optional Workers cap under **Billing → Spend Management** after checking the other Workers in the account. A cap can pause new invocations across the account. [Usage notifications](https://developers.cloudflare.com/billing/understand/usage-based-billing/#set-up-usage-notifications) · [Budget alerts](https://developers.cloudflare.com/billing/manage/budget-alerts/) · [Spending limits](https://developers.cloudflare.com/billing/manage/spend-management/)

## Run locally

Use Node.js 24.

```sh
npm ci
npm run locale -- en
npm run dev
```

Open the [setup wizard](http://localhost:4321/_emdash/admin/setup). The default seed is Simplified Chinese. Before building or initializing a new site, select one locale with `npm run locale -- <locale>`. Supported values are `zh-CN`, `zh-TW`, `ja`, `ko`, and `en`. Manage the language of an existing site's content in EmDash.

## Customize the theme

- **Appearance.** Open **Plugins → Flyleaf Appearance** to choose a palette, page width, reading layout, and auto-excerpt character limit, or set the homepage title and signature. The home series section appears when enabled and a published series exists. Reactions, comment drawings, and replies have separate switches.
- **Reading.** Jump to a section from the table of contents, follow a series, or open a photo gallery. Posts can also include collapsible sections and links to related articles. Flyleaf includes search, RSS, and a page for your projects. English text uses Allo. The Chinese, Japanese, and Korean versions pair Paper Mono with the appropriate Noto Serif. Code uses Google Sans Code.
- **Navigation.** In **Menus**, add published pages to the main navigation or the `footer` menu. Page templates route to the archive, series, projects, blogroll, or RSS. Manage site names, links, descriptions, and optional uploaded icons in the blogroll collection. The legacy `blogroll` menu can still supply links and order.

## Add Flyleaf fields to an existing site

With an administrator API token in `EMDASH_TOKEN`, run `npm run theme:upgrade -- --url <site-url>` against an HTTPS or local loopback URL. The script adds the Flyleaf content models and fields that are missing. You can run it again after an update.

## Credits and license

The default palette takes inspiration from [Kami 紙](https://kami.tw93.fun/). Theme code is [MIT-licensed](LICENSE). [Allo](public/fonts/Allo-OFL.txt), [Paper Mono](public/fonts/PaperMono-OFL.txt), [Noto Serif](public/fonts/NotoSerif-OFL.txt), and [Google Sans Code](public/fonts/GoogleSansCode-OFL.txt) include their OFL notices.
