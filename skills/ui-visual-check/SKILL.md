# Skill: ui-visual-check
> Load for any task that touches UI: PWA-type web app, mobile-first. Purpose: prove the feature really works in a browser, not just in unit tests.

## When to use
Plan T-030..T-064 (UI tasks) and the M-final visual pass T-910.

## Setup (once)
- A browser automation tool must be available (Playwright MCP, or `npm run dev` + manual browser).
- The Owner expects: mobile viewport ≈ 390x844 AND desktop, real user scenario, screenshots, console errors.

## Procedure per UI task
1. Start the dev server (`npm run dev`), note the URL.
2. Open two viewports: mobile ~390x844 and desktop (e.g. 1440x900).
3. Run the task's user scenario end-to-end on BOTH (for admin screens: verify a non-staff account sees nothing).
4. Check the browser console for errors/warnings; check network for failed requests.
5. Confirm dark and light themes both render correctly.
6. Take screenshots of the key states and save them under `artifacts/` (created if missing).
7. If issues found: fix, re-run tests, re-check. Only report "done" when clean.

## Checklist
- [ ] Scenario works on mobile viewport with no horizontal scroll.
- [ ] Scenario works on desktop.
- [ ] Console clean (no errors, no failed fetches).
- [ ] Dark + light theme checked.
- [ ] Screenshots saved.
- [ ] Guest vs signed-in vs staff behavior verified where relevant.
