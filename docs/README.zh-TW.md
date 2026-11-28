# Flyleaf

Flyleaf 是一款以閱讀體驗為重的極簡 EmDash 部落格主題。版面簡潔，字級與留白經過細心調整，長篇文章也能舒服地讀下去。

[English](../README.md) · [简体中文](README.zh-CN.md) · 繁體中文 · [日本語](README.ja.md) · [한국어](README.ko.md)

![三枚紙質書籤斜放在亞麻布封面的書角](images/readme-zh-TW.webp)

[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https%3A%2F%2Fgithub.com%2Fplumbral%2Femdash-theme-flyleaf)

## 部署至 Cloudflare

使用 Cloudflare Workers Free 方案即可部署 Flyleaf，請先[啟用 R2 物件儲存](https://developers.cloudflare.com/r2/get-started/)。

在 **Workers & Pages** 匯入儲存庫。選用 Node.js 24，將建置指令設為 `npm run build`，部署指令設為 `npx wrangler deploy`。手動部署前，請依 `wrangler.jsonc` 的名稱建立 R2 儲存貯體。Wrangler 可在首次部署時建立 D1 與工作階段 KV。若重試時顯示 KV 命名空間已存在，請在 `wrangler.jsonc` 的 `kv_namespaces` 中將該 ID 綁定為 `SESSION`。[EmDash 部署指南](https://docs.emdashcms.com/deployment/cloudflare/)

若使用自訂網域，請在 `wrangler.jsonc` 的 `vars.EMDASH_SITE_URL` 及 Workers Builds 同名建置變數填入公開網址。開啟部署網址下的 `/_emdash/admin/setup`，建立管理員並選擇是否匯入範例。準備好後，可在後台的一般設定中將網站上線，讓搜尋引擎收錄。

### 流量限制與通知（選用）

使用 Workers Paid 時，建議加上一條速率限制規則，避免請求在短時間內大量湧入。Cloudflare 也提供 Workers 支出上限，協助控管用量費用。預算警示會寄送電子郵件。用量統計有延遲，實際費用仍可能超過設定的支出上限。

在 Cloudflare 選擇網站所在的網域區域，開啟 **Security rules → Create rule → Rate limiting rules**。點選 **Edit expression**，貼上下方的運算式。 [設定流量限制](https://developers.cloudflare.com/waf/rate-limiting-rules/create-zone-dashboard/)

```text
(http.request.uri.path in {
  "/search" "/search/"
  "/_emdash/api/search" "/_emdash/api/search/"
  "/_emdash/api/search/suggest" "/_emdash/api/search/suggest/"
  "/_emdash/api/plugins/flyleaf/reactions" "/_emdash/api/plugins/flyleaf/reactions/"
} or starts_with(http.request.uri.path, "/_emdash/api/comments/posts/"))
```

個人部落格可以先按 **IP** 計數，每 **10 秒**最多 **30 次**請求，超過時選擇 **Block（封鎖）**，持續 **10 秒**。如果安全性事件顯示正常搜尋等操作也觸發了規則，可把門檻提高至**每 10 秒 40 次**。方案支援主機名稱時，可將規則限定在部落格的網域。 [方案限制](https://developers.cloudflare.com/waf/rate-limiting-rules/#availability)

- 確認自訂網域可正常連線後，若網站只透過該網域公開，請將部署用 Wrangler 設定中的 `workers_dev` 與 `preview_urls` 設為 `false`。 [Worker 路由](https://developers.cloudflare.com/workers/configuration/routing/workers-dev/) · [版本網址](https://developers.cloudflare.com/workers/versions-and-deployments/version-urls/)
- 在帳戶的 **Notifications → Add → Billable Usage** 設定支援的產品用量通知。若要追蹤整個帳戶的按量費用，可在 **Billing → Billable Usage → Create budget alert** 建立預算通知。Workers 支出上限位於 **Billing → Spend Management**，達到時可能暫停同帳戶所有 Worker 的新請求。設定上限前請先確認其他網站能否接受服務中斷。 [用量通知](https://developers.cloudflare.com/billing/understand/usage-based-billing/#set-up-usage-notifications) · [預算通知](https://developers.cloudflare.com/billing/manage/budget-alerts/) · [支出上限](https://developers.cloudflare.com/billing/manage/spend-management/)

## 在本機啟動

使用 Node.js 24。

```sh
npm ci
npm run locale -- zh-TW
npm run dev
```

啟動後，開啟[初始設定精靈](http://localhost:4321/_emdash/admin/setup)。新站預設使用簡體中文。若要切換語言，請在建置或初始設定前執行 `npm run locale -- <locale>`，可選 `zh-CN`、`zh-TW`、`ja`、`ko` 或 `en`。每個網站使用一種語言，既有文章的語言可在 EmDash 後台管理。

## 調整主題

- **外觀。** 在「外掛 → Flyleaf 外觀」選擇配色、頁面寬度、閱讀版式與自動摘要字數上限，也可設定首頁標題與簽名。啟用首頁系列且有已發布的系列時，桌面首頁會顯示雙欄。表情回應、留言塗鴉和回覆各有開關。
- **閱讀。** 文章支援目錄、系列導覽、圖片燈箱、摺疊區塊與站內引文。另有搜尋、RSS 與作品集。中日韓版使用 Paper Mono 搭配對應的 Noto Serif，英文版使用 Allo，程式碼使用 Google Sans Code。
- **導覽。** 在選單中把已發布頁面加至主導覽或 `footer`。頁面範本可指向文章彙整、系列、作品集、友站連結或 RSS。可為友站連結上傳圖示，既有的 `blogroll` 選單仍可提供連結與排序。

## 既有網站

將管理員 API 權杖設為 `EMDASH_TOKEN`，再執行 `npm run theme:upgrade -- --url <網站網址>`，補齊缺少的主題內容模型及欄位。請使用 HTTPS 或本機回環網址。指令可重複執行。

## 授權

預設配色參考 [Kami 紙](https://kami.tw93.fun/)。主題程式碼採用 [MIT 授權](../LICENSE)。[Allo](../public/fonts/Allo-OFL.txt)、[Paper Mono](../public/fonts/PaperMono-OFL.txt)、[Noto Serif](../public/fonts/NotoSerif-OFL.txt) 和 [Google Sans Code](../public/fonts/GoogleSansCode-OFL.txt) 隨附 OFL 授權。
