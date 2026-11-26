# Flyleaf repository guide

Flyleaf is an EmDash blog theme built with Astro for Cloudflare Workers.

## Project structure

- `astro.config.mjs` and `wrangler.jsonc` configure EmDash, D1, R2, and the Worker.
- `src/pages/`, `src/layouts/`, and `src/components/` contain the routes and theme UI.
- `src/flyleaf/` contains the theme plugin and its admin settings.
- `seed/` contains the site schema and demo content. `src/utils/messages.json` contains UI translations.
- `README.md` and `docs/README.*.md` document the same features and deployment steps in five languages.

## Working in this repository

- Keep source code, scripts, and configuration free of comments. Put explanations in documentation and use descriptive names in code.
- Keep CMS content routes server-rendered. Use EmDash live content APIs and preserve the distinction between URL slugs and database IDs.
- When changing UI text, seed schemas, or deployment instructions, update the relevant files for all five supported locales. The default locale is `zh-CN`. The other locales are `zh-TW`, `ja`, `ko`, and `en`.
- Preserve compatibility with Cloudflare Workers Free and the documented R2 setup.

## UI design

Flyleaf is designed for reading. The default palette and editorial rhythm draw on [Kami 紙](https://kami.tw93.fun/). Use warm paper tones, restrained accents, and generous spacing to give the writing a clear hierarchy.

- Keep shared colors, typography, and spacing in the existing theme tokens. Check new UI in both light and dark mode and across the available palettes.
- Keep the article column centered and comfortably narrow. On desktop, keep the navigation and table of contents in their own columns. On mobile, make the table of contents easy to reach while keeping the reading area clear.
- Use typography, spacing, and fine dividers to organize lists and sections. Use cards, borders, and shadows where they explain grouping or help distinguish a floating control.
- Use the accent color for links, focus states, and the current reading position. Keep labels short and preserve visible keyboard focus and readable contrast.
- Keep transitions subtle and respect reduced-motion preferences. Check that layout and headings remain readable across screen sizes and all supported languages.

## Git commits

- Use `type(scope): summary` as the first line. Use `fix` for bug fixes, `feat` for new features, `docs` for documentation, `refactor` for internal restructuring, `test` for tests, and `chore` for maintenance.
- Choose a short scope that names the affected area, such as `search`, `theme`, `seed`, or `cloudflare`. Write a concise summary with an imperative verb.
- Leave a blank line after the summary and include a body in every commit. Explain what prompted the change, what changed, and any behavior or compatibility impact. Record the checks you ran when relevant.

```text
fix(theme): keep the reading dock clear of the back-to-top button

Both controls could occupy the same corner on narrow screens.
Reserve space for the back-to-top button when positioning the dock.
Verified by dragging the dock and resizing a mobile browser viewport.
```

## Local checks

- Use Node.js 24 and install dependencies with `npm ci`.
- Run `npm run dev` for local development. The setup wizard is at `/_emdash/admin/setup`.
- For code changes, run `npm run typecheck` and `npm run build`. For seed changes, run `npx emdash seed --validate`.
- Run `node scripts/smoke.mjs http://127.0.0.1:4321` against a fresh local dev instance. For Worker configuration changes, run `npx --no-install wrangler deploy --dry-run` after building.
