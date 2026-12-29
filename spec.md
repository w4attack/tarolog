# spec.md: Specification — Tarolog

- Project name: Tarolog
- Version of this spec: 1.1 | Date: 2026-12-16 | Status: DRAFT (waiting for Owner approval) | Updated 2026-12-29: FR-1/FR-2 switched to username login with email linking marked "in development" (Owner request)

## 1. Overview

Tarolog is a bilingual (RU/EN) tarot web application. A user opens canonical tarot spreads (readings), purchases one-time spreads (payment is a demo for now, a real gateway comes later), keeps spread history and favorites, and uses a "Tarot Consultant" tab where the user asks a question, "draws" cards and gets an interpretation. The app has an admin panel with role hierarchy (owner/admin/moderation/support), statistics and analytics, manual spread grants, a config-based content system, and an internal token "stars". Dark and light themes. Minimalistic, simple design; mobile-first, works on phones and desktops.

## 2. Goals and non-goals

**Goals**
- G-1: Deliver canonical tarot content: the classic 78-card Rider-Waite deck and canonical spreads with card position meanings.
- G-2: Let a user open a paid spread (one-time purchase) and, if entitled, open it for free.
- G-3: Provide a "Tarot Consultant" section: ask a question, draw cards, read the interpretation.
- G-4: Profiles: history, favorites, language, theme, stars balance.
- G-5: Admin panel usable only by authorized roles; the Owner is the "owner" role inside it.
- G-6: In-app token "stars", present from v1 (balance/ledger); spending features are marked "in development".
- G-7: Dark and light themes; Russian and English languages.
- G-8: Mobile-first responsive UI that runs correctly on phones and desktops.
- G-9: Admin feature toggles; inactive/unreleased features render greyed with a "in development" hint.

**Non-goals (explicitly NOT in this version)**
- NG-1: Real money processing. The demo purchase flow only records orders; no external payment runs. Real gateway (Platega or equivalent) is designed at the interface level and connected later by the Owner.
- NG-2: AI-generated interpretations. All card meanings are canonical, static content.
- NG-3: More than one deck. The data model allows adding decks later, but only the canonical deck ships.
- NG-4: Mobile native apps (iOS/Android). Web only, installed-as-PWA is out of scope.
- NG-5: Public user-generated content, chat, comments, social features.
- NG-6: Full RBAC administration web UI beyond role management (see FR-10).
- NG-7: Monetization of "stars" (buying stars with money).

## 3. Users and scenarios

- User type A: Visitor / registered user (client).
- User type B: Staff — roles: owner, admin, moderator, support.
- User type C: The Owner — the single "owner" role account.

- Scenario S-1 (browse and draw): Visitor opens the site → sees the spread catalog → opens a spread card → draws (or is prompted to sign in) → cards are drawn per canon → reads the interpretation → saves the spread to favorites (if signed in).
- Scenario S-2 (consultant): Signed-in user opens "Tarot Consultant" → types a question → draws N cards → reads the interpretation → the reading is saved in history.
- Scenario S-3 (purchase, demo): User opens a paid spread → taps "Buy" (demo) → sees a confirmation → the spread is unlocked and linked to the account → appears in history.
- Scenario S-4 (weekly free spread): A registered user uses their one free spread per week (mode configurable in admin: "spread of the week" or "any spread free once a week").
- Scenario S-5 (admin): Owner/support signs in → the admin section appears → manages roles, users, manual grants, content, stats, transactions, stars.

## 4. Functional requirements

### FR-1: Authentication (MUST)
- Description: Sign up / sign in / sign out with username + password via Supabase Auth. One account works across multiple devices. Linking a real email is planned for profile settings and is shown as "in development" until implemented.
- Acceptance criteria:
  - AC-1.1: Given a new username (3–24 chars: Latin letters, digits, underscore) and password, when sign-up is submitted, then the account is created and the user is signed in.
  - AC-1.2: Given a registered user, when valid username and password are submitted, then the user is signed in on any device.
  - AC-1.3: Given a signed-in user, when sign-out is requested, then the session is closed and protected areas are inaccessible.
  - AC-1.4: Given a signed-out user, when a protected action is attempted (favorites, purchases), then the app prompts to sign in.
