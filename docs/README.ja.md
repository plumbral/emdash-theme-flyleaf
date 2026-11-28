# Flyleaf

Flyleaf は、読みやすさを大切にしたシンプルな EmDash ブログテーマです。文字の大きさや行間、余白を整え、長い記事も読みやすく仕上げました。

[English](../README.md) · [简体中文](README.zh-CN.md) · [繁體中文](README.zh-TW.md) · 日本語 · [한국어](README.ko.md)

![紺色の下地の上で、薄い紙の端が光を受けてめくれている](images/readme-ja.webp)

[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https%3A%2F%2Fgithub.com%2Fplumbral%2Femdash-theme-flyleaf)

## Cloudflare にデプロイ

Flyleaf は Cloudflare Workers の無料プランでデプロイできます。事前に [R2 オブジェクトストレージを有効にしてください](https://developers.cloudflare.com/r2/get-started/)。

**Workers & Pages** でリポジトリをインポートします。Node.js 24 を選び、ビルドコマンドを `npm run build`、デプロイコマンドを `npx wrangler deploy` に設定します。手動でデプロイする場合は、先に `wrangler.jsonc` と同じ名前の R2 バケットを作成します。Wrangler は初回デプロイ時に D1 とセッション用 KV を作成できます。再試行時に KV が存在するというエラーが出たら、`wrangler.jsonc` の `kv_namespaces` で既存の ID を `SESSION` にバインドします。[EmDash のデプロイガイド](https://docs.emdashcms.com/deployment/cloudflare/)

カスタムドメインを使う場合は、公開 URL を `wrangler.jsonc` の `vars.EMDASH_SITE_URL` と、Workers Builds の同名のビルド変数に設定します。デプロイ先の `/_emdash/admin/setup` を開き、管理者を作成してサンプルを取り込むか選びます。公開の準備ができたら、管理画面の一般設定でサイトを公開し、検索エンジンへの登録を許可します。

### レート制限と通知（任意）

Workers Paid を利用する場合は、短時間にリクエストが集中するのを抑えるため、レート制限ルールを追加することをおすすめします。従量課金を管理するには、Cloudflare の Workers 支出上限も利用できます。予算アラートはメールで通知します。集計に時間がかかるため、実際の料金が設定した上限を超えることがあります。

Cloudflare で対象ドメインのゾーンを開き、**Security rules → Create rule → Rate limiting rules** に進みます。**Edit expression** を選び、以下の式を貼り付けます。 [レート制限の設定](https://developers.cloudflare.com/waf/rate-limiting-rules/create-zone-dashboard/)

```text
(http.request.uri.path in {
  "/search" "/search/"
  "/_emdash/api/search" "/_emdash/api/search/"
  "/_emdash/api/search/suggest" "/_emdash/api/search/suggest/"
  "/_emdash/api/plugins/flyleaf/reactions" "/_emdash/api/plugins/flyleaf/reactions/"
} or starts_with(http.request.uri.path, "/_emdash/api/comments/posts/"))
```

個人ブログでは、まず **IP** ごとに **10 秒間で 30 リクエスト**を上限とし、超えた場合は **Block** で **10 秒間**ブロックします。通常の検索などでもルールが発動していることがセキュリティイベントで確認できたら、**10 秒間で 40 リクエスト**に引き上げます。ホスト名を指定できるプランでは、ブログのドメインに絞れます。 [プランごとの制限](https://developers.cloudflare.com/waf/rate-limiting-rules/#availability)

- カスタムドメインの動作を確認したあと、そのドメインだけでサイトを公開する場合は、デプロイ用の Wrangler 設定で `workers_dev` と `preview_urls` を `false` にします。 [Worker のルーティング](https://developers.cloudflare.com/workers/configuration/routing/workers-dev/) · [バージョン URL](https://developers.cloudflare.com/workers/versions-and-deployments/version-urls/)
- 製品ごとの使用量通知は、対応している場合にアカウントの **Notifications → Add → Billable Usage** で設定できます。アカウント全体の従量料金を通知するには **Billing → Billable Usage → Create budget alert** を使います。**Billing → Spend Management** の Workers 支出上限に達すると、同じアカウントのすべての Worker で新規リクエストが止まることがあります。設定前にほかのサイトへの影響を確認してください。 [使用量通知](https://developers.cloudflare.com/billing/understand/usage-based-billing/#set-up-usage-notifications) · [予算アラート](https://developers.cloudflare.com/billing/manage/budget-alerts/) · [支出上限](https://developers.cloudflare.com/billing/manage/spend-management/)

## ローカルで起動

Node.js 24 を使います。

```sh
npm ci
npm run locale -- ja
npm run dev
```

起動したら、[セットアップ画面](http://localhost:4321/_emdash/admin/setup)を開いてください。新規サイトの既定の言語は中国語（簡体字）です。言語を変える場合は、ビルドや初期設定の前に `npm run locale -- <locale>` を実行し、`zh-CN`、`zh-TW`、`ja`、`ko`、`en` から一つ選びます。公開済みの記事などの言語は EmDash の管理画面で設定できます。

## テーマの設定

- **外観。** 管理画面のプラグインから Flyleaf の外観設定を開き、配色、ページ幅、記事の組版、自動抜粋の文字数上限、トップページの見出しと署名を調整できます。公開済みのシリーズがあり、表示設定が有効な場合にトップページが二列になります。リアクション、お絵かき、返信は個別に設定できます。
- **記事。** 目次、シリーズ内の移動、画像の拡大表示、折りたたみブロック、関連記事の参照を使えます。検索、RSS、作品集も用意されています。日本語版は Paper Mono と Noto Serif JP、英語版は Allo、コードには Google Sans Code を使います。
- **メニュー。** 公開済みのページをメインメニューや `footer` に追加できます。ページテンプレートから記事一覧、シリーズ、作品集、リンク集、RSS を選べます。リンク先の名前、説明、アイコンはリンク集で設定します。従来の `blogroll` メニューも引き続きリンクと並び順の指定に使えます。

## 既存サイトに追加

管理者の API トークンを `EMDASH_TOKEN` に設定してから、`npm run theme:upgrade -- --url <サイトURL>` を実行します。対象 URL は HTTPS またはローカルのループバックアドレスを使います。コマンドは不足するモデルとフィールドを追加し、繰り返し実行できます。

## ライセンス

既定の配色は [Kami 紙](https://kami.tw93.fun/) を参考にしています。テーマは [MIT ライセンス](../LICENSE) です。[Allo](../public/fonts/Allo-OFL.txt)、[Paper Mono](../public/fonts/PaperMono-OFL.txt)、[Noto Serif](../public/fonts/NotoSerif-OFL.txt)、[Google Sans Code](../public/fonts/GoogleSansCode-OFL.txt) には OFL が付属します。
