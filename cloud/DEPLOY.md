# Serving Feega Cloud under oh.feega.app

Not done. What it takes to move `cloud/` into the web app (`src/`, SvelteKit, `adapter-vercel`).

## Route and isolation headers

Vivari needs `crossOriginIsolated`: the page, its scripts, the service worker and every preview
response carry `COOP: same-origin`, `COEP: require-corp`, `CORP: same-origin`. Only on Cloud
routes: elsewhere COEP breaks Stripe, Supabase avatars and third-party embeds.

| Path | What |
|---|---|
| `/cloud` | the page (`src/routes/cloud/+page.svelte`, from `public/index.html` + `app.js`) |
| `/cloud/core/*`, `/cloud/assets/*` | `@vivari/core` dist, copied to `static/cloud/` at build |
| `/cloud/vendor/npm-pack.bin` | Vivari's npm, a build artifact (not committed; fetched in CI) |
| `/cloud/feega/*` | `npx/dist` as files, replacing `/api/feega` (built before the web app) |
| `/cloud/sw.js` | Vivari's service worker, scope `/cloud/` |

Changes:

1. `src/hooks.server.ts`: one more handle in the `sequence` that sets the three headers when
   `event.url.pathname` starts with `/cloud`. One rule, one place.
2. `vercel.json` `headers`: the same three headers for `source: "/cloud/(.*)"`, because static
   files in `static/cloud/` are served by Vercel's CDN and never reach the hook. Plus
   `Service-Worker-Allowed: /cloud/`.
3. Service worker scope `/cloud/`: the previews become `/cloud/preview/<port>/`. `FEEGA_ENV`
   (`FEEGA_VM_PREVIEW`) and `sveltekit.js` (`kit.paths.base`) take the prefix from one constant.
   Vivari's `Vivari.boot` must be told the SW URL and scope; check its options before moving.
4. Build: `package.json` `build` runs `npm run build --prefix npx` and copies `npx/dist`,
   `@vivari/core/dist` and `npm-pack.bin` into `static/cloud/`. `@vivari/core` moves to the root
   `dependencies`. The ignore list in `vercel.json` `ignoreCommand` must not skip `npx/` and
   `inspect/`.

## GitHub: a GitHub App

Cloud signs in to GitHub as a GitHub App with user-to-server tokens (`cloud/github.mjs`), not
through Supabase: Supabase's GitHub provider is an OAuth App, returns the token once and does not
refresh it, and it cannot limit access to chosen repos.

1. A production GitHub App, owned by the Feega organization, set up as in the README with
   Callback URL `https://oh.feega.app/cloud/auth/github/callback`, Homepage `https://www.feega.app`,
   "Any account". A separate app for local development keeps its localhost callback.
2. Vercel env (production and preview): `GITHUB_APP_CLIENT_ID`, `GITHUB_APP_CLIENT_SECRET`,
   `GITHUB_APP_SLUG`. Preview deployments need their own app or share production's callback.
3. Grants persist: a new table `cloud_github_grants (user_id, org_id, token_encrypted,
   expires_at, refresh_token_encrypted, refresh_expires_at, updated_at)` with RLS on
   `auth_org_ids()`, a new immutable migration, tokens encrypted with a server key. `keeperOf`'s
   `onRenew` writes the row: a refresh token is single-use, so a lost write signs the user out.
4. `src/routes/api/v1/cloud/github/+server.ts` (Bearer/cookie auth via `cli-auth.ts`):
   - `GET repos`, `GET access` → `github(keeper).repos()`
   - `GET repo?repo&ref` → tarball + base commit. The 4.5 MB Vercel response limit is too small for
     a JSON of base64 files: answer a short-lived redirect to the API tarball, or stream the
     `.tar.gz` and untar in the page (`untar.mjs` runs in the browser with `DecompressionStream`).
   - `POST pull` → `github(keeper).pullRequest(...)`
   `github.mjs` moves to `src/lib/server/github/` as TypeScript; its tests move with it, the fetch
   still injected.
