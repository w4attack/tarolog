# Skill: tarot-canon
> Load this skill when creating or editing deck data, card meanings, or spread definitions. Canon is what makes a reading "correct".

## When to use
Tasks touching `src/content/*`, card meaning files, or spread structure (plan T-010..T-014, T-022, T-054).

## Canon rules (locked from spec `spec.md` §13 + D-007, D-010)
1. Deck: classic Rider-Waite 78 cards — 22 Major Arcana (0-XXI) + 56 Minor Arcana (4 suits × 14; court = Page, Knight, Queen, King).
2. Every card MUST have, in BOTH RU and EN: name, short keyword, long upright meaning, long reversed meaning.
3. Orientation canon: on average ≈ 1/3 of a draw is reversed. Implement via a seeded random; tests must allow a tolerance band, not exact counts.
4. Spreads: each has a fixed name RU/EN, a card count, and one meaning per position RU/EN. Position meanings follow standard canon:
   - Card of the Day / Single Pull: "the energy of the moment" focus.
   - Three-Card (past-present-future): position 1 past, 2 present, 3 near future.
   - Horseshoe (7): 1 past, 2 present, 3 hidden influences, 4 obstacles, 5 others' advice, 6 best path, 7 likely outcome.
   - Celtic Cross (10): 1 present/situation, 2 challenge, 3 root/past, 4 recent past, 5 best outcome, 6 near future, 7 querent/self, 8 environment, 9 hopes & fears, 10 final outcome.
5. A spread's card count must never exceed 78 and positions are drawn without replacement.
6. Content is authoritative once seeded; admin edits override seed rows (see supabase-rls skill).

## Checklist
- [ ] Exactly 78 unique cards; keys stable (e.g. `major-00-fool`) and never renumbered after release.
- [ ] Both languages complete for every field; no empty meanings.
- [ ] Spread position counts match the canon table above for the 5 initial spreads.
- [ ] Orientation ratio implemented and tolerance-tested.
- [ ] If adding a card/spread: it is canonical or explicitly approved by the Owner (never invent meanings).
