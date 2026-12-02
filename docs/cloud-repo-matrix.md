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
| andreabuttarelli/andreabuttarelli.com | ✅ 14s | ✅ 9s | ✅ 15s | ❌ harness | ✅ 16s | ❌ harness |
| sveltejs/realworld | ✅ 37s | ✅ 17s | ✅ 28s | ✅ 28s | ✅ 26s | ✅ 26s |
| mattjennings/sveltekit-blog-template | ⚠️ 58s | ⚠️ 23s | ⚠️ 48s | ⚠️ 54s | ⚠️ 44s | ⚠️ 44s |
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

## Failures

| cell | error | cause | ours |
|---|---|---|---|
| sveltekit-blog-template, all | dev server exits: `TypeError: Cannot read properties of undefined (reading 'getRandomValues')` at `node/lib/crypto.js` `fillRandom`, from esbuild 0.18's `wasm_exec.js` | Vite 4 brings esbuild 0.18: the in-process patch does not match its `main.js`, and the child's `globalThis.crypto` shim reaches a Vivari `crypto` that has no `webcrypto` | no, Vivari. Not fixed |
| vite-vanilla-js-template, all | dev server starts, preview shows `Preview timed out` | the install now passes through the `--legacy-peer-deps` retry; the first preview request never completes | not diagnosed |
| react-router-template, all | `the dev server did not answer on port` | `@netlify/vite-plugin` downloads Deno from `dl.deno.land` from the browser: CORS | no, repo plugin in a browser VM |
| property-pulse, all | `Cannot read properties of undefined (reading 'sort')` in `HomeProperties.jsx` | the app needs a database the VM has not got | no, repo needs its env |
| webkit, intermittent: react-crash-2024 warm and property-pulse warm in the matrix; on re-run react-crash-2024 cold took 195 s and passed warm in 7 s, property-pulse cold got no phase in 950 s | no phase, or a slow `ready` | WebKit worker or service worker hang, cold or warm, not specific to reopening. Not fixed by the service worker change | Vivari or WebKit, open |
| iPhone 14 warm: blog-tutorial-demo | `ready`, app frame empty | one cell, not reproduced elsewhere | unknown |
| andreabuttarelli.com warm, webkit and iPhone 14 | `[failed]` about 2 s after the repo fetch | the Playwright route that fakes `/api/cloud/repo` is registered a second time for the warm page. Harness | no, harness |

## Same tab, repo A then repo B

Open `react-crash-2024`, then `vue-crash-2024` in the same tab without reloading.

- Before #2920: the Vue repo's `/app/src` held files from the React repo (Vivari's VFS lives in OPFS and outlived the VM).
- After #2920: each open takes its own VM and empties `/app` before mounting. B sees only its files.

## Other findings

- WebKit never restored dependencies on the warm open of the older runs; since #2919 `keepDeps` falls back to a 10 s timer on Safari, so reloading within 10 s of `ready` means a full install next time.
- Phase `ready` proves neither the editor nor the app. Check the frames.

## Screenshots

Local only, not committed: `<owner>__<repo>__<browser>__<cold|warm>.png`.
