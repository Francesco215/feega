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

Without it, public repos open and the header says "sign in unavailable, set GITHUB_APP_CLIENT_ID".
With it: the repo field lists the repos you gave Feega access to (private included), private
tarballs are fetched with your token, and "open pull request" commits the edits on a
`feega/<id>` branch and opens a PR.

Feega signs in as a **GitHub App**, so each user picks which repos it can reach.

1. GitHub → Settings → Developer settings → GitHub Apps → New GitHub App.
2. Homepage URL `http://localhost:4700`.
3. Callback URL `http://localhost:4700/auth/github/callback` (use the port you run on).
4. **Expire user access tokens**: on.
5. **Request user authorization (OAuth) during installation**: on.
6. Webhook → **Active**: off.
7. Repository permissions: **Contents** read and write, **Pull requests** read and write,
   **Metadata** read-only (set automatically). Nothing else.
8. Where can this GitHub App be installed: "Any account" to let others use it, "Only on this
   account" for yourself.
9. Create it, then "Generate a new client secret". The slug is the last part of the app's
   public URL `https://github.com/apps/<slug>`.

```bash
GITHUB_APP_CLIENT_ID=Iv23... GITHUB_APP_CLIENT_SECRET=... GITHUB_APP_SLUG=feega-cloud npm start
```

| Env | What |
|---|---|
| `GITHUB_APP_CLIENT_ID` | the app's Client ID (not the App ID) |
| `GITHUB_APP_CLIENT_SECRET` | a client secret generated on the app page |
| `GITHUB_APP_SLUG` | builds the install link `https://github.com/apps/<slug>/installations/new` |

Tokens expire after 8 hours: the server refreshes them with the refresh token before expiry or on
a 401, in `keeperOf` (`github.mjs`). Tokens stay on the server (in memory, lost on restart); the
browser holds only an httpOnly session cookie.

After installing, GitHub returns to the callback with `installation_id` and `setup_action`: a
signed-in user goes back to `/`, anyone else to `/auth/github`.

| Route | What |
|---|---|
| `GET /auth/github`, `GET /auth/github/callback`, `POST /auth/logout` | GitHub App user authorization, state checked against the session; install returns handled |
| `GET /api/me` | `unavailable`, `signed-out` or `signed-in` with the login and `installUrl` |
| `GET /api/repos` | the repos of every installation you can see |
| `GET /api/access` | `{ repos, needsInstall, installUrl }`: `needsInstall` when no repo is reachable, to show "Give Feega access to your repos" |
| `GET /api/repo` | files and base commit; through the API with your token when signed in |
| `POST /api/pull` | blobs → tree on the base commit → commit → `refs/heads/feega/<id>` → PR; answers the PR URL |

A repo the app cannot reach answers `403 { error, installUrl }`.

## Presence and co-editing

Pages that open the same repo and branch join one room (`/room?repo=&ref=`, WebSocket, in memory,
`rooms.mjs`). Names are the GitHub login.

Joining needs a signed-in session whose GitHub user can read the repo (`access.mjs`: `GET
/repos/{repo}` with the user token, verdict cached 5 minutes per session and repo). Guests and
users without access get `{ kind: 'refused' }` and a sign-in button back to the same `/open`
link; guests still open public repos fresh. `/api/connect` issues a code under the same rule.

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
