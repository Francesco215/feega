# Feega Cloud repo matrix

Run 2026-12-01/02, local `vite dev` on :5199, `@vivari/core` 1.3.8, dev at `be9530520` (#2919 iOS reload, #2920 per-open VM). Playwright 1.65: Chromium, WebKit, WebKit with the iPhone 14 profile.

## How it was driven

- Entry: the real deep link `/app/cloud/open?repo=<owner/name>`, same client code as production.
- Auth: a local, uncommitted patch in `src/hooks.server.ts` returns a fake user when `import.meta.env.DEV && FEEGA_MATRIX_EMAIL` is set, with `CLOUD_INVITES` set to the same address. Not committed, not pushed. No GitHub grant, so public repos come from `codeload.github.com`.
- Private repos (`traidue.com`, `andreabuttarelli.com`): Playwright answers `/api/cloud/repo` with the tarball fetched in Node via `gh auth token` (GET only).
- Cold: fresh browser context (empty IndexedDB/OPFS). Warm: second page in the same context after the first closed (dep cache may hit).
- ✅ = phase `ready` and the app dev server did not exit. ⚠️ = editor up, app dev server exited. Time = `ready` in `feegaCloud.timings`; in brackets, install or restore duration. ² = re-run after #2920 merged and the harness fix for private repos.

## Matrix

| repo | chromium cold | chromium warm | webkit cold | webkit warm | iPhone 14 cold | iPhone 14 warm |
|---|---|---|---|---|---|---|
| andreabuttarelli/traidue.com | ✅ 38s (install 28s)² | ✅ 25s (restore 13s)² | ✅ 43s (install 35s) | ✅ 40s (install 32s) | ✅ 44s (install 36s)² | ✅ 43s (install 35s)² |
| andreabuttarelli/andreabuttarelli.com | ✅ 11s (install 7s)² | ❌ failed² | ✅ 13s (install 9s)² | ❌ failed² | ✅ 12s (install 8s)² | ❌ failed² |
| sveltejs/realworld | ✅ 39s (install 37s) | ✅ 16s (install 10s) | ✅ 37s (install 36s) | ✅ 24s (install 23s) | ✅ 36s (install 35s)² | ✅ 21s (install 20s)² |
| mattjennings/sveltekit-blog-template | ❌ failed | – | ❌ failed | – | ❌ failed | – |
| bradtraversy/react-crash-2024 | ⚠️ editor 15s, app exits | ⚠️ editor 10s, app exits | ⚠️ editor 17s, app exits | ⚠️ editor 20s, app exits | ⚠️ editor 18s, app exits | ⚠️ editor 21s, app exits |
| bradtraversy/vue-crash-2024 | ✅ 10s (install 7s) | ✅ 5s (restore 2s) | ✅ 11s (install 10s) | ✅ 10s (install 9s) | ✅ 12s (install 10s) | ✅ 10s (install 9s) |
| Barata-Ribeiro/vite-vanilla-js-template | ❌ failed | – | ❌ failed | – | ❌ failed | – |
| bradtraversy/property-pulse | ✅ 29s (install 26s) | ✅ 16s (restore 10s) | ✅ 31s (install 29s) | ✅ 31s (install 30s) | ✅ 31s (install 28s) | ✅ 29s (install 28s) |
| withastro/blog-tutorial-demo | ✅ 17s (install 15s) | ✅ 9s (restore 4s) | ✅ 16s (install 15s)² | ✅ 16s (install 15s)² | ✅ 16s (install 15s) | ✅ 18s (install 17s) |
| taunoha/nuxt3-boilerplate | ✅ 37s (install 35s)² | ✅ 25s (restore 17s)² | ✅ 52s (install 51s) | ✅ 51s (install 50s) | ✅ 53s (install 51s) | ✅ 48s (install 47s) |
| netlify/react-router-template | ✅ 23s (install 20s)² | ✅ 15s (restore 8s)² | ✅ 29s (install 26s)² | ✅ 28s (install 26s)² | ✅ 29s (install 27s) | ✅ 28s (install 26s) |

Repos: SvelteKit 2 new (`traidue.com` Kit 2.48, `sveltejs/realworld` Kit 2.52), SvelteKit 2 old (`andreabuttarelli.com` Kit 2.15), SvelteKit 1 (`mattjennings/sveltekit-blog-template`), Vite+React (`react-crash-2024`), Vite+Vue (`vue-crash-2024`), Vite vanilla (`vite-vanilla-js-template`), Next app router (`property-pulse`, Next 14.1), Astro (`blog-tutorial-demo`), Nuxt 3 (`nuxt3-boilerplate`), React Router 8 (`netlify/react-router-template`).

Phases, typical: repo fetch 0.3 s public, 2 to 5 s private (via API); mount 1 to 2 s cold, 4 to 11 s when a dep snapshot is read; install 7 to 51 s; Feega start about 0.6 s; editor iframe painted 1 to 7 s after `ready`.

## Same tab, repo A then repo B

Open `react-crash-2024`, then `vue-crash-2024` in the same tab without reloading.

- Before #2920: the Vue repo's `/app/src` held `App.jsx`, `main.jsx`, `pages`, `layouts` from the React repo. Cause: Vivari's VFS lives in OPFS (`vv-vfs`) and outlives the VM, and `once(bootCloudVm)` gave every open the same VM, so the mount merged into A's tree. A fresh VM alone did not help: B still saw A's files.
- After #2920 (merged into dev): each open takes its own VM (previous one torn down, spare from page load used once) and empties `/app` before mounting. B sees only its files.

## Failures

| cell | error | cause | ours |
|---|---|---|---|
| react-crash-2024, every cell | `RangeError: Maximum call stack size exceeded at nowNs ... Object.hrtime ... Object.now`, then `failed to load config from /app/vite.config.js`, `feega: the dev server exited (1)`. Log also: `esbuild-wasm in-process patch did NOT apply ... (version drift)` | Vivari runtime: `performance.now` and `process.hrtime` call each other; esbuild patch out of date for the esbuild in Vite 5 | no, Vivari |
| mattjennings/sveltekit-blog-template, all | `npm error notarget No matching version found for rollup@^3.27.1` | `npm view rollup@^3.27.1` resolves 3.30.0 outside. The VM's npm or its registry access returns an incomplete packument. Repo has only `pnpm-lock.yaml`, so npm resolves fresh | no, Vivari npm |
| vite-vanilla-js-template, all | `npm error ERESOLVE` (eslint 10 vs `eslint-plugin-import` peer `^9`) | Same failure with local npm 11.12.1: the repo's own `package.json` is inconsistent | no, repo. `--legacy-peer-deps` would open it |
| chromium warm: traidue, nuxt, react-router (run 1), andreabuttarelli.com (run 2) | `VivariError: Vivari.boot() did not complete within 60000ms. The kernel worker never reported ready` | Second page right after the first closed. Not reproduced in isolation (vue and nuxt, close after 8 s or 30 s, and two tabs at once all booted). Suspect the closed page's workers still holding OPFS handles under load | unclear, Vivari side most likely |
| webkit: react-router cold (run 1), webkit-mobile: realworld cold (run 1) | `npm: process worker failed to start (worker terminated without an error message)`, page errors `Service Worker context closed` | Intermittent WebKit worker or service worker termination. Passed on re-run | no, WebKit or Vivari, flaky |
| webkit: astro warm (run 1) | timeout after 300 s with no phase | same flake. Passed on re-run | no |
| andreabuttarelli.com warm, webkit and webkit-mobile | `[failed] +250ms` with an empty error | Only with the Playwright route that fakes `/api/cloud/repo` for a private repo, registered a second time for the warm page. traidue.com with the same route passes. Harness suspect | not shown |
| andreabuttarelli.com chromium (run 1), private repos on webkit-mobile (run 1) | `GitHub answered 404`, `TypeError: Load failed` | Harness: `page.route` with a glob missed the request. Fixed with `context.route` and a predicate (run 2) | no, harness |

## Other findings

- WebKit never restored dependencies on the warm open (always `install`). Since #2919, `keepDeps` waits for `requestIdleCallback`, which Safari lacks, so it falls back to a 10 s timer. The harness closes the page about 9 s after `ready`, so nothing is saved. On Safari and iOS, reloading within 10 s of `ready` means a full install next time. Chromium restores (warm 5 to 25 s versus cold 10 to 38 s).
- Phase `ready` does not mean the app runs: on react-crash-2024 the editor is up and the app dev server has exited. Nothing in `timings` or the phase says so.

- Phase `ready` does not mean the editor drew: on 2026-12-02 a bad import (`badgeOf`) left the editor frame blank on every cell while the matrix stayed green. Check the editor frame for content, not only the phase.

## Screenshots

All in `/private/tmp/claude-501/-Users-andreabuttarelli-Documents-GitHub-dazero/1ef646a9-66cd-4872-b3d2-4ba2df96ee08/scratchpad/matrix/`, named `<owner>__<repo>__<browser>__<cold|warm>.png` (last run of each cell), plus `sametab-A-then-B.png`.
