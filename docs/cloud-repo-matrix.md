# Feega Cloud repo matrix

Run 2026-12-02, local `vite dev` on :5199, `@vivari/core` from our fork (`andreabuttarelli/web-runtime`, branch `feega-fixes`, vendored as `vendor/vivari-core-1.3.10-feega.1.tgz`). Playwright 1.65: Chromium, WebKit, WebKit with the iPhone 14 profile.

## How it was driven

- Entry: the real deep link `/app/cloud/open?repo=<owner/name>`, same client code as production.
- Auth: a local, uncommitted patch in `src/hooks.server.ts` returns a fake user when `import.meta.env.DEV && FEEGA_MATRIX_EMAIL` is set, with `CLOUD_INVITES` set to the same address. Never committed. No GitHub grant, so public repos come from `codeload.github.com`.
- Private repos (`traidue.com`, `andreabuttarelli.com`): Playwright answers `/api/cloud/repo` with the tarball fetched in Node via `gh auth token` (GET only).
- Cold: fresh browser context (empty IndexedDB/OPFS). Warm: second page in the same context after the first closed.
- Each cell checks the editor frame (content and CSS), the app frame (non-empty body) and the app's computed styles, not only phase `ready`.

## Matrix

✅ = editor and app render, styled. ⚠️ = editor up, app does not render (see Failures). ❌ = no `ready`. Time = open until `ready`.

| repo | chromium cold | chromium warm | webkit cold | webkit warm | iPhone 14 cold | iPhone 14 warm |
|---|---|---|---|---|---|---|
| andreabuttarelli/traidue.com | ✅ 41s | ✅ 29s | ✅ 45s | ✅ 21s | ✅ 47s | ✅ 22s |
| andreabuttarelli/andreabuttarelli.com | ✅ 14s | ✅ 9s | ✅ 15s | ✅ 6s | ✅ 16s | ✅ 6s |
| sveltejs/realworld | ✅ 37s | ✅ 17s | ✅ 28s | ✅ 28s | ✅ 26s | ✅ 26s |
| mattjennings/sveltekit-blog-template | ✅ 65s | ✅ 27s | - | - | ✅ 71s | ✅ 43s |
| bradtraversy/react-crash-2024 | ✅ 18s | ✅ 11s | ✅ 23s | ❌ no phase 300s | ✅ 22s | ✅ 8s |
| bradtraversy/vue-crash-2024 | ✅ 11s | ✅ 7s | ✅ 11s | ✅ 5s | ✅ 12s | ✅ 5s |
| Barata-Ribeiro/vite-vanilla-js-template | ⚠️ 17s | ⚠️ 7s | ⚠️ 19s | ⚠️ 5s | ⚠️ 17s | ⚠️ 5s |
| bradtraversy/property-pulse | ⚠️ 29s | ⚠️ 20s | ⚠️ 36s | ❌ no phase 300s | ⚠️ 30s | ⚠️ 12s |
| withastro/blog-tutorial-demo | ✅ 17s | ✅ 10s | ✅ 18s | ✅ 7s | ✅ 21s | ⚠️ 7s |
| taunoha/nuxt3-boilerplate | ✅ 45s | ✅ 26s | ✅ 59s | ✅ 21s | ✅ 53s | ✅ 25s |
| netlify/react-router-template | ⚠️ 24s | ⚠️ 18s | ⚠️ 27s | ⚠️ 10s | ⚠️ 31s | ⚠️ 11s |

Before the fork (same harness): `react-crash-2024` had a dead app in every cell and `sveltekit-blog-template` and `vite-vanilla-js-template` did not install.

## What the fork fixed

Details and tests: `FEEGA_FIXES.md` in the fork.