- Edge cases: wrong password (clear error), already-registered username, invalid username, empty fields, no internet (Supabase-offline = action fails with a readable message). Sign-up must complete without email confirmation while email linking is unavailable.

### FR-2: Profile (MUST)
- Description: Signed-in user has a profile: display name, language, theme, stars balance, spread history, favorites list, and an Email row marked "in development" (email linking will be added later).
- Acceptance criteria:
  - AC-2.1: Given a signed-in user, when the profile is opened, then all profile fields are shown (Email shows the "in development" marker).
  - AC-2.2: Given a signed-in user, when display name/language/theme are changed, then they persist on the account.
  - AC-2.3: Given a signed-in user with history, when history is opened, then past readings are listed with date and spread.
- Edge cases: empty profile = sensible placeholder; removed items update the list.

### FR-3: Canonical deck and card meanings (MUST)
- Description: A canonical 78-card deck (22 Major + 56 Minor, four suits, court cards). Each card has: name RU/EN, keywords RU/EN, upright and reversed interpretations RU/EN, arcana, suit, number.
- Acceptance criteria:
  - AC-3.1: The deck contains exactly 78 cards. All fields are present for every card in both languages.
  - AC-3.2: Upright and reversed interpretations exist for every card in both languages.
  - AC-3.3: Data is validated (no duplicates, no empty required fields, arcana/suit/number consistent).
- Edge cases: admin can edit meanings later (FR-14); content must never break drawing.

### FR-4: Spreads catalog (MUST)
- Description: Catalog of canonical spreads. Initial set: Card of the Day (1), Three-Card (past-present-future), Celtic Cross (10), Horseshoe (7), and single-card pull. Each spread: key, name RU/EN, number of positions, position meanings RU/EN, optional pricing.
- Acceptance criteria:
  - AC-4.1: Catalog lists all spreads with name and card count; a spread opens its detail page.
  - AC-4.2: Each spread shows its position meanings in the current language.
  - AC-4.3: A spread marked inactive does not appear in the user catalog.
- Edge cases: empty catalog = friendly empty state; unknown spread id = 404 page.

### FR-5: Drawing and reading engine (MUST)
- Description: A spread draw follows tarot canon: shuffle the full deck, draw without replacement, each position gets exactly one card, card orientation (upright/reversed) is random and canonical.
- Acceptance criteria:
  - AC-5.1: Drawing a spread returns exactly the spread's card count, all cards unique.
  - AC-5.2: Each drawn card has an orientation; resulting interpretation exactly matches card + position meaning + orientation.
  - AC-5.3: Drawing twice yields different results (not deterministic).
  - AC-5.4: Interpretation is generated for the exact drawn state (never mixes up positions).
- Edge cases: card count must fit the spread; repeated draws in one session are independent.

### FR-6: Tarot Consultant (MUST)
- Description: Separate tab. User asks a question, picks (or uses default) card count, draws cards, reads a structured interpretation tying the question, cards and positions.
- Acceptance criteria:
  - AC-6.1: Given a question typed and a draw requested, then N unique cards are drawn and an interpretation is shown.
  - AC-6.2: The reading is saved to the user's history when signed in.
  - AC-6.3: The question is optional but recommended; an empty question is allowed with a hint.
- Edge cases: very long question (truncated/limited), rapid repeated draws, signed-out user (ask to sign in to save).

### FR-7: Purchase (one-time spread) — demo (MUST)
- Description: Paid spreads have a price (currency/labels configurable later). For v1 the purchase is a demo: tapping "Buy" records an order and unlocks the spread, without real money.
- Acceptance criteria:
  - AC-7.1: Given a paid spread and no entitlement, when "Buy" is tapped, then an order is recorded and the spread is unlocked for the user.
  - AC-7.2: Given an unlocked spread, then it can be opened without being asked to buy again.
  - AC-7.3: The purchase is recorded in the transactions log (FR-16).
- Edge cases: double-tap buy → single order (idempotency); signed-out user → sign-in prompt before buy.
- Payment integration note: the code has a payment gateway interface (place-order) designed so a real gateway (Platega or equivalent) can be connected by the Owner later without redesign (NG-1).

