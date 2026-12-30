import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

const revokeSql = readFileSync(resolve(process.cwd(), 'supabase/migrations/0002_mvp.sql'), 'utf8')
const initSql = readFileSync(resolve(process.cwd(), 'supabase/migrations/0001_init.sql'), 'utf8')

describe('profiles delete guard (T-915)', () => {
  it('revokes DELETE on profiles from anon and authenticated', () => {
    expect(revokeSql).toMatch(
      /revoke\s+delete\s+on\s+table\s+public\.profiles\s+from\s+anon,\s*authenticated\s*;/i,
    )
  })

  it('never grants DELETE on profiles to clients in the base schema', () => {
    expect(initSql).not.toMatch(/grant\s+[^;]*delete[^;]*\bon\s+(table\s+)?(public\.)?profiles\b/i)
  })
})
