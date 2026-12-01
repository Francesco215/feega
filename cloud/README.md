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

`PORT=4710 npm start` serves it on another port.

`npm-pack.bin` is Vivari's vendored npm (`npm run vendor:npm` in a Vivari checkout). Without it,
`npm install` cannot run in the VM.

## GitHub sign-in (optional)

Without it, public repos open and the header says "sign in unavailable, set GITHUB_CLIENT_ID".
With it: the repo field lists your repos (private included), private tarballs are fetched with
your token, and "open pull request" commits the edits on a `feega/<id>` branch and opens a PR.

1. GitHub → Settings → Developer settings → OAuth Apps → New OAuth App.
2. Homepage URL `http://localhost:4700`, Authorization callback URL
   `http://localhost:4700/auth/github/callback` (use the port you run on).
3. Generate a client secret, then start the server with both values:

```bash
GITHUB_CLIENT_ID=... GITHUB_CLIENT_SECRET=... npm start
```

The app asks for the `repo` scope: it is the only scope that reads private repos and pushes the
PR branch. The token stays on the server (in memory, lost on restart); the browser holds only an
httpOnly session cookie.

| Route | What |
|---|---|
| `GET /auth/github`, `GET /auth/github/callback`, `POST /auth/logout` | OAuth web flow, state checked against the session |
| `GET /api/me` | `unavailable`, `signed-out` or `signed-in` with the login |
| `GET /api/repos` | your repos, most recently pushed first |
| `GET /api/repo` | files and base commit; through the API with your token when signed in |
| `POST /api/pull` | blobs → tree on the base commit → commit → `refs/heads/feega/<id>` → PR; answers the PR URL |

## Presence and co-editing

Pages that open the same repo and branch join one room (`/room?repo=&ref=`, WebSocket, in memory,
`rooms.mjs`). Names are the GitHub login, or `guest-N`.

- The editor iframe posts its selection to the page (`inspect/src/webview/embedder.ts`: only a
  same-origin parent, so never VS Code); the page sends it to the room.
- The header lists who is in, and "ada is editing App.jsx:12"; the page posts the others to the
  editor as `peers`, which draws their outline and name on the element.
- Every 1.5 s, while someone else is in the room, the page diffs its VM's sources against what it
  last sent or took, and sends the changed files; the others write them into their VM and the dev
  server hot-reloads. Last write wins, per file. A scan, not `fs.watch`: writes made by processes
  inside the VM do not reach Vivari's host-side watchers.

Moving the room to the Cloudflare relay (`relay/`): the room is one Durable Object per room key,
the way `relay/src/session.ts` is one per share session. `rooms.mjs` is its state (members,
`select`, `write`, `leave`); `attachRooms` becomes the Worker routing `/room` upgrades to
`env.ROOMS.idFromName(roomKeyOf(repo, ref))`, with the WebSocket Hibernation API holding the
sockets. The page only changes the room URL. Names come from the account session instead of
`guest-N`.

## How it works

| Step | Where |
|---|---|
| repo tarball from `codeload.github.com` (no CORS), untarred, returned as JSON | `server.mjs` `/api/repo` |
| `npx/dist` (launcher + webview) as JSON, mounted at `/feega` | `server.mjs` `/api/feega` |
| project mounted at `/app`, `npm install --ignore-scripts` | `public/app.js` |
| lockfile entries of native packages (esbuild, rollup, lightningcss, bcrypt) lose `resolved` so the VM installs their wasm builds | `public/lockfile.js` |
| SvelteKit gets `kit.paths.base = /preview/<port>` and the port keeps its prefix in the service worker | `public/sveltekit.js` |
| `node /feega/cli.cjs /app --port 4000 --no-open` with `FEEGA_VM_PREVIEW` and `FEEGA_TELEMETRY=0` | `public/app.js` |
| the editor socket accepts the tunneled (origin-less) socket; the app URL becomes `/preview/<port>/` | `npx/src/vm.ts` |
| the webview keeps the app's path prefix when it opens a route | `inspect/src/webview/app-address.ts` |
| export: VM files vs the mounted ones, as a unified diff | `public/patch.js` |

The page is served with `COOP: same-origin` and `COEP: require-corp`, as Vivari needs.

## Tests

```bash
npm test --prefix cloud
```
