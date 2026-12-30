# Tarolog

Tarot reading web service (RU/EN): canonical spreads (Card of the Day, Single Pull, Three-Card, Celtic Cross, Horseshoe), one free spread per week for registered users, a Tarot Consultant tab, paid (demo) spreads, an in-app "stars" token, and a role-based admin panel. Mobile-first, dark and light themes. Hosted on GitHub Pages with a Supabase backend.

## Requirements
- Node.js 20+ (LTS recommended)
- Windows/macOS/Linux
- A Supabase project (PostgreSQL + Auth) — for live accounts and data

## Setup
1. Open the folder: `cd tarolog`
2. Install dependencies: `npm install`
3. Copy `.env.example` to `.env` and fill in the values (names only are listed in the example file).

## Commands
- Run dev server: `npm run dev`
- Test all: `npm test`
- Test one file: `npm test -- <path>`
- Type-check: `npm run typecheck`
- Lint: `npm run lint` (strict `tsc -b`, per D-016)
- Production build: `npm run build`
- Preview production build: `npm run preview`

## Environment variables
| Name | Purpose | Required |
|---|---|---|
| `VITE_SUPABASE_URL` | Supabase project URL | yes (for live data) |
| `VITE_SUPABASE_ANON_KEY` | Supabase public anon key | yes (for live data) |

> Payment gateway (Platega or equivalent) is not connected yet: purchases run in demo mode. Key names for real payments will be added later and must stay server-side only.

## Features
- Catalog and detail pages for five canonical spreads; draws follow the 78-card canon (~1/3 reversed).
- Reading flow with localized interpretations, favorites, and reading history.
- Tarot Consultant: optional question (max 300 chars), card count 1/3/7/10, save to history.
- Weekly free spread (atomic claim per ISO week), paid-spread demo purchase with idempotent order + entitlement.
- Sign-in/sign-up page (`/auth`) with username + password (3–24 chars: Latin letters, digits, underscore), validation, and clear unavailable state when Supabase env is not configured. Usernames map to an internal `@tarolog.local` Auth address; linking a real email is marked "in development" in profile. Blocked accounts are signed out on sign-in/restore and shown a localized block message; RLS denies their protected actions.
- Stars: balance and ledger; spending UI is greyed "in development" (feature toggle).
- RU/EN with RU default, local + per-account persistence, RU fallback for missing strings.
- Dark/light/system theme with OS default and reload persistence; admin-configurable theme control (icon / words / slider) and favorites icon (heart / bookmark) per browser.
- Admin panel (lazy-loaded chunk): roles, users, grants, content overrides, spreads/prices, feature toggles, pricing, transactions log, stats dashboard with CSV export.
- Feature toggles and inactive spreads wired into user screens; staff routes fail closed with 403 for guests.

## Current runtime status (important)
- Without `.env`, the app boots in **guest/demo mode** and `/auth` shows an unavailable notice with disabled fields. With `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` set, auth, profile, language, theme, stars, purchase, weekly, favorites and history are wired to Supabase; guest and signed-in live smoke checks passed.
- Admin content/pricing/spreads/toggles APIs are wired live. The transactions log read API is wired for owner/admin/moderator (matching its RLS read policy). Roles, users, grants and stats use live RPC adapters backed by `supabase/migrations/0004_admin_rpc.sql`, applied to the hosted project on 2026-12-24. Admin stars issue/adjust (`/admin/stars` page + RPC adapter) and purchase `transaction_log` logging were applied to hosted on 2026-12-30 (`0006_stars_admin.sql`, `0005_purchase_transaction_log.sql`); anon RPC calls return 401, authenticated non-staff list returns `[]` and change returns 403. Blocked-account enforcement (`0007_blocked_enforcement.sql`) is live: `is_active_user()` RLS helper gates personal/staff policies, client sign-in/restore rejects blocked accounts with a localized message. Guest `/admin` returns 403; staff-role browser smoke is pending a staff account.
- `supabase/migrations/0001_init.sql` (15 tables + RLS), `0002_mvp.sql`, `seed.sql`, `0003_api_grants.sql`, `0004_admin_rpc.sql`, `0005_purchase_transaction_log.sql`, `0006_stars_admin.sql` and `0007_blocked_enforcement.sql` must be applied to a live Supabase project (hosted project has all seven).
- Username sign-up is live: hosted Auth "Confirm email" is disabled (2026-12-30) so `<username>@tarolog.local` accounts are confirmed immediately; live smoke passed (sign-up, profile row, display-name save, sign-out, uppercase-username sign-in). Custom SMTP is still not configured (built-in Supabase email is rate-limited and only sends to team addresses), so real-email linking/password reset email remain pending.
- Demo purchases record orders/entitlements only; no real money is processed.
- Remaining decisions/config: custom SMTP provider + verified sender (Owner registered Mailjet 2026-12-24; Brevo proposed as fallback, credentials pending), `weekly_spread` and spread prices, staff-role browser smoke of the live admin RPCs and `/admin/stars` plus a real blocked-user check (needs a staff account), and GitHub Pages host config (`site_url` is still `http://localhost:3000`). T-914 dependency upgrade is complete (`npm audit` 0 vulnerabilities).

