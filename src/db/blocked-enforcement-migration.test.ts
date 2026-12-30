import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

const sql = readFileSync(
  resolve(process.cwd(), 'supabase/migrations/0007_blocked_enforcement.sql'),
  'utf8',
)

function functionBody(name: string): string {
  const start = new RegExp(
    `create\\s+or\\s+replace\\s+function\\s+public\\.${name}\\s*\\([^)]*\\)`,
    'i',
  ).exec(sql)
  if (!start) return ''
  const rest = sql.slice(start.index)
  const end = /\$\$;/i.exec(rest)
  return end ? rest.slice(0, end.index + end[0].length) : rest
}

function policyBody(name: string): string {
  const re = new RegExp(`create\\s+policy\\s+"${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}"[^;]*;`, 'i')
  return re.exec(sql)?.[0] ?? ''
}

const GUARDED_POLICIES = [
  'profiles: own update',
  'readings: own rows',
  'reading_cards: own reading',
  'favorites: own rows',
  'orders: own rows',
  'entitlements: own rows',
  'entitlements: purchase insert',
  'weekly_claims: own rows',
  'weekly_claims: owner insert',
  'star_ledger: own rows',
]

describe('blocked sign-in enforcement migration (AC-11.2)', () => {
  it('defines a security-definer active-user helper with a pinned search path', () => {
    const body = functionBody('is_active_user')
    expect(body).not.toBe('')
    expect(body.toLowerCase()).toContain('security definer')
    expect(body.toLowerCase()).toMatch(/set\s+search_path\s*=\s*public/)
    expect(body).toMatch(/auth\.uid\(\)/)
    expect(body).toMatch(/is_blocked/)
  })

  it('revokes client execute from public/anon and grants only authenticated', () => {
    expect(sql).toMatch(
      /revoke\s+all\s+on\s+function\s+public\.is_active_user\(\)\s+from\s+public,\s*anon,\s*authenticated\s*;/i,
    )
    expect(sql).toMatch(
      /grant\s+execute\s+on\s+function\s+public\.is_active_user\(\)\s+to\s+authenticated\s*;/i,
    )
  })

  it('gates every personal write policy on the active-user helper', () => {
    for (const name of GUARDED_POLICIES) {
      const body = policyBody(name)
      expect(body, name).not.toBe('')
      expect(body, name).toContain('public.is_active_user()')
      if (name === 'profiles: own update') continue
      expect(sql, name).toMatch(
        new RegExp(`drop\\s+policy\\s+if\\s+exists\\s+"${name}"\\s+on\\s+`, 'i'),
      )
    }
  })

  it('keeps own-profile read available so a blocked user can see the message, while updates are gated', () => {
    expect(sql).toMatch(/drop\s+policy\s+if\s+exists\s+"profiles: own rows"\s+on\s+public\.profiles/i)
    const read = policyBody('profiles: own read')
    expect(read).not.toBe('')
    expect(read).toMatch(/for\s+select/i)
    expect(read).toMatch(/auth\.uid\(\)\s*=\s*id/i)
    expect(read).not.toContain('public.is_active_user()')
  })

  it('also blocks staff policies for blocked staff accounts', () => {
    const names = [
      'deck_cards: staff update',
      'spreads: staff update',
      'spread_positions: staff update',
      'readings: staff read',
      'reading_cards: staff read',
      'orders: staff read',
      'entitlements: staff read',
      'weekly_claims: staff read',
      'star_ledger: staff read',
      'transaction_log: staff read',
      'feature_flags: staff write',
      'feature_flags: staff insert',
      'app_config: staff write',
      'app_config: staff insert',
    ]
    for (const name of names) {
      const body = policyBody(name)
      expect(body, name).not.toBe('')
      expect(body, name).toMatch(/not\s+p\.is_blocked/i)
    }
  })
})