### FR-8: Weekly free spread (MUST)
- Description: Signed-in users get 1 free spread per week. Behavior is admin-configurable with two modes:
  - Mode A "spread of the week": all signed-in users may open the admin-chosen spread for free once per week.
  - Mode B "choose any": a signed-in user may open any single paid spread for free once per week.
- Acceptance criteria:
  - AC-8.1: In each mode the free entitlement resets weekly (week boundary configurable; default Monday UTC).
  - AC-8.2: Using the weekly free spread deducts the allowance; the second free use in the same week is blocked with a readable message and the next reset date.
  - AC-8.3: Signing in on another device respects the same weekly allowance (server-side).
- Edge cases: first use mid-week, week boundary crossing, guest user (no allowance).

### FR-9: Favorites (MUST)
- Description: Signed-in users can save spreads (and/or specific readings) to favorites and remove them; favorites persist on the account.
- Acceptance criteria:
  - AC-9.1: Given a signed-in user, when a spread/reading is favorited, then it appears in the favorites list on the account; when unfavorited, it is removed.
  - AC-9.2: Favorites are the same across devices (server-stored).
- Edge cases: double-tap favorite (idempotent), signed-out user (prompt to sign in).

### FR-10: Roles and hierarchies (MUST)
- Description: Role hierarchy: owner > admin > moderator/support. Owner can create/revoke roles. RBAC gates every protected server operation.
- Acceptance criteria:
  - AC-10.1: The Owner account exists and holds the "owner" role; it cannot be demoted/removed from within the product.
  - AC-10.2: An owner can grant/revoke "admin", "moderator", "support" to existing users.
  - AC-10.3: A user without a staff role cannot access any admin section or admin API (server-enforced).
  - AC-10.4: Admin can manage moderator/support but not the owner or other admins.
- Edge cases: revoking a role mid-session → that user loses access immediately (server-enforced).

### FR-11: Users management (admin) (MUST)
- Description: Admin section lists users with search and block/unblock.
- Acceptance criteria:
  - AC-11.1: Given an admin/owner, when the users list is opened, then users are listed with role, name, email, status.
  - AC-11.2: When a user is blocked, they cannot sign in or perform protected actions.
  - AC-11.3: Search filters users by name/email.
- Edge cases: owner cannot be blocked; blocked user message is readable.

### FR-12: Manual spread grant (admin) (MUST)
- Description: Staff with permission can manually unlock any spread for a specific user (e.g. support cases).
- Acceptance criteria:
  - AC-12.1: Given a user and a spread, when a grant is recorded, then the user can open that spread without paying.
  - AC-12.2: Grants are recorded in the transactions log with the granting staff member.
- Edge cases: granting an already-unlocked spread is idempotent.

### FR-13: Statistics and analytics (admin) (MUST)
- Description: Dashboard with stats: revenue-like totals (annotated as non-monetary in demo), active users, popular spreads, draw counts. CSV export of a report.
- Acceptance criteria:
  - AC-13.1: Given data, when the dashboard is opened, then the key metrics are shown for a selectable period.
  - AC-13.2: When "export CSV" is tapped, then a valid CSV file downloads with the report rows.
- Edge cases: empty data period shows zeros, not errors.

### FR-14: Content management and feature toggles (admin) (MUST)
- Description: Admin can edit card meanings/deck and the list/active state and pricing labels of spreads; can enable/disable product features. Inactive/unreleased features render greyed with "in development".
- Acceptance criteria:
  - AC-14.1: Editing a card meaning saves and the reading engine uses the edited text.
  - AC-14.2: Setting a spread inactive removes it from the user catalog.
  - AC-14.3: Toggling a feature (e.g. stars spending) shows it greyed with "in development" hint to users, not active.
- Edge cases: invalid edited content (empty meaning) is rejected with a message.

### FR-15: Pricing and subscriptions config (admin) (MUST)
- Description: Admin sets prices/labels for spreads and the subscription model (price, period). For v1 these are data only; subscription charging is demo/disabled.
- Acceptance criteria:
  - AC-15.1: Admin can save spread price and subscription model config.
  - AC-15.2: The user catalog shows configured prices.
- Edge cases: missing price label → default; unset pricing hides price.

