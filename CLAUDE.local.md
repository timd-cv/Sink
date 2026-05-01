# CLAUDE.local.md — Fork-specific context

This file is local-only context for working on this fork of
[miantiao-me/Sink](https://github.com/miantiao-me/Sink). It's separate from
`CLAUDE.md` (which is a symlink to the upstream-maintained `AGENTS.md`) so
fork-specific notes don't conflict on every upstream sync.

## What this fork is

A branded deployment of Sink for Central Valley. The branding changes are:

- **Logo**: `https://assets.central-valley.com/cv/CV_Circle.png` (used in
  `app/layouts/default.vue`, `layers/dashboard/app/components/dashboard/sidebar/AppSidebar.vue`,
  `layers/dashboard/app/components/dashboard/sidebar/NavUser.vue`).
- **`app/app.config.ts`**: `title: 'CV Link Shortner'`,
  `email: timd@central-valley.com`, CV description and image. Upstream's
  `github`, `twitter`, `telegram`, etc. social fields are intentionally absent.
- **`wrangler.jsonc`** / **`nuxt.config.ts`**: deployment config for CV's
  Cloudflare setup. These files never conflict with upstream.

## Known brand-affecting files (re-check after every upstream sync)

Upstream frequently iterates on UI. After each sync, verify branding survived in:

1. `app/app.config.ts` — title/email/description/image
2. `app/layouts/default.vue` — logo `<img src="">`
3. `layers/dashboard/app/components/dashboard/sidebar/AppSidebar.vue` — logo
4. `layers/dashboard/app/components/dashboard/sidebar/NavUser.vue` — avatar

If upstream restructures again and components disappear, search for any
remaining `/sink.png` or `sink.cool` references and port branding into
wherever they moved.

## Entra (OIDC) auth — fork addition

This fork adds optional Microsoft Entra (Azure AD) login + multi-user
account management to the dashboard. Gated by `NUXT_PUBLIC_AUTH_MODE`:

- `NUXT_PUBLIC_AUTH_MODE=token` (default in nuxt.config.ts) —
  upstream-compatible single-token auth. No behavior change vs upstream.
- `NUXT_PUBLIC_AUTH_MODE=oidc` (current production setting in
  wrangler.jsonc) — Entra OIDC login + per-user sessions + role
  management (admin/user). Bearer token still works for API/CLI access.

**Required env vars when `NUXT_PUBLIC_AUTH_MODE=oidc`** (production
values are set in `wrangler.jsonc` `vars` block, except the secret which
is set via `wrangler secret put`):

- `NUXT_OIDC_TENANT_ID`
- `NUXT_OIDC_CLIENT_ID`
- `NUXT_OIDC_CLIENT_SECRET` — **must be set as a Worker secret** via
  the Cloudflare dashboard. CLI `wrangler secret put` can silently
  upload an empty value when stdin isn't a TTY (e.g. via pnpm wrapper),
  so the dashboard is the safe path. Read at runtime directly from
  `event.context.cloudflare.env` because Nitro's `useRuntimeConfig`
  override mechanism drops the value for nested-secret config keys on
  Workers — see `server/utils/auth/oidc.ts` `completeLogin`.
- `NUXT_OIDC_REDIRECT_URI` — must match the Entra app registration
  redirect URI exactly (currently `https://gocv.pro/api/auth/callback`).
- `NUXT_OIDC_ADMIN_EMAILS` — comma-separated bootstrap admins.
  First-login users matching get `admin` role; everyone else gets
  `user` and can be promoted from `/dashboard/users`.

**Storage:** sessions and user records live in the existing `KV` binding
under `session:{id}`, `user:{oid}`, and `oidc:state:{state}` prefixes —
no new bindings.

**Entra app registration:** Web platform (not SPA), redirect URI set to
`https://gocv.pro/api/auth/callback`. ID tokens / implicit grant not
required (we use auth code + PKCE).

### Files added by the fork (zero upstream conflict — these don't exist upstream)

- `shared/schemas/user.ts`
- `server/utils/auth/check.ts`, `oidc.ts`, `session.ts`, `users.ts`, `types.ts`
- `server/api/auth/login.get.ts`, `callback.get.ts`, `logout.post.ts`, `me.get.ts`
- `server/api/users/index.get.ts`, `[oid].patch.ts`
- `app/composables/useCurrentUser.ts`
- `layers/dashboard/app/pages/dashboard/users.vue`
- `layers/dashboard/app/components/dashboard/users/Table.vue`

### Files modified for OIDC integration (re-check after every upstream sync)

| File                                                               | What we changed                                    |
| ------------------------------------------------------------------ | -------------------------------------------------- |
| `server/middleware/2.auth.ts`                                      | Now delegates to `authenticateRequest()`           |
| `nuxt.config.ts`                                                   | Added `oidc` block + `public.authMode`; removed `/` prerender so home redirect works |
| `layers/dashboard/app/middleware/auth.global.ts`                   | Branches on `authMode`                             |
| `layers/dashboard/app/components/login/index.vue`                  | "Sign in with Microsoft" button                    |
| `layers/dashboard/app/components/dashboard/Logout.vue`             | Calls `/api/auth/logout`                           |
| `layers/dashboard/app/components/dashboard/sidebar/AppSidebar.vue` | Conditional Users nav item                         |
| `layers/dashboard/app/composables/dashboard.ts`                    | `users` route entry                                |
| `app/utils/api.ts`                                                 | `credentials: 'include'` in OIDC mode              |
| `i18n/locales/en-US.json`                                          | Added `nav.users` key                              |
| `package.json`                                                     | Added `jose` dependency                            |
| `app/composables/useGithubStats.ts`                                | Guarded against missing `app.config.github` (fork removed it) |

If upstream rewrites any of these on a future sync, re-port the OIDC
branches. The branches are gated on `authMode === 'oidc'`, so when
`AUTH_MODE=token` they fall through to upstream-equivalent behavior.

## Upstream sync workflow

- **Upstream remote**: `https://github.com/miantiao-me/Sink.git` (add as
  `upstream` if missing — see `scripts/sync-upstream.sh`).
- **Automated**: `.github/workflows/sync-upstream.yml` runs Mondays 13:00
  UTC. Opens a PR on clean merges, an issue labeled `sync-conflict` when
  manual resolution is needed.
- **Manual**: `./scripts/sync-upstream.sh` — creates backup branch, fetches
  upstream, attempts merge, prints next steps.
- **Backup branches**: each manual sync creates `pre-upstream-merge-YYYY-MM-DD`
  preserving pre-merge state. Keep these around as safety nets; prune old
  ones manually once a sync is verified in production.

## Build & deploy

- Node >= 22 required (see `.node-version`). `pnpm install && pnpm build`.
- **Deploy command: `pnpm deploy:worker`** — gocv.pro is a Cloudflare
  Worker (no longer Pages, see history). `pnpm deploy:pages` exists
  in package.json from upstream but is not used.
- Custom domain `gocv.pro` is attached to the Worker via Cloudflare
  dashboard → Workers & Pages → sink → Domains & Routes. DNS records
  are auto-managed.
- Production bindings (defined in `wrangler.jsonc`):
  - `KV` namespace `66ac4d162db941c6832f1396bc36bcf7` (the only KV in
    the account; both prod data and OIDC sessions/users live here).
  - `ANALYTICS` (Workers Analytics Engine, dataset `sink`).
  - `AI` (Workers AI, remote mode).
  - `ASSETS` (static assets from `.output/public`).
- **No R2 binding** — R2 isn't enabled on this Cloudflare account.
  `NUXT_DISABLE_AUTO_BACKUP=true` and the cron triggers are removed
  for this reason. If R2 gets enabled later, restore the `r2_buckets`
  block and `triggers.crons` in `wrangler.jsonc` and flip
  `NUXT_DISABLE_AUTO_BACKUP=false`.
- Secrets are set via Cloudflare dashboard (Workers → sink →
  Variables and Secrets). CLI `wrangler secret put` can fail silently
  when stdin isn't a TTY — see history note below.
- Secrets needed for the sync workflow: **none beyond `GITHUB_TOKEN`** (auto-provided).

## History notes

- **2026-04-21**: First big upstream sync after long drift. Was 177 commits
  behind upstream v0.2.8. Upstream had done a "Refactor by Opus" that
  deleted `app/components/layouts/Header.vue`, `Footer.vue`, and
  `app/components/dashboard/Breadcrumb.vue` — their content moved into
  `app/layouts/default.vue` (inline header/footer) and
  `layers/dashboard/` (sidebar + PageBreadcrumb). Branding was ported to
  the new locations. Pre-merge state preserved at branch
  `pre-upstream-merge-2026-04-21`. Upstream's `issue-assistant.yml`
  workflow was dropped (not applicable to the fork).

- **2026-04-30**: Major migration. Three things happened:

  1. **Added Entra OIDC auth + multi-user management** (commit
     `316b015`). See "Entra (OIDC) auth" section above.

  2. **Migrated deployment from Cloudflare Pages to Workers**. The Pages
     project `sink` had been broken for ~9 months (last successful
     deploy 9 months prior — auto-build pipeline silent). The fork's
     `wrangler.jsonc` was already configured for the `cloudflare-module`
     Workers preset, so the migration was: update KV namespace ID to
     production (`66ac...` — the local placeholder `ef93...` didn't
     exist anywhere), drop R2 binding (R2 not enabled), `pnpm deploy:worker`,
     attach `gocv.pro` as Custom Domain on the Worker, then delete the
     stale Pages project.

  3. **Fixed pre-existing fork-only crash in `useGithubStats`** (commit
     `316b015`). Upstream calls `app.config.github.replace(...)`. The
     fork removed `github` from `app.config.ts`, which was crashing
     every page on initial render with
     `Cannot read properties of undefined (reading 'replace')`. Guarded
     the composable so missing field returns 0 stats.

  **Lessons learned (worth re-checking on future syncs):**

  - **CLI secret upload can fail silently.** `pnpm wrangler secret put`
    in a non-TTY context auto-answered "yes" to a worker-creation prompt
    and uploaded *empty* values for the secrets, with a "Success!"
    output. Symptom: secret keys present in `Object.keys(env)` but their
    values are empty strings. Always set production secrets via the
    Cloudflare dashboard (Workers → sink → Variables and Secrets), not
    the CLI.
  - **Nitro `useRuntimeConfig` env override drops nested secrets** on
    Cloudflare Workers. `NUXT_OIDC_CLIENT_SECRET` was correctly mapped
    to `runtimeConfig.oidc.clientSecret` for vars but left empty when
    set via secret. Work around by reading
    `event.context.cloudflare.env.NUXT_OIDC_CLIENT_SECRET` directly —
    see `server/utils/auth/oidc.ts`.
  - **`event.path` includes the query string.** Caused two bugs:
    `isAuthPublicPath` exact-match failed for `/api/auth/login?redirect=…`
    (fixed by splitting on `?`), and the home redirect's
    `event.path === '/'` check failed for `/?cb=…` cache-bust queries
    (not a real bug — cache-bust just made it look like one in tests).
  - **`/` was prerendered** by upstream's `routeRules`, baking a static
    `index.html` that Cloudflare's static asset handler served before
    the redirect middleware could run. Removed the rule (commit
    `b7f522b`) so `NUXT_HOME_URL` redirect works.
  - The fork's `wrangler.jsonc` had a placeholder KV ID
    (`ef93d42dc...`) inherited from upstream's example config — never
    pointed at real production KV. So local builds and dev never
    touched real data. (No data loss occurred since prod was on Pages
    with its own KV ID `66ac4d...`.)
