import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

const sql = readFileSync(
  resolve(process.cwd(), 'supabase/migrations/0006_stars_admin.sql'),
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

describe('stars admin migration (T-961, FR-17, AC-17.2)', () => {
  it('defines two security-definer functions with a pinned search path', () => {
    for (const name of ['admin_list_star_profiles', 'admin_change_stars']) {
      const body = functionBody(name)
      expect(body, name).not.toBe('')
      expect(body.toLowerCase()).toContain('security definer')
      expect(body.toLowerCase()).toMatch(/set\s+search_path\s*=\s*public/)
    }
  })

  it('gates both functions to owner/admin and rejects blocked actors', () => {
    for (const name of ['admin_list_star_profiles', 'admin_change_stars']) {
      const body = functionBody(name)
      expect(body).toMatch(/not\s+actor\.is_blocked/i)
      expect(body).toMatch(/actor\.role\s+in\s*\(\s*'owner'\s*,\s*'admin'\s*\)/i)
    }
  })

  it('validates delta and transaction type before changing balances', () => {
    const body = functionBody('admin_change_stars')
    expect(body).toMatch(/p_delta\s+is\s+null/i)
    expect(body).toMatch(/p_delta\s*=\s*0/i)
    expect(body).toMatch(/abs\s*\(\s*p_delta\s*\)\s*>\s*1000000/i)
    expect(body).toContain("'stars_issue'")
    expect(body).toContain("'stars_adjust'")
    expect(body).toMatch(/invalid-amount/i)
    expect(body).toMatch(/invalid-type/i)
    expect(body).toMatch(/invalid-reason/i)
    expect(body).toMatch(/length\s*\(\s*v_reason\s*\)\s*>\s*200/i)
  })

  it('locks the target profile, prevents negative balances and protects the owner from admins', () => {
    const body = functionBody('admin_change_stars')
    expect(body).toMatch(/from\s+public\.profiles\s+target\s+where\s+target\.id\s*=\s*p_user_id\s+for\s+update/i)
    expect(body).toMatch(/v_next\s*<\s*0/i)
    expect(body).toMatch(/insufficient-stars/i)
    expect(body).toMatch(/v_target_role\s*=\s*'owner'/i)
    expect(body).toMatch(/owner-protected/i)
    expect(body).toMatch(/user-not-found/i)
  })

  it('updates balance and appends both ledger and transaction log entries atomically', () => {
    const body = functionBody('admin_change_stars')
    expect(body).toMatch(/update\s+public\.profiles\s+set\s+stars_balance\s*=\s*v_next/i)
    expect(body).toMatch(/insert\s+into\s+public\.star_ledger/i)
    expect(body).toMatch(/created_by/i)
    expect(body).toMatch(/insert\s+into\s+public\.transaction_log/i)
    expect(body).toMatch(/p_type/)
    expect(body).toMatch(/staff_id/i)
    expect(body).toMatch(/jsonb_build_object/i)
    expect(body).toMatch(/balance_after/i)
  })

  it('revokes client execute from public/anon and grants only authenticated', () => {
    for (const signature of [
      'admin_list_star_profiles\\(\\)',
      'admin_change_stars\\(uuid,\\s*integer,\\s*text,\\s*text\\)',
    ]) {
      expect(sql).toMatch(
        new RegExp(
          `revoke\\s+all\\s+on\\s+function\\s+public\\.${signature}\\s+from\\s+public,\\s*anon,\\s*authenticated\\s*;`,
          'i',
        ),
      )
      expect(sql).toMatch(
        new RegExp(
          `grant\\s+execute\\s+on\\s+function\\s+public\\.${signature}\\s+to\\s+authenticated\\s*;`,
          'i',
        ),
      )
    }
  })
})