### FR-16: Transactions log (admin) (MUST)
- Description: Chronological log of all money/order-like events: purchases (demo), grants, stars movements.
- Acceptance criteria:
  - AC-16.1: Every purchase (FR-7), grant (FR-12) is appended to the log with user, item, type, timestamp.
  - AC-16.2: Log is filterable by type/user and paginated.
- Edge cases: no events → empty state; large log → pagination works.

### FR-17: Stars (token) balance (MUST)
- Description: In-app token "stars". Each user has a balance and a ledger. Issuance by admin is possible; spending is "in development" (greyed).
- Acceptance criteria:
  - AC-17.1: Profile shows the stars balance.
  - AC-17.2: Admin can issue/adjust stars to a user; the change is recorded in the ledger (FR-16).
  - AC-17.3: Stars spending UI is present but labelled "in development" and disabled unless the feature toggle is on.
- Edge cases: adjustments cannot take balance below 0 (rejected), ledger is append-only.

### FR-18: Themes (MUST)
- Description: Dark and light themes; user choice persists per account/device; system preference honored by default.
- Acceptance criteria:
  - AC-18.1: Toggling the theme changes the whole UI instantly and persists.
  - AC-18.2: Default follows OS preference on first visit.
- Edge cases: never-persisted guest theme = system default; no flash of wrong theme on load.

### FR-19: Languages (MUST)
- Description: Russian and English; default Russian; toggle available; choice persists per account/device.
- Acceptance criteria:
  - AC-19.1: All user-facing strings are translated; no mixed-language UI.
  - AC-19.2: Switching language updates the whole UI instantly and persists.
  - AC-19.3: Default is Russian for guests; signed-in users keep their saved choice across devices.
- Edge cases: missing translation is not silently empty (falls back to the default language).

### FR-20: Responsive mobile-first layout (MUST)
- Description: Layout works on phones (~390x844) and desktops; touch-friendly, readable text, no horizontal overflow.
- Acceptance criteria:
  - AC-20.1: The full primary flow (browse → draw → read) is usable on a mobile viewport.
  - AC-20.2: The same flow is usable on a desktop viewport; no broken layout, no console errors.
- Edge cases: small screens with long text; landscape phones.

## 5. Data and rules

- Entities (Supabase/PostgreSQL): `profiles`, `roles`, `deck_cards`, `spreads`, `spread_positions`, `readings`, `reading_cards`, `favorites`, `orders`, `entitlements`, `weekly_claims`, `star_ledger`, `transaction_log`, `feature_flags`, `app_config`.
- Storage: Supabase managed PostgreSQL database; GitHub Pages hosts the static build. Backups: Supabase daily backup (documented); export CSV is available.
- Money/currency: demo purchase — no real money; store `price_amount` + `currency_code` (single currency for now, configurable). Rule: never mix currencies. Orders are non-monetary in v1 and labelled as demo.
- Dates: UTC internally, display in local time. Week boundary for free spread: default Monday 00:00 UTC (configurable).
- Rounding: no arithmetic needed in v1; stars are integers; price amounts as decimal with 2 digits.
- Languages: RU/EN; all content fields exist in both; default RU.
- Role rule: owner is unique, cannot be demoted/deleted by the product.
- Limits: question length ≤ 300 chars; reading history kept (no auto-delete in v1).
- Import/export: admin CSV export of stats/transactions; deck content lives in code/DB seeds, editable via admin.

## 6. Tech stack and architecture

- Language/framework: TypeScript + React 18 + Vite (SPA, static export). Why: boring, popular, fast, ideal for GitHub Pages; simple for a small team.
- Storage: Supabase (PostgreSQL + Auth + Row Level Security). Why: real SQL and accounts without owning a server; works with a static frontend; the Owner chose accounts for multi-device use.
- Auth: Supabase Auth with username + password; the username maps to a deterministic internal address (`<username>@tarolog.local`) because Supabase Auth requires an email; real email linking is "in development".
- Hosting: GitHub Pages (public static). Admin data protection relies on Supabase RLS (server-side), not on hiding files.
- Styling: minimalistic; CSS variables for dark/light themes; no heavy UI framework (plain CSS/CSS modules), custom minimal components.
- i18n: lightweight i18n (e.g. react-i18next or a minimal custom store) with RU/EN.
- Main modules:
  - `content/` — canonical deck + spreads data and seeds.
  - `engine/` — drawing/interpretation logic (pure, unit-testable).
  - `api/` — Supabase client, RLS-guarded queries.
  - `ui/` — pages/components (catalog, spread, consultant, profile, admin, theme/i18n).
