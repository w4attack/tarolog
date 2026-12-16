# Tarolog

Tarot reading web service (RU/EN): canonical spreads (Card of the Day, Three-Card, Celtic Cross, Horseshoe, Single Pull), one free spread per week for registered users, a Tarot Consultant tab, paid (demo) spreads, an in-app "stars" token, and a role-based admin panel. Mobile-first, dark and light themes. Hosted on GitHub Pages with a Supabase backend.

## Requirements
- Node.js 20+ (LTS recommended)
- Windows/macOS/Linux
- A Supabase project (PostgreSQL + Auth) — needed for accounts and data

## Setup
1. Open the folder: `cd tarolog`
2. Install dependencies: `npm install`
3. Copy `.env.example` to `.env` and fill in the values (names only are listed in the example file).

## Run
`npm run dev`

## Test
`npm test`

## Environment variables
| Name | Purpose | Required |
|---|---|---|
| `VITE_SUPABASE_URL` | Supabase project URL | yes |
| `VITE_SUPABASE_ANON_KEY` | Supabase public anon key | yes |

> Payment gateway (Platega or equivalent) is not connected yet: purchases run in demo mode. Key names for real payments will be added later and must stay server-side only.

## Project structure
```
AGENTS.md        rules for AI agents
spec.md          what we build
plan.md          in what order
progress.md      living status
decisions.md     decisions log
src/
  content/       canonical deck + spreads data
  engine/        drawing/interpretation logic (pure, tested)
  api/           Supabase client (RLS-guarded)
  ui/            pages and components
```
Full structure is created as the project scaffolds (M0).

## Docs
`spec.md` (what), `plan.md` (order), `progress.md` (status), `decisions.md` (why), `AGENTS.md` (rules for AI agents).

## Backup and restore
- Data lives in Supabase (PostgreSQL). Use Supabase's own backups/export; CSV export of reports is available in the admin panel.
- Code is in local Git (this folder). Keep Git as the safety net; tag stable states (`stable-Mx`, `v1.0.0`).
