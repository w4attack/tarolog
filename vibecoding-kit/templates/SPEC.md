# spec.md: Specification
> WHAT we are building. Source of truth. After approval it changes only with the Owner's explicit permission; every change is logged in `decisions.md`.

- Project name: <name>
- Version of this spec: 1.0  | Date: <YYYY-MM-DD> | Status: DRAFT / APPROVED

## 1. Overview
<2-5 sentences: what it is, for whom, what problem it solves>

## 2. Goals and non-goals
**Goals**
- G-1: ...
**Non-goals (explicitly NOT in this version)**
- NG-1: ...

## 3. Users and scenarios
- User type: <who>
- Scenario S-1: <step by step what the user does and sees>

## 4. Functional requirements
Each requirement must be testable.

### FR-1: <name> (MUST / SHOULD)
- Description: ...
- Acceptance criteria:
  - AC-1.1: Given <state>, when <action>, then <result>.
  - AC-1.2: ...
- Edge cases / errors: ...

### FR-2: ...

## 5. Data and rules
- Entities and fields: ...
- Storage (where, format, retention, backup): ...
- Rules: money/currencies (never sum different currencies), units, dates, time zones, rounding, languages, limits.
- Import / export: ...

## 6. Tech stack and architecture
- Language / framework: <choice> (why: ...)
- Storage: <choice> (why: ...)
- Hosting / runtime: ...
- Main modules and their responsibilities: ...
- External services / APIs: ...
- Secrets needed (NAMES ONLY): `API_KEY_X`, ...

## 7. UI / UX (if any)
- Screens and flows: ...
- Devices: mobile-first? desktop?
- Look and feel / references: ...
- Accessibility, languages: ...

## 8. Non-functional requirements
- Performance: ...  | Security and privacy: ... | Reliability / offline: ... | Compatibility: ...

## 9. Errors and edge cases
- Empty state, wrong input, no internet, very large data, repeated actions, concurrent use: <expected behavior for each>

## 10. Out of scope / future ideas
- ...

## 11. Open questions
- Q-1: ... (owner: <Owner / agent>, blocking: yes/no)

## 12. Definition of Done (whole project)
- [ ] All MUST requirements implemented and their acceptance criteria covered by passing tests
- [ ] Full test suite green; no skipped tests
- [ ] Visual check passed (if UI): mobile + desktop, no console errors
- [ ] Independent review done; findings fixed
- [ ] README lets a stranger install and run it
- [ ] No secrets in repository; `.env.example` present
- [ ] Final tag created

## 13. Glossary
- <term>: <meaning>