- External services: Supabase. Payment gateway (Platega/equivalent): placeholder interface only, not connected (NG-1).
- Secrets needed (NAMES ONLY): `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`. (Later when real payments connect: `PLATEGA_*` — server-side only, never in the static client.)

## 7. UI / UX

- Screens and flows: Landing/home → Spread catalog → Spread detail → Draw/Reading result → Save to favorites. Consultant tab → ask → draw → reading. Profile (history, favorites, settings). Admin dashboard + sub-sections (users, content, pricing, transactions, stars, stats). Auth screens (sign in/up).
- Devices: mobile-first (phones ~390x844), desktop supported, both verified visually.
- Look and feel: minimalistic, calm, simple; clear typography; obvious buttons; dark/light themes; no clutter.
- Accessibility: readable contrast in both themes, focus states, semantic HTML, touch targets ≥ 44px.
- Languages: RU/EN with a switcher; default RU.

## 8. Non-functional requirements

- Performance: first render fast (small bundle, code-split admin), 60fps interactions, lazy-load heavy sections; Lighthouse ≥ 90 (mobile) as a target.
- Security and privacy: Supabase RLS on all tables; staff-only data never served to guests; secrets only in `.env` (ignored by git); no secrets/real keys in code or the static build; input validation; no personal data beyond profile.
- Reliability / offline: app requires network for data; graceful error states with retry; no data corruption on connection loss.
- Compatibility: modern evergreen browsers (last 2 versions), Android Chrome, iOS Safari; responsive behavior across phones/tablets/desktop.

## 9. Errors and edge cases

- Empty state: catalog/history/favorites/logs show a friendly empty message with an action.
- Wrong input: invalid username/password → readable error; empty meaning edits → rejected; negative stars → rejected.
- No internet: a readable offline/connection error with retry; no silent failures.
- Very large data: stats/log tables are paginated/filtered; CSV export streams without freezing the page.
- Repeated actions: double-tap buy/favorite/purchase is idempotent (single order/ledger entry).
- Concurrent use: same account on two devices — data reads are consistent; weekly claim is server-side atomic (no double free use).
- Unknown id / deleted item: friendly 404 / "item removed".

## 10. Out of scope / future ideas

- Real payment processing (Platega/equivalent), real subscription charging, top-up of stars with money, second decks, PWA install, mobile apps, user content, social features, email marketing.

## 11. Open questions

- Q-1: Exact prices and subscription period for spreads: defined by the Owner on first real checkout; structure supports it from v1. (Owner; blocking: no)
- Q-2: Platega account/docs/API keys aren't available yet — real integration needs them. Until then, demo mode. (Owner; blocking: no)
- Q-3: Exact list of extra admin features beyond the base set (configurable later). (Owner; blocking: no)
- Q-4: Icon/name/branding — final brand name/logo: can be `Tarolog` for now. (Owner; blocking: no)

## 12. Definition of Done (whole project)

- [ ] All MUST requirements implemented; acceptance criteria covered by passing tests.
- [ ] Full test suite green; no skipped/failing tests.
- [ ] Visual check passed: mobile (390x844) + desktop; primary flows OK; no browser console errors.
- [ ] Independent review done (new chat, `prompts/REVIEWER.md`); findings fixed as new tasks.
- [ ] README lets a stranger install and run it.
- [ ] No secrets in the repository; `.env.example` present with names only.
- [ ] Final tag `v1.0.0`; handover note written.

## 13. Glossary

- Spread (расклад): a fixed layout of tarot card positions, each with its own question/meaning.
- Reading: the result of a draw — the cards + interpretations for a spread.
- Upright / reversed: card orientation. Canon rule: roughly one-third of a draw is reversed; each reversed card generally weakens/alters the meaning.
- Major/Minor Arcana: the 22 "major" cards vs the 56 "minor" cards of the deck.
- Stars (звёзды): internal token/gamification unit; present in v1, spending is "in development".
- RLS (Row Level Security): database-level rules that block access to rows a user must not see — the shield for the admin panel on a static host.