5. Public repos without sign-in keep working through the same `repo` endpoint with no token.
6. A refused refresh (revoked or expired refresh token) deletes the row and the page asks to
   connect again. An `AccessError` answers 403 with the install link.

## Rooms

Vercel functions cannot hold WebSockets. Rooms move to the Cloudflare relay as a Durable Object
(see README, "Presence and co-editing"): `relay/src/room.ts`, a `ROOMS` binding in
`relay/wrangler.toml`, a `/room` route in `relay/src/routing.ts`. The page connects to
`wss://<relay host>/room?repo&ref` with a short-lived signed ticket from
`/api/v1/cloud/room-ticket` that carries the user's name and the room key, so the relay trusts
the name without reading Supabase.

## Invite gating

1. `cloud_invites (email, invited_by, created_at)`: a new migration. `post_sources` is the only
   table without `org_id`; this is account-level, so it gets `org_id` of the inviting org and RLS
   like the others, or the check lives behind the service role (declared in
   `src/lib/server/db/service-role-uses.ts`).
2. `src/routes/cloud/+page.server.ts` `load`: no session → redirect to `/login?next=/cloud`;
   session but email not invited → a "Feega Cloud is invite-only" page. The API routes check the
   same function, one place (`src/lib/server/cloud/invited.ts`).
3. Until the table exists, an env allowlist `CLOUD_INVITES` (comma-separated emails) read by
   that same function.

## Checklist

- [ ] hook + `vercel.json` headers for `/cloud`, verified with `crossOriginIsolated === true`
- [ ] SW scope `/cloud/`, preview prefix from one constant
- [ ] build copies `npx/dist`, Vivari dist and `npm-pack.bin` into `static/cloud/`
- [ ] production GitHub App + Vercel env `GITHUB_APP_*`
- [ ] migration `cloud_github_grants`, `cloud_invites`; `npm run db:types`; schema drift check
- [ ] `/api/v1/cloud/github/*` with `github.ts` and its tests
- [ ] room Durable Object on the relay + ticket endpoint
- [ ] invite check on page and API
- [ ] Playwright smoke: open a public Vite repo, edit, patch (the critical path)
- [ ] docs page on docs.feega.app, changelog entry

## Client preview links

Prototype: the page builds the app in the VM (`public/client-preview.js`: framework → build
command and output dir), drops `.map` and `.env*` files, and `POST /api/previews` stores the
output under `cloud/.previews/<id>/site` with `meta.json` (owner, repo, expiry). The link is
`/p/<id>?t=<expiresAt>.<hmac>` (`previews.mjs`, key `FEEGA_CLOUD_SECRET`); the first request
trades the token for an HttpOnly cookie scoped to `Path=/p/<id>`, checked on every file. Root
URLs in HTML (`src`, `href`, `action`) and CSS (`url(/…)`) are rewritten to `/p/<id>/`; URLs
built at runtime in JS are not, so apps with a non-relative base may miss assets.

Production:

1. Files go to Vercel Blob (or Supabase Storage, private bucket) under `previews/<id>/`, uploaded
   from the page with a short-lived client upload token, so the 4.5 MB function body limit does
   not apply. Never public URLs: the route below streams them.
2. A table `cloud_previews (id, org_id, owner_id, repo, expires_at, revoked_at, created_at)`, new
   immutable migration, RLS on `auth_org_ids()`. Revoking sets `revoked_at` and deletes the blobs.
3. `src/routes/p/[id]/[...path]/+server.ts` checks the token or cookie, looks up the row, and
   streams the blob. Better: serve previews from their own subdomain (`<id>.preview.feega.app`)
   so the app runs at `/` with no URL rewriting and no cookie shared with `oh.feega.app`.
4. A cron deletes expired previews and their blobs.
