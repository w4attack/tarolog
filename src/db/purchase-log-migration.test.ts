import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

const sql = readFileSync(
  resolve(process.cwd(), 'supabase/migrations/0005_purchase_transaction_log.sql'),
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

describe('purchase transaction log migration (T-960)', () => {
  it('defines a security-definer trigger function with a pinned search path', () => {
    const body = functionBody('log_purchase_transaction')
    expect(body).not.toBe('')
    expect(body.toLowerCase()).toContain('security definer')
    expect(body.toLowerCase()).toMatch(/set\s+search_path\s*=\s*public/)
  })

  it('runs only after a paid order is inserted and returns NEW', () => {
    expect(sql).toMatch(
      /drop\s+trigger\s+if\s+exists\s+log_purchase_transaction\s+on\s+public\.orders\s*;/i,
    )
    expect(sql).toMatch(
      /create\s+trigger\s+log_purchase_transaction\s+after\s+insert\s+on\s+public\.orders\s+for\s+each\s+row\s+when\s*\(\s*new\.status\s*=\s*'paid'\s*\)\s+execute\s+function\s+public\.log_purchase_transaction\s*\(\s*\)\s*;/i,
    )
    expect(functionBody('log_purchase_transaction')).toMatch(/return\s+new\s*;/i)
  })

  it('appends one purchase row with user, item, amount, currency and order metadata', () => {
    const body = functionBody('log_purchase_transaction')
    expect(body).toMatch(/insert\s+into\s+public\.transaction_log/i)
    expect(body).toMatch(/new\.user_id/)
    expect(body).toMatch(/new\.spread_key/)
    expect(body).toMatch(/new\.amount/)
    expect(body).toMatch(/new\.currency_code/)
    expect(body).toContain("'purchase'")
    expect(body).toMatch(/new\.id/)
    expect(body).toMatch(/jsonb_build_object/i)
  })

  it('keeps the trigger helper non-callable by clients', () => {
    expect(sql).toMatch(
      /revoke\s+all\s+on\s+function\s+public\.log_purchase_transaction\s*\(\s*\)\s+from\s+public,\s*anon,\s*authenticated\s*;/i,
    )
    expect(sql).not.toMatch(/grant\s+execute\s+on\s+function\s+public\.log_purchase_transaction/i)
  })
})