- `fd_readdir` fills the buffer: replaces `scripts/vivari-wasi-patch.mjs`, removed.
- `performance.now` / `process.hrtime` recursion and the esbuild 0.19 in-process patch: `react-crash-2024` app now runs in every cell.
- `rollup@^3` resolves: `sveltekit-blog-template` installs.
- `URL` requests to `require`/`import()` and `data:` URL modules.
- Reopen right after a close: the service worker no longer routes the kernel worker's script request by client. Chromium `react-crash-2024` warm failed with the 60 s boot timeout before this change and passed after it.
- WebKit page loads: the service worker no longer takes over the embedding page's own requests. On WebKit it can be terminated mid-load, the page's module imports failed with `Service Worker context closed` and the open showed no phase for minutes. Cold+warm loops with three browsers at once: 1 of 8 opens stalled before, 0 of 20 after.
- esbuild 0.18 (Vite 4) in-process patch, and `node:crypto` no longer calling a `crypto` shim back: `sveltekit-blog-template` runs.
- `receiveMessageOnPort` after `Atomics.wait` (synckit, `eslint-plugin-prettier`): the ESLint plugin of `vite-vanilla-js-template` no longer wedges the dev server.
- `import()` waits for top-level await (Astro 7's `astro-compress`), `worker_threads.markAsUncloneable` (undici 7, Qwik City), named exports next to `export { x as "module.exports" }` (cssnano 9, PostCSS).

## Failures

| cell | error | cause | ours |
|---|---|---|---|
| vite-vanilla-js-template, all | dev server up, preview blank | the ESLint and PostCSS failures are fixed (reproduced and fixed under Node); in the browser the first request still waits on Vite 8's dependency scan (`[optimizer] scanning dependencies...` is the last log line). rolldown's wasm binding is the suspect | Vivari, not diagnosed |
| react-router-template, all | `the dev server did not answer on port` | `@netlify/vite-plugin` downloads Deno from `dl.deno.land` from the browser: CORS | no, repo plugin in a browser VM |
| property-pulse, all | `Cannot read properties of undefined (reading 'sort')` in `HomeProperties.jsx` | the app needs a database the VM has not got | no, repo needs its env |
| webkit, intermittent (before the page-load fix above): react-crash-2024 warm and property-pulse warm in the matrix, react-crash-2024 cold 195 s, property-pulse cold no phase in 950 s | `Service Worker context closed` on the page's own modules | fixed, see above; the matrix table was not re-run on WebKit |
| iPhone 14 warm: blog-tutorial-demo | `ready`, app frame empty | one cell, not reproduced elsewhere | unknown |
| andreabuttarelli.com warm, webkit and iPhone 14 | `[failed]` about 1 s after the repo fetch | the warm page is controlled by the service worker, and Playwright routes do not apply to requests it handles, so the faked `/api/cloud/repo` reached the real server. Harness; passes through the proxy of `scripts/cloud-matrix.mjs` | no, harness |


## More repos, Chromium

Run with the build that includes the fixes above. ✅ editor and app render, ⚠️ editor up and app does not render, 🔶 renders but unstyled.

| repo | cold | warm | what happens |
|---|---|---|---|
| arthelokyo/qwind (Qwik) | 🔶 92s | 🔶 31s | renders, no styles; before: undici `markAsUncloneable` crash, config failed to load |
| arthelokyo/astrowind (Astro 7) | ⚠️ 24s | ⚠️ 13s | rolldown's wasm binding falls back to `pnpm i ... on WebContainer` and the dev server exits; `astro dev` itself serves under Node after the top-level-await fix, not reproduced in the browser |
| ixartz/Next-js-Boilerplate | ⚠️ 73s | ⚠️ 54s | Feega appends `--webpack` to a `run-p` script that rejects it (`ERROR: Invalid Option: --webpack`), dev server exits. Launcher, not the VM |
| steven-tey/precedent (Next) | ⚠️ 109s | ⚠️ 46s | runs, throws `MissingPublishableKeyError` (needs Clerk keys) |
| hngngn/shadcn-solid | ⚠️ 66s | ⚠️ 26s | pnpm-style monorepo, Feega asks which of 2 apps to run |
| nuxt-ui-templates/starter | ⚠️ 184s | ⚠️ 63s | `The app has a syntax error: SyntaxError: Invalid or unexpected token` from the entry compile, file not identified |
| jacob-ebey/remix-shadcn | ⚠️ 78s | ⚠️ 28s | npm `ERESOLVE` on `@remix-run/express`; not retried with `--legacy-peer-deps` |
| nuxt/starter | - | - | the repo's root is a set of templates, no `package.json`: not a project |
| pinebasedev/svelteflare, antfu-collective/vitesse, joaopaulomoraes/reactjs-vite-tailwindcss-boilerplate, bakeruk/modern-typescript-monorepo-example | not run | not run | the run was stopped before them |

react-router-template's Deno download from the browser could not be reproduced under Node, so it is unchanged: not fixed.


## Same tab, repo A then repo B

Open `react-crash-2024`, then `vue-crash-2024` in the same tab without reloading.

- Before #2920: the Vue repo's `/app/src` held files from the React repo (Vivari's VFS lives in OPFS and outlived the VM).
- After #2920: each open takes its own VM and empties `/app` before mounting. B sees only its files.

## Other findings

- WebKit never restored dependencies on the warm open of the older runs; since #2919 `keepDeps` falls back to a 10 s timer on Safari, so reloading within 10 s of `ready` means a full install next time.
- Phase `ready` proves neither the editor nor the app. Check the frames.

## Screenshots

Local only, not committed: `<owner>__<repo>__<browser>__<cold|warm>.png`.


## Run 2026-12-03: production build, warm reopen and self-repair

`vite build` then `vite preview` (not `vite dev`: on WebKit the dev server's `/src` and `/node_modules` module requests are not page-owned for the service worker and fail with `Service Worker context closed` on a warm open). Driver: `scripts/cloud-matrix.mjs <owner/repo> <chromium|webkit|webkit-mobile>`, `BASE=<server>`, `INJECT=once|always` to fail `/api/cloud/repo` and watch the repair. The script fronts the app with a local proxy that answers the private tarball and the dashboard bootstrap; the script signs in as `test@dazero.co` with a Supabase admin magic link (`PUBLIC_SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` from `--env-file`), then `/auth/confirm` sets the real cookies. The preview server needs `CLOUD_INVITES=test@dazero.co` and a random `FEEGA_CLOUD_SECRET` given on the command line, never written to a file.

| repo | chromium cold | chromium warm | webkit cold | webkit warm | iPhone 14 cold | iPhone 14 warm |
|---|---|---|---|---|---|---|
| andreabuttarelli/andreabuttarelli.com | ✅ 12s | ✅ 9s | ✅ 14s | ✅ 6s | ✅ 14s | ✅ 6s |
| andreabuttarelli/traidue.com | ✅ 38s | ✅ 28s | ✅ 43s | ✅ 17s | ✅ 46s | ✅ 17s |
| bradtraversy/react-crash-2024 | ✅ 26s | ✅ 12s | ✅ 25s | ✅ 8s | ✅ 23s | ✅ 9s |
| bradtraversy/vue-crash-2024 | ✅ 15s | ✅ 7s | ✅ 14s | ✅ 5s | ✅ 15s | ✅ 5s |

Time = open until `ready`. Self-repair, `INJECT=once`: the first `/api/cloud/repo` answers 502, the open shows "Repairing Feega Cloud…", wipes the Cloud data and reaches `ready` (iPhone 14 13s, Chromium 11s), one report logged. `INJECT=always`: two attempts, then the error screen with `Refusal: injected repo failure` first.


## Run 2026-12-04: the app sees its own root

Bug: the VM serves the app at `/preview/<port>/`, so a client router with base `/` saw that path and rendered its own 404 (vue-crash-2024 showed "404 Not Found"). The matrix only checked "styled", so it passed. Each cell now also asserts a text only the real home shows (`scripts/cloud-matrix-home.mjs`, column `home`).

Mechanism: the launcher starts the Vite dev server with `base: /preview/<port>/` (`FEEGA_VITE_BASE`, from `FEEGA_VM_PREVIEW`), and the Cloud page keeps the prefix for that port instead of stripping it, as it already did for SvelteKit's `kit.paths.base`. The per-framework decision is one table: `PREVIEW_BASE` in `packages/dev-run/src/preview-base.ts`. Routers that read `import.meta.env.BASE_URL` (vue-router's `createWebHistory(import.meta.env.BASE_URL)`) work; routers that hardcode basename `/` do not.

Run: production build and `vite preview`, Chromium, cold, one cell at a time. `home` = the expected text is in the app frame.

| repo | before | after |
|---|---|---|
| bradtraversy/vue-crash-2024 | styled, home false (router 404) | styled, home true |
| bradtraversy/react-crash-2024 | styled, home false | styled, home false: `createBrowserRouter(...)` has no `basename`, Vite `base` does not reach it |
| andreabuttarelli/andreabuttarelli.com | home true | home true (SvelteKit, unchanged) |
| sveltejs/realworld | home true | home true (SvelteKit, unchanged) |
| withastro/blog-tutorial-demo | home true | home true (Astro, unchanged) |
| taunoha/nuxt3-boilerplate | app false, home false | app false, home false: same in both runs, the log shows `unifont` font fetches failing; Nuxt is not touched by this change |

Not covered: React Router framework mode needs `basename` in its config as well as Vite `base`, so it stays `None`. Nuxt, Astro, Next, Gatsby, Angular and CRA are `None` in the table; a row changes to a mechanism only with a cell that proves it.
