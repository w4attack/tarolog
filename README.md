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
- Sign-in/sign-up page (`/auth`) with validation, email-confirmation state, and clear unavailable state when Supabase env is not configured.
- Stars: balance and ledger; spending UI is greyed "in development" (feature toggle).
- RU/EN with RU default, local + per-account persistence, RU fallback for missing strings.
- Dark/light/system theme with OS default and reload persistence; admin-configurable theme control (icon / words / slider) and favorites icon (heart / bookmark) per browser.
- Admin panel (lazy-loaded chunk): roles, users, grants, content overrides, spreads/prices, feature toggles, pricing, transactions log, stats dashboard with CSV export.
- Feature toggles and inactive spreads wired into user screens; staff routes fail closed with 403 for guests.

## Current runtime status (important)
- Without `.env`, the app boots in **guest/demo mode** and `/auth` shows an unavailable notice with disabled fields. With `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` set, the auth page signs in/up through `AuthService`.
- Profile/stars/purchase/weekly/favorites/history flows are reachable through props and component tests; their live adapters still need Owner-approved RPC/policies and live wiring. Staff admin pages require a live staff role API for browser checks (guest `/admin` → 403 verified).
- `supabase/migrations/0001_init.sql` (15 tables + RLS) and `supabase/seed.sql` must be applied to a live Supabase project. The schema requires Owner-approved server-side RPC/policies for live star issuance/adjust, admin writes, and `transaction_log` writes.
- Demo purchases record orders/entitlements only; no real money is processed.
- Remaining Owner decisions: SQL `profiles` DELETE revoke / staff-read policy review (D-016), adding a sign-up profile-row trigger / `app_config` loader, and server-side RPC wiring. T-914 dependency upgrade is complete (`npm audit` 0 vulnerabilities).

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
- `npm test`: **1197 tests / 98 files, all passing** (Vitest + Testing Library + happy-dom).
- `npm run lint`, `npm run typecheck`, `npm run build`: green.
- Final headless Edge visual check (390x844 and 1440x900): home light/dark, theme words/slider modes, favorites bookmark icon, `/auth`, guest profile/favorites/history, consultant, spread detail and reading; 0 horizontal overflow, 0 console errors; screenshots in `artifacts/redesign-*.png`.
- Performance smoke on the catalog: FCP ~0.33s mobile / ~0.14s desktop, initial transfer ~85 KB, 2 resources (local preview). Lighthouse CLI is not installed in the repo; run it separately if a full score is required.
- Browser checks use headless Edge via Playwright from the local skills folder; temporary scripts live outside the repo.

## Deployment
- Static build output: `dist/` (Vite `base: '/tarolog/'`, matching GitHub Pages project path).
- Routing uses `HashRouter`, so GitHub Pages needs no SPA rewrite rules.
- Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` at build time for live data.
- Apply Supabase migration/seed before enabling live adapters; never bypass RLS or move staff checks client-side.

## Docs
`spec.md` (what), `plan.md` (order), `progress.md` (status), `decisions.md` (why), `AGENTS.md` (rules for AI agents), `prompts/HANDOFF.md` (continuation prompt).

## Backup and restore
- Data lives in Supabase (PostgreSQL). Use Supabase's own backups/export; CSV export of reports is available in the admin panel.
- Code is in local Git (this folder). Keep Git as the safety net; tag stable states (`stable-Mx`, `v1.0.0`).
