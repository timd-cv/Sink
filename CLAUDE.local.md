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
- Deploy via Cloudflare: `pnpm deploy:pages` or `pnpm deploy:worker`.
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
