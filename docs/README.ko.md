# Flyleaf

Flyleaf는 글을 편하게 읽을 수 있도록 만든 미니멀한 EmDash 블로그 테마입니다. 글자 크기와 줄 간격, 여백을 세심하게 다듬어 긴 글도 부담 없이 읽을 수 있습니다.

[English](../README.md) · [简体中文](README.zh-CN.md) · [繁體中文](README.zh-TW.md) · [日本語](README.ja.md) · 한국어

![남색 천 제본이 보이는 크림색 노트가 펼쳐져 있는 모습](images/readme-ko.webp)

[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https%3A%2F%2Fgithub.com%2Fplumbral%2Femdash-theme-flyleaf)

## Cloudflare에 배포

Cloudflare Workers 무료 요금제로 Flyleaf를 배포할 수 있습니다. 먼저 [R2 오브젝트 스토리지](https://developers.cloudflare.com/r2/get-started/)를 활성화하세요.

**Workers & Pages**에서 저장소를 가져옵니다. Node.js 24를 선택하고 빌드 명령을 `npm run build`, 배포 명령을 `npx wrangler deploy`로 지정합니다. 수동 배포 전에는 `wrangler.jsonc`에 적힌 이름으로 R2 버킷을 만듭니다. Wrangler는 첫 배포에서 D1과 세션용 KV를 생성할 수 있습니다. 재시도할 때 KV가 이미 있다고 표시되면 `wrangler.jsonc`의 `kv_namespaces`에서 기존 ID를 `SESSION`에 바인딩합니다. [EmDash 배포 안내](https://docs.emdashcms.com/deployment/cloudflare/)

사용자 지정 도메인을 연결하는 경우 공개 사이트 URL을 `wrangler.jsonc`의 `vars.EMDASH_SITE_URL`과 Workers Builds의 같은 이름을 가진 빌드 변수에 설정합니다. 배포한 사이트에서 `/_emdash/admin/setup`을 열고 관리자를 만든 뒤 예시 글을 가져올지 선택합니다. 준비가 끝나면 관리자 화면의 일반 설정에서 사이트를 공개해 검색 엔진이 색인할 수 있게 합니다.

### 요청 제한과 알림 (선택 사항)

Workers Paid를 사용한다면 짧은 시간에 요청이 몰릴 때를 대비해 요청 제한 규칙을 추가하는 것을 권장합니다. Cloudflare의 Workers 지출 한도를 설정하면 사용량에 따른 비용을 관리하는 데 도움이 됩니다. 예산 알림은 이메일로 전송됩니다. 사용량 집계가 지연되면 실제 요금이 설정한 한도를 넘을 수 있습니다.

Cloudflare에서 사이트의 도메인 영역을 열고 **Security rules → Create rule → Rate limiting rules**로 이동합니다. **Edit expression**을 눌러 아래 표현식을 붙여 넣으세요. [요청 제한 설정](https://developers.cloudflare.com/waf/rate-limiting-rules/create-zone-dashboard/)

```text
(http.request.uri.path in {
  "/search" "/search/"
  "/_emdash/api/search" "/_emdash/api/search/"
  "/_emdash/api/search/suggest" "/_emdash/api/search/suggest/"
  "/_emdash/api/plugins/flyleaf/reactions" "/_emdash/api/plugins/flyleaf/reactions/"
} or starts_with(http.request.uri.path, "/_emdash/api/comments/posts/"))
```

개인 블로그라면 **IP**별로 **10초에 30회**를 기준으로 시작하세요. 기준을 넘으면 **Block(차단)**을 **10초** 동안 적용합니다. 보안 이벤트에서 정상적인 검색도 차단된 것으로 확인되면 기준을 **10초에 40회**로 높여 보세요. 호스트 이름을 지정할 수 있다면 블로그 도메인으로 범위를 좁히세요. [요금제별 제한](https://developers.cloudflare.com/waf/rate-limiting-rules/#availability)

- 사용자 지정 도메인의 동작을 확인한 뒤 해당 도메인으로만 사이트를 공개하려면 배포용 Wrangler 설정에서 `workers_dev`와 `preview_urls`를 `false`로 지정합니다. [Worker 경로](https://developers.cloudflare.com/workers/configuration/routing/workers-dev/) · [버전 URL](https://developers.cloudflare.com/workers/versions-and-deployments/version-urls/)
- 제품별 사용량 알림이 지원되는 경우 계정의 **Notifications → Add → Billable Usage**에서 설정할 수 있습니다. 계정 전체의 사용량 기반 비용은 **Billing → Billable Usage → Create budget alert**에서 알림을 설정합니다. **Billing → Spend Management**에서 Workers 지출 한도를 설정하면 한도에 도달할 때 같은 계정의 모든 Worker가 새 요청을 받지 못할 수 있습니다. 한도를 적용하기 전에 다른 사이트에 미치는 영향을 확인하세요. [사용량 알림](https://developers.cloudflare.com/billing/understand/usage-based-billing/#set-up-usage-notifications) · [예산 알림](https://developers.cloudflare.com/billing/manage/budget-alerts/) · [지출 한도](https://developers.cloudflare.com/billing/manage/spend-management/)

## 로컬 실행

Node.js 24를 사용합니다.

```sh
npm ci
npm run locale -- ko
npm run dev
```

서버가 시작되면 [초기 설정 화면](http://localhost:4321/_emdash/admin/setup)을 엽니다. 새 사이트의 기본 언어는 중국어 간체입니다. 다른 언어를 쓰려면 빌드나 초기 설정 전에 `npm run locale -- <locale>`을 실행해 `zh-CN`, `zh-TW`, `ja`, `ko`, `en` 중 하나를 선택하세요. 기존에 올린 글의 언어는 EmDash 관리자 화면에서 설정할 수 있습니다.

## 테마 설정

- **외관.** 관리자 화면의 플러그인에서 Flyleaf 외관 설정을 엽니다. 배색, 페이지 너비, 본문 레이아웃, 자동 요약 글자 수 제한, 홈 제목과 서명을 바꿀 수 있습니다. 표시 옵션이 켜져 있고 공개된 시리즈가 있을 때 데스크톱 홈이 두 열로 나뉩니다. 반응, 댓글 그림, 답글은 각각 끄고 켤 수 있습니다.
- **읽기.** 목차, 시리즈 탐색, 이미지 확대, 접이식 블록과 글 인용을 지원합니다. 검색, RSS, 작품 목록도 포함합니다. 한국어는 Paper Mono와 Noto Serif KR, 영어는 Allo, 코드는 Google Sans Code를 사용합니다.
- **메뉴.** 공개된 페이지를 주 메뉴나 `footer` 메뉴에 추가할 수 있습니다. 글 목록, 시리즈, 작품 목록, 이웃 링크, RSS용 페이지 템플릿을 제공합니다. 이웃 링크의 주소와 설명을 입력하고 아이콘을 올릴 수 있습니다. 기존 `blogroll` 메뉴도 링크와 정렬 순서에 계속 사용할 수 있습니다.

## 기존 사이트

관리자 API 토큰을 `EMDASH_TOKEN`으로 설정하고 `npm run theme:upgrade -- --url <사이트 주소>`를 실행합니다. HTTPS 주소나 로컬 루프백 주소를 사용하세요. 명령은 빠진 콘텐츠 모델과 필드를 추가하며 여러 번 실행할 수 있습니다.

## 라이선스

기본 배색은 [Kami 紙](https://kami.tw93.fun/)에서 영감을 받았습니다. 테마 코드는 [MIT 라이선스](../LICENSE)입니다. [Allo](../public/fonts/Allo-OFL.txt), [Paper Mono](../public/fonts/PaperMono-OFL.txt), [Noto Serif](../public/fonts/NotoSerif-OFL.txt), [Google Sans Code](../public/fonts/GoogleSansCode-OFL.txt)의 OFL이 포함되어 있습니다.
