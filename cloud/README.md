# Feega Cloud prototype

Paste a public GitHub repo, and the page copies it into an in-browser Node VM
([Vivari](https://www.npmjs.com/package/@vivari/core) `1.3.8`), installs it, and runs the real
`npx feega` launcher inside the VM. The editor is the same webview as the extension; edits are
written to the VM's files and the dev server hot-reloads. "download patch" exports a unified diff
of what changed.

Not the production web app: nothing here is deployed.

## Run

```bash
npm run build --prefix npx         # builds npx/dist, which the VM runs
cd cloud
npm install
mkdir -p vendor && cp <vivari checkout>/packages/studio/public/vendor/npm-pack.bin vendor/
npm start                          # http://localhost:4700
```

`npm-pack.bin` is Vivari's vendored npm (`npm run vendor:npm` in a Vivari checkout). Without it,
`npm install` cannot run in the VM.

## How it works

| Step | Where |
|---|---|
| repo tarball from `codeload.github.com` (no CORS), untarred, returned as JSON | `server.mjs` `/api/repo` |
| `npx/dist` (launcher + webview) as JSON, mounted at `/feega` | `server.mjs` `/api/feega` |
| project mounted at `/app`, `npm install --ignore-scripts` | `public/app.js` |
| lockfile entries of native packages (esbuild, rollup, lightningcss, bcrypt) lose `resolved` so the VM installs their wasm builds | `public/lockfile.js` |
| SvelteKit gets `kit.paths.base = /preview/<port>` and the port keeps its prefix in the service worker | `public/sveltekit.js` |
| Next.js runs on webpack with `@next/swc-wasm-nodejs` linked where Next looks for it; a `next.config` wrapper adds Feega's source loader, since the VM's `node` ignores `NODE_OPTIONS` and `fork` drops `--require` | `public/nextjs.js` |
| `node /feega/cli.cjs /app --port 4000 --no-open` with `FEEGA_VM_PREVIEW` and `FEEGA_TELEMETRY=0` | `public/app.js` |
| the editor socket accepts the tunneled (origin-less) socket; the app URL becomes `/preview/<port>/` | `npx/src/vm.ts` |
| the webview keeps the app's path prefix when it opens a route | `inspect/src/webview/app-address.ts` |
| export: VM files vs the mounted ones, as a unified diff | `public/patch.js` |

The page is served with `COOP: same-origin` and `COEP: require-corp`, as Vivari needs.

## Tests

```bash
npm test --prefix cloud
```
