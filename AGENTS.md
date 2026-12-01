# Repo Notes

- Single-package Vue 3 + TypeScript project targeting **Chrome/Edge extension**, **Firefox extension**, and **standalone Web** from one shared `src/` codebase.
- Extension builds are managed by **WXT** (`wxt.config.ts`, `srcDir: 'src'`, entrypoint `src/entrypoints/newtab/`).
- Web builds are managed by **Vite** (`vite.web.config.ts`, entrypoint `index.html` -> `src/web-main.ts`, output `dist-web/`).
- Shared Vite plugins (`unplugin-icons`, `@intlify/unplugin-vue-i18n`, `__APP_VERSION__` define, `@` alias) live in `vite.shared.ts`.
- Platform differences are isolated behind `src/platform/` (`extension.ts` uses `wxt/utils/storage` + `wxt/browser`; `web.ts` uses `localStorage` + `storage` events; both use Web Locks API via `src/platform/locks.ts`).
- `public/theme-init.js` is an external synchronous bootstrap script (MV3 CSP-safe) that applies theme/language/reduced-motion attributes before first paint using `gtab:boot:*` mirrors in `localStorage`.
- UI interaction primitives come from `@ui-sdk/vue` + `@ui-sdk/core` (exact-pinned while in beta).

# Commands

- Install dependencies & prepare WXT types + git hooks: `pnpm install`
- Dev (Chrome extension): `pnpm dev`
- Dev (Firefox extension): `pnpm dev:firefox`
- Dev (Web): `pnpm dev:web`
- Build Chrome / Firefox / Web: `pnpm build`, `pnpm build:firefox`, `pnpm build:web`, or `pnpm build:all`
- Package store zips: `pnpm zip`, `pnpm zip:firefox`
- Full verification: `pnpm check` (runs `lint`, `format:check`, `typecheck`, `test`)
- E2E & accessibility smoke tests: `pnpm test:e2e`
- First-paint bundle size check (after building): `pnpm size`

# Platform & Validation Gotchas

- **Firefox optional permissions**: `browser.permissions.request({ permissions: ['bookmarks'] })` MUST be called synchronously inside a user click handler before any `await`, otherwise Firefox rejects the request.
- **No legacy migration**: Starting fresh from v1.0 schema; do not add migration code for pre-rewrite `gtab_settings` unless explicitly requested.
- **Git hooks**: Pre-commit uses `lefthook.yml` to run ESLint (`--fix`) and Prettier (`--write`) on staged files.
- **Generated outputs**: Never hand-edit `.wxt/`, `.output/`, or `dist-web/`.
- **Product specs**: Keep UI behavior, error states, and copy aligned with `PRODUCT.md`, `FUNCTIONAL_SPEC.md`, and `UI_DESIGN_BRIEF.md`.
