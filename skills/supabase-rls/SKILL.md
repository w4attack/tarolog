# Skill: supabase-rls
> Load when touching the DB schema, a migration, or any query that reads private/admin data. RLS is the ONLY shield that matters on a static GitHub Pages host.

## When to use
Plan T-020 (schema+RLS), T-021 (auth), and any later task that queries `orders`, `entitlements`, `star_ledger`, `transaction_log`, `feature_flags`, `profiles.role`, `weekly_claims`.

## Principles
1. The static bundle is public by definition. Any "hidden" feature that trusts client-side code is leakable. Enforce server-side with RLS policies.
2. No `bypassrls` and no `security definer` unless a migration explicitly documents why and the Owner approves. Prefer `security invoker` and role checks.
3. Role checks happen in SQL against `profiles.role` (a `text` enum-ish column: `owner` | `admin` | `moderator` | `support` | `user`), never against a claim the client can forge.
4. Personal tables (readings, favorites, orders, weekly_claims, star_ledger) allow the row owner via `auth.uid() = user_id` and staff roles as defined.
5. Feature toggles & app config are readable by everyone (the user app needs them) but writable only by staff.
6. Owner is unique and protected: a trigger/policy must prevent demoting/deleting the last owner.

## Policy patterns (reference)
```sql
-- example: rows visible to their owner OR to staff (admin+) read-only
create policy "own rows" on readings
  for all using (auth.uid() = user_id);
create policy "staff read" on readings
  for select using (
    exists (select 1 from profiles p where p.id = auth.uid() and p.role in ('owner','admin','moderator'))
  );
```
Adjust per table; never ship a table without at least one policy (Supabase defaults to deny).

## Checklist
- [ ] Every private table has policies; no table left with `ALL` open to anon.
- [ ] Staff-only endpoints check role server-side, not just hide the button.
- [ ] Anonymous client cannot read any row of private tables (verified with a guest query test).
- [ ] Owner cannot be demoted/locked out by the product.
- [ ] Migrations are versioned files in the repo; destructive changes proposed to the Owner first.
