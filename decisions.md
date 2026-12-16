# decisions.md: Decision log

## D-001 Stack: Vite + React + TypeScript + Supabase
- Date: 2026-12-16 | Decided by: agent (approved by Owner: yes)
- Context: The Owner wants a fast, well-optimized site working on any device; hosting is GitHub Pages (static). Accounts across devices and real SQL were chosen.
- Options: 1) Vite + React + TS + Supabase (pros: fast, boring, ideal for static hosting, true SQL+auth; cons: none major for this size) 2) Next.js (pros: SSR, SEO; cons: heavier for GitHub Pages, overkill) 3) Astro (pros: content sites; cons: weaker for an interactive web app).
- Decision: Vite + React + TypeScript + Supabase (PostgreSQL + Auth + RLS).
- Reason: fastest load on phones, simple mental model, fits GitHub Pages, real multi-device accounts and SQL.
- Consequences / revisit when: adding SSR/SEO needs later; payment gateway (Platega) gets integrated.
- Status: active

## D-002 Authentication: email + password via Supabase Auth
- Date: 2026-12-16 | Decided by: Owner | Approved by: Owner: yes
- Context: The Owner explicitly wants one account usable from several devices ("вариант B"), rejecting browser-only local storage.
- Options: 1) Supabase accounts (multi-device) 2) local storage only (no multi-device).
- Decision: Supabase Auth, email + password.
- Reason: multi-device login is a must; Supabase gives it with RLS.
- Status: active

## D-003 Payments: demo mode v1, real gateway later
- Date: 2026-12-16 | Decided by: Owner | Approved by: Owner: yes
- Context: The Owner already chose a payment service (Platega or equivalent) but has no account/docs yet; prices and subscriptions to be set later.
- Options: 1) demo purchase now, clean gateway interface, connect Platega later 2) connect Platega immediately (blocked: no docs/keys).
- Decision: v1 records demo orders and unlocks entitlements; gateway interface designed so Platega plugs in without redesign.
- Consequences / revisit when: Owner provides Platega docs/API keys, or an alternative service.
- Status: active

## D-004 Admin panel: protected web section, not a local-only tool
- Date: 2026-12-16 | Decided by: Owner (option A) | Approved by: Owner: yes
- Context: Owner wants role hierarchy (owner > admin > moderator/support), stats, manual grants — but they feared secrets leaking from GitHub Pages.
- Options: 1) admin as a protected section of the web app, gated server-side by roles + RLS 2) local-only PC tool (breaks multi-role access).
- Decision: admin is part of the app, invisible to non-staff; protection is server-side (Supabase RLS), not client-side hiding.
- Reason: only server-side rules can really protect a static host; supports multiple staff roles/devices.
- Status: active

## D-005 Free spread: both modes, admin-configurable
- Date: 2026-12-16 | Decided by: Owner ("сделай и то и то") | Approved by: Owner: yes
- Context: "1 free spread per week for registered users"; unclear which type.
- Options: A) spread-of-the-week free for all; B) any spread free once a week per user.
- Decision: support both, configurable in admin; server-side atomic claim.
- Status: active

## D-006 Interpretations: canonical static content first, toggles for later
- Date: 2026-12-16 | Decided by: Owner (option A) | Approved by: Owner: yes
- Context: Where do card meanings come from.
- Options: 1) canonical built-in meanings (offline, no cost) 2) AI-generated (needs API/cost, external).
- Decision: canonical static content in v1; admin can later toggle other interpretation sources (greyed "in development").
- Status: active

## D-007 Deck: classic Rider-Waite 78 cards, extensible model
- Date: 2026-12-16 | Decided by: Owner | Approved by: Owner: yes
- Context: which deck and whether to support more.
- Decision: canonical 78-card deck ships; data model (deck field) allows adding others later via admin (greyed).
- Status: active

## D-008 Languages: RU + EN, default RU
- Date: 2026-12-16 | Decided by: Owner | Approved by: Owner: yes
- Decision: full RU and EN support, default Russian, persisted per account/device.
- Status: active

## D-009 Token: in-app "stars"
- Date: 2026-12-16 | Decided by: Owner | Approved by: Owner: yes
- Context: internal currency/token to exist from v1; purpose to be decided later.
- Decision: name "stars"; balance + ledger in v1; admin can issue/adjust; spending UI greyed "in development".
- Status: active

## D-010 Spreads initial set
- Date: 2026-12-16 | Decided by: Owner ("да, пока что этого хватит") | Approved by: Owner: yes
- Decision: Card of the Day (1), Single Pull (1), Three-Card past-present-future (3), Horsehoe (7), Celtic Cross (10); list editable in admin later.
- Status: active
