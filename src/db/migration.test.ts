import { describe, it, expect } from 'vitest'
import { readFileSync, existsSync } from 'node:fs'

const SQL_PATH = 'supabase/migrations/0001_init.sql'

const ALL_TABLES = [
  'profiles', 'roles', 'deck_cards', 'spreads', 'spread_positions',
  'readings', 'reading_cards', 'favorites', 'orders', 'entitlements',
  'weekly_claims', 'star_ledger', 'transaction_log', 'feature_flags', 'app_config',
]

const PRIVATE_TABLES = [
  'profiles', 'readings', 'reading_cards', 'favorites', 'orders',
  'entitlements', 'weekly_claims', 'star_ledger', 'transaction_log',
]

/** Tables where rows belong to a user and must carry auth.uid() owner policies. */
const PERSONAL_TABLES = [
  'profiles', 'readings', 'reading_cards', 'favorites', 'orders',
  'entitlements', 'weekly_claims', 'star_ledger',
]

function loadSql(): string {
  expect(existsSync(SQL_PATH), `${SQL_PATH} must exist`).toBe(true)
  return readFileSync(SQL_PATH, 'utf8')
}

describe('schema + RLS migration (T-020)', () => {
  const sql = loadSql()

  it('creates all spec entities', () => {
    for (const t of ALL_TABLES) {
      expect(new RegExp(`create table ${t}\\b`, 'i').test(sql), t).toBe(true)
    }
  })

  it('enables RLS on every table', () => {
    for (const t of ALL_TABLES) {
      expect(new RegExp(`alter table ${t} enable row level security`, 'i').test(sql), t).toBe(true)
    }
  })

  it('defines at least one policy per table (Supabase denies by default)', () => {
    for (const t of ALL_TABLES) {
      const re = new RegExp(`create policy [^;]*\\bon ${t}\\b`, 'i')
      expect(re.test(sql), `no policy on ${t}`).toBe(true)
    }
  })

  it('no policy opens a private table to everyone', () => {
    for (const t of PRIVATE_TABLES) {
      const open = new RegExp(`create policy [^;]*\\bon ${t}[^;]*using \\(true\\)`, 'i')
      expect(open.test(sql), `${t} has an open using(true) policy`).toBe(false)
    }
  })

  it('personal rows are gated by auth.uid() owner checks', () => {
    for (const t of PERSONAL_TABLES) {
      const owner = new RegExp(`create policy [^;]*\\bon ${t}[^;]*auth\\.uid\\(\\)`, 'i')
      expect(owner.test(sql), `${t} lacks auth.uid() policy`).toBe(true)
    }
  })

  it('staff checks read profiles.role server-side (never a client claim)', () => {
    expect(sql).toMatch(/profiles\s+p\s+where\s+p\.id\s*=\s*auth\.uid\(\)\s+and\s+p\.role\s+in\s*\(/i)
    expect(sql).not.toMatch(/current_setting\s*\(/i)
    expect(sql).not.toMatch(/auth\.jwt\(\)->>'role'/i)
  })

  it('uses no security definer and no bypassrls', () => {
    expect(sql).not.toMatch(/security definer/i)
    expect(sql).not.toMatch(/bypassrls/i)
  })

  it('protects the owner role from demotion and deletion', () => {
    expect(sql).toMatch(/function prevent_owner_demotion/i)
    expect(sql).toMatch(/before update or delete on profiles/i)
    expect(sql).toMatch(/prevent_owner_demotion\(\)/i)
  })

  it('enforces a single owner on INSERT too (trigger + partial unique index) (T-912)', () => {
    expect(sql).toMatch(/before insert on profiles/i)
    expect(sql).toMatch(/create unique index[^;]*\bon profiles\b[^;]*where[^;]*\brole\s*=\s*'owner'/i)
    expect(sql).not.toMatch(/p\.id\s*=\s*new\.id/i)
  })

  it('anonymous guest cannot read private tables (no anon-granting open policy)', () => {
    // Every select policy on a private table must include a restrictive predicate:
    // auth.uid() equality or staff role check — never unconditional.
    const selectPolicies = sql.match(/create policy [^;]*for select [^;]*;/gi) ?? []
    expect(selectPolicies.length).toBeGreaterThan(0)
    for (const p of selectPolicies) {
      const onPrivate = PRIVATE_TABLES.some((t) => new RegExp(`on ${t}\\b`, 'i').test(p))
      if (!onPrivate) continue
      const hasGuard = /auth\.uid\(\)|role\s+in\s*\(/i.test(p)
      expect(hasGuard, `unguarded select policy: ${p.slice(0, 90)}`).toBe(true)
    }
  })

  it('purchase unlock requires a matching paid order of the same user (T-033)', () => {
    const policy = sql.match(/create policy "entitlements: purchase insert"[^;]*;/i)
    expect(policy, 'missing entitlements purchase insert policy').not.toBeNull()
    const p = policy![0]
    expect(p).toMatch(/for insert/i)
    expect(p).toMatch(/auth\.uid\(\)\s*=\s*user_id/i)
    expect(p).toMatch(/source\s*=\s*'purchase'/i)
    expect(p).toMatch(/from orders/i)
    expect(p).toMatch(/o\.spread_key\s*=\s*entitlements\.spread_key/i)
    expect(p).toMatch(/o\.status\s*=\s*'paid'/i)
  })

  it('weekly claim insert is owner-only and atomic on (user_id, week_start) (T-034)', () => {
    const policy = sql.match(/create policy "weekly_claims: owner insert"[^;]*;/i)
    expect(policy, 'missing weekly_claims owner insert policy').not.toBeNull()
    const p = policy![0]
    expect(p).toMatch(/for insert/i)
    expect(p).toMatch(/with check/i)
    expect(p).toMatch(/auth\.uid\(\)\s*=\s*user_id/i)
    // atomicity: the primary key makes a second claim in the same week a unique violation
    expect(sql).toMatch(/create table weekly_claims[\s\S]*?primary key \(user_id, week_start\)/i)
  })
})
