# gtab

`gtab` is a quiet, fast, local-first new tab page built with **WXT**, **Vue 3**, **TypeScript**, and **UI SDK**.

It runs from one shared codebase across:

- **Chrome / Edge** (Manifest V3 extension)
- **Firefox** (Manifest V3 extension)
- **Web** (standalone static app)

## Tech Stack

- **Extension & Build**: WXT (`@wxt-dev/module-vue`, `@wxt-dev/auto-icons`), Vite (web target), pnpm
- **UI & Motion**: Vue 3, `@ui-sdk/vue`, native CSS + CSS custom properties (`modern-normalize`), `unplugin-icons` (`lucide` + `logos`), `@atlaskit/pragmatic-drag-and-drop` + `hitbox`, `motion-v`
- **State, Data & i18n**: Pinia, Valibot, `vue-i18n`, `@vueuse/core`, Web Locks API
- **Quality & Testing**: TypeScript (`vue-tsc`), ESLint, Prettier, Lefthook, Vitest (`happy-dom`, `@vue/test-utils`), Playwright + `@axe-core/playwright`, `size-limit`

## Development

```bash
pnpm install
```

Run dev servers:

```bash
pnpm dev          # Chrome extension
pnpm dev:firefox  # Firefox extension
pnpm dev:web      # Standalone web app
```

Build all targets:

```bash
pnpm build:all    # Chrome (.output/chrome-mv3), Firefox (.output/firefox-mv3), Web (dist-web)
```

Package extension archives:

```bash
pnpm zip          # Chrome zip
pnpm zip:firefox  # Firefox zip
```

## Checks & Tests

```bash
pnpm check        # lint + format:check + vue-tsc + vitest
pnpm size         # verify first-paint bundle size (run after build:all)
pnpm test:e2e     # Playwright + axe-core smoke tests
```

## Project Specs

- [PRODUCT.md](./PRODUCT.md)
- [FUNCTIONAL_SPEC.md](./FUNCTIONAL_SPEC.md)
- [UI_DESIGN_BRIEF.md](./UI_DESIGN_BRIEF.md)