## Project structure
```
AGENTS.md          rules for AI agents
spec.md            what we build
plan.md            task order and status
progress.md        living status / handoff
decisions.md       decisions log
index.html         Vite entry + pre-paint theme/language script
src/
  content/         canonical 78-card deck + spreads data
  engine/          draw/interpretation logic (pure, tested)
  catalog/         catalog loading/filtering
  api/             ports + Supabase adapters (RLS-guarded) and admin services
  i18n/            strings, language provider, RU fallback
  theme/           theme provider and persistence
  pages/           route pages (admin pages under pages/admin)
  ui/              components, admin shell/pages, CSV helpers
  db/              migration/seed checks
supabase/
  migrations/      0001_init.sql (schema + RLS)
  seed.sql         generated seed data
artifacts/         browser visual check screenshots
prompts/           handoff/reviewer/orchestrator prompts
```

## Tests and quality
- `npm test`: **1314 tests / 123 files, all passing** (Vitest + Testing Library + happy-dom).
- `npm run lint`, `npm run typecheck`, `npm run build`: green.
- Final headless Edge visual check (390x844 and 1440x900): home light/dark, theme words/slider modes, favorites bookmark icon, `/auth`, guest profile/favorites/history, consultant, spread detail and reading; 0 horizontal overflow, 0 console errors; screenshots in `artifacts/redesign-*.png`.
- Performance smoke on the catalog: FCP ~0.33s mobile / ~0.14s desktop, initial transfer ~85 KB, 2 resources (local preview). Lighthouse CLI is not installed in the repo; run it separately if a full score is required.
- Browser checks use headless Edge via Playwright from the local skills folder; temporary scripts live outside the repo.

## Deployment (GitHub Pages + Supabase)
- Workflow `.github/workflows/deploy.yml` runs on push to `master` or manually (Actions → Deploy to GitHub Pages → Run workflow): `npm ci`, lint/typecheck, tests, build, then deploy `dist/`.
- One-time setup:
  1. Push the repo to GitHub with default branch `master`, repo name `tarolog` (Vite `base: '/tarolog/'`); if the repo name differs, update `base` in `vite.config.ts`.
  2. Repo → Settings → Pages → Build and deployment → Source: **GitHub Actions**.
  3. Repo → Settings → Secrets and variables → Actions → Variables: add `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` (public build-time values; never put `service_role` in the frontend).
  4. Supabase Dashboard → Authentication → URL Configuration: set Site URL to `https://<username>.github.io/tarolog/` and add the same URL to Redirect URLs.
- Routing uses `HashRouter`, so GitHub Pages needs no SPA rewrite rules. Site URL: `https://<username>.github.io/tarolog/`.
- Apply Supabase migration/seed before enabling live adapters; never bypass RLS or move staff checks client-side. Do not commit `.env`.

## Vercel deployment (primary) + GitHub mirror
The same app is deployed in two places (same code, same Supabase project, same accounts):
- **Vercel (primary)** — `vercel.json` sets the build (`npm run build`, output `dist`); `vite.config.ts` detects `VERCEL` and serves from `/` (root). Import the GitHub repo in Vercel (or deploy with a Vercel token) and add Environment Variables `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` (Production + Preview). Preview deployments are created automatically for every push/PR.
- **GitHub Pages (mirror)** — `.github/workflows/deploy.yml` builds with base `/tarolog/` and force-pushes `dist` to the `gh-pages` branch; repo Variables `VITE_SUPABASE_URL` / `VITE_SUPABASE_ANON_KEY` are required (Settings → Secrets and variables → Actions → Variables). Pages source: **Deploy from a branch** → `gh-pages` / `/ (root)`. Site URL: `https://<username>.github.io/tarolog/` (for this repo: `https://w4attack.github.io/tarolog/`).
- Update Supabase Dashboard → Authentication → URL Configuration (Site URL + Redirect URLs) to include the Vercel production URL and the GitHub Pages URL. Never put `service_role` in frontend env vars or commit `.env`.
- GitHub Pages and Vercel both use `HashRouter`, so no server-side SPA rewrite rules are required (Vercel still includes a fallback rewrite).

## Admin settings (interface 1 / interface 2)
- Open `/admin` as a staff user (`owner`/`admin`/`moderator`/`support`). The gear button opens the floating dark **Settings** overlay (default) without changing the URL; enable **Redirect mode** (General) to open the same settings on `/admin/settings` instead.
- Sections: General (display prefs + redirect mode), Appearance (admin interface 1/2, density Comfortable/Compact/Focus, admin theme, site/admin theme sync), Activity / Audit (transactions with actor usernames), Access (roles, users, grant), Workspace (content, spreads, pricing + subscription plans, features), System (stars, stats).
- Admin theme is separate from the site theme by default (dark on first open); the header has separate theme toggle buttons on the site and in admin, and the Appearance section can link them into one value per user. Preferences persist in `localStorage` and in `profiles.admin_prefs`.
- Subscription plans are editable in Workspace → Pricing & subscriptions (add/edit/delete rows: name, price, currency, period month/year/forever; saved to `app_config.subscription_plans`; owner/admin only).
- **Staff credentials example (seed/config, never hardcode in production):** a starter staff account can be generated with a random username like `adm_9x4k2m` and a strong random password (16+ chars), then its profile role set to `owner` via SQL/seed; change the password after the first sign-in and never commit real credentials. A local staff account `owner_093wp3` (role `owner`) was provisioned for the Owner; its password is not stored in the repo.

## Docs
`spec.md` (what), `plan.md` (order), `progress.md` (status), `decisions.md` (why), `AGENTS.md` (rules for AI agents), `prompts/HANDOFF.md` (continuation prompt).

## Backup and restore
- Data lives in Supabase (PostgreSQL). Use Supabase's own backups/export; CSV export of reports is available in the admin panel.
- Code is in local Git (this folder). Keep Git as the safety net; tag stable states (`stable-Mx`, `v1.0.0`).
