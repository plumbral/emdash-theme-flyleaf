# Flyleaf

Flyleaf 是一款专注阅读的极简 EmDash 博客主题。舒展的行距、清晰的标题层级和恰到好处的留白，让长文读起来更轻松。

[English](../README.md) · 简体中文 · [繁體中文](README.zh-TW.md) · [日本語](README.ja.md) · [한국어](README.ko.md)

![暖白手稿上有几处铅笔批注，深蓝铅笔斜放在纸边](images/readme-zh-CN.webp)

[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https%3A%2F%2Fgithub.com%2Fplumbral%2Femdash-theme-flyleaf)

## 部署到 Cloudflare

使用 Cloudflare Workers Free 套餐即可部署 Flyleaf，需先[开通 R2 对象存储](https://developers.cloudflare.com/r2/get-started/)。

在 **Workers & Pages** 导入仓库，使用 Node.js 24，构建命令填 `npm run build`，部署命令填 `npx wrangler deploy`。手动部署前，按 `wrangler.jsonc` 的名称创建 R2 桶。Wrangler 可在首次部署时创建 D1 和会话 KV。如果重试时提示 KV 已存在，在 `wrangler.jsonc` 的 `kv_namespaces` 中将该命名空间 ID 绑定为 `SESSION`。[EmDash 部署指南](https://docs.emdashcms.com/deployment/cloudflare/)

使用自定义域名时，把公开站点地址写入 `wrangler.jsonc` 的 `vars.EMDASH_SITE_URL`，并在 Workers Builds 设置同名构建变量。打开正式域名下的 `/_emdash/admin/setup`，创建管理员并选择是否导入示例。准备好后，在「设置 → 常规 → 站点状态」上线，允许搜索引擎收录。

### 限速与告警（可选）

使用 Workers Paid 时，建议加一条限速规则，减少短时间内的高频请求。Cloudflare 也提供 Workers 支出上限，可用于控制按量费用。预算告警会发送邮件提醒。计量有延迟，实际费用可能超过设定的支出上限。

在 Cloudflare 选择站点所在的域名区域，打开 **Security rules → Create rule → Rate limiting rules**。点击 **Edit expression**，粘贴下面的表达式。 [配置限速规则](https://developers.cloudflare.com/waf/rate-limiting-rules/create-zone-dashboard/)

```text
(http.request.uri.path in {
  "/search" "/search/"
  "/_emdash/api/search" "/_emdash/api/search/"
  "/_emdash/api/search/suggest" "/_emdash/api/search/suggest/"
  "/_emdash/api/plugins/flyleaf/reactions" "/_emdash/api/plugins/flyleaf/reactions/"
} or starts_with(http.request.uri.path, "/_emdash/api/comments/posts/"))
```

个人博客可以从这组参数开始。按 **IP** 计数，**Requests** 填 **30**，**Period** 选 **10 秒**，**Action** 选 **Block（阻止）**，**Duration** 选 **10 秒**。如果安全事件显示正常搜索等操作也触发了规则，可把阈值提高到 **每 10 秒 40 次**。套餐支持主机名时，可将规则限定在博客域名。 [套餐限制](https://developers.cloudflare.com/waf/rate-limiting-rules/#availability)

- 自定义域名验证可用后，若只通过它对外提供站点，在该站的 Wrangler 配置里把 `workers_dev` 和 `preview_urls` 设为 `false`。 [Worker 路由](https://developers.cloudflare.com/workers/configuration/routing/workers-dev/) · [版本 URL](https://developers.cloudflare.com/workers/versions-and-deployments/version-urls/)
- 在账号的 **Notifications → Add → Billable Usage** 设置支持的产品用量邮件。在 **Billing → Billable Usage → Create budget alert** 设置全账号的按量费用告警。Workers 支出上限在 **Billing → Spend Management**，触发时可能暂停同账号所有 Worker 的新请求，开启前先确认其他站点能否接受停服。 [用量通知](https://developers.cloudflare.com/billing/understand/usage-based-billing/#set-up-usage-notifications) · [预算告警](https://developers.cloudflare.com/billing/manage/budget-alerts/) · [支出上限](https://developers.cloudflare.com/billing/manage/spend-management/)

## 本地启动

使用 Node.js 24。

```sh
npm ci
npm run dev
```

启动后打开[初始化向导](http://localhost:4321/_emdash/admin/setup)。新站默认使用简体中文。想换一种语言，可以在构建或初始化前运行 `npm run locale -- <locale>`，可选 `zh-CN`、`zh-TW`、`ja`、`ko`、`en`。每个站点选择一种语言，已有文章的语言可以在 EmDash 后台管理。

## 主题设置

- **外观。** 在「插件 → Flyleaf 外观」设置配色、页面宽度、阅读版式、自动摘要字数上限、首页标题和签名。开启首页系列区且有已发布系列时，桌面首页会分栏。表情回应、留言涂鸦和回复可以分别开关。
- **阅读。** 支持文章目录、系列导航、图片灯箱、折叠内容和站内文章引用，也提供搜索、RSS 和作品集。中日韩版本使用 Paper Mono 与对应的 Noto Serif，英文使用 Allo，代码使用 Google Sans Code。
- **导航。** 在「菜单」里把已发布的页面添加到主导航或 `footer` 菜单。独立页面可选择文章归档、系列、作品集、友情链接或 RSS 模板。在「友情链接」填写名称、网址、简介，可上传图标。旧的 `blogroll` 菜单仍可提供链接与排序。

## 已有站点

将管理员 API 令牌设置为 `EMDASH_TOKEN`，运行 `npm run theme:upgrade -- --url <站点地址>`，补齐主题内容模型与字段。站点地址使用 HTTPS 或本机回环地址。升级脚本可重复运行。

## 许可

默认配色参考 [Kami 紙](https://kami.tw93.fun/)。主题代码使用 [MIT 许可](../LICENSE)。[Allo](../public/fonts/Allo-OFL.txt)、[Paper Mono](../public/fonts/PaperMono-OFL.txt)、[Noto Serif](../public/fonts/NotoSerif-OFL.txt) 和 [Google Sans Code](../public/fonts/GoogleSansCode-OFL.txt) 随附 OFL 许可。
