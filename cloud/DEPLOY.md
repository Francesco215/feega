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

## GitHub: reuse the existing sign-in

The login already offers GitHub through Supabase (`src/routes/login/+page.server.ts`,
`oauthSignIn`). Supabase returns the GitHub token only once, as `provider_token` in the code
exchange, and does not refresh it.

1. A "Connect GitHub" action for Cloud: `signInWithOAuth({ provider: 'github', options: { scopes:
   'repo', redirectTo: '/auth/callback?next=/cloud' } })`, reusing `oauthSignIn` with a scopes
   argument (Supabase's GitHub provider settings already hold the client ID and secret, so no
   second OAuth app).
2. `src/routes/auth/callback/+server.ts`: after `exchangeCodeForSession`, if the session has a
   `provider_token` and `next` is `/cloud`, store it server-side. A new table
   `cloud_github_tokens (user_id, org_id, token_encrypted, scopes, created_at)` with RLS on
   `auth_org_ids()`, a new immutable migration, the token encrypted with a server key. Never in a
   cookie readable by the page, never in the client.
3. `src/routes/api/v1/cloud/github/+server.ts` (Bearer/cookie auth via `cli-auth.ts`):
   - `GET repos` → `github(token).repos()`
   - `GET repo?repo&ref` → tarball + base commit. The 4.5 MB Vercel response limit is too small for
     a JSON of base64 files: answer a short-lived redirect to the API tarball, or stream the
     `.tar.gz` and untar in the page (`untar.mjs` runs in the browser with `DecompressionStream`).
   - `POST pull` → `github(token).pullRequest(...)`
   `github.mjs` moves to `src/lib/server/github/` as TypeScript; its tests move with it, the fetch
   still injected.
4. Public repos without sign-in keep working through the same `repo` endpoint with no token.
5. A 401 from GitHub (token revoked) deletes the row and the page asks to connect again.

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
- [ ] `oauthSignIn` with `repo` scope; callback stores `provider_token` encrypted
- [ ] migration `cloud_github_tokens`, `cloud_invites`; `npm run db:types`; schema drift check
- [ ] `/api/v1/cloud/github/*` with `github.ts` and its tests
- [ ] room Durable Object on the relay + ticket endpoint
- [ ] invite check on page and API
- [ ] Playwright smoke: open a public Vite repo, edit, patch (the critical path)
- [ ] docs page on docs.feega.app, changelog entry
