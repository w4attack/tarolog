import { describe, it, expect, vi } from 'vitest'
import type { SupabaseClient } from '@supabase/supabase-js'
import { createSupabaseWeeklyDb } from './supabase-weekly'

interface Handlers {
  findClaim?: { data: unknown; error: { message: string; code?: string } | null }
  insertClaim?: { data: unknown; error: { message: string; code?: string } | null }
}

const CLAIM_ROW = {
  user_id: 'u1',
  week_start: '2026-12-14',
  spread_key: 'celtic-cross',
  created_at: '2026-12-16T10:00:00Z',
}

function makeClient(handlers: Handlers) {
  const findSingle = vi.fn().mockResolvedValue(handlers.findClaim ?? { data: null, error: null })
  const findEqWeek = vi.fn().mockReturnValue({ maybeSingle: findSingle })
  const findEqUser = vi.fn().mockReturnValue({ eq: findEqWeek })
  const select = vi.fn().mockReturnValue({ eq: findEqUser })

  const insertSingle = vi.fn().mockResolvedValue(handlers.insertClaim ?? { data: CLAIM_ROW, error: null })
  const insertSelect = vi.fn().mockReturnValue({ single: insertSingle })
  const insert = vi.fn().mockReturnValue({ select: insertSelect })

  const from = vi.fn((table: string) => {
    if (table === 'weekly_claims') return { insert, select }
    throw new Error(`unexpected table: ${table}`)
  })
  const client = { from } as unknown as SupabaseClient
  return { client, from, select, findEqUser, findEqWeek, findSingle, insert, insertSelect, insertSingle }
}

describe('supabase weekly adapter (T-034)', () => {
  it('findClaim selects own claim by user and week start and maps the row', async () => {
    const m = makeClient({ findClaim: { data: CLAIM_ROW, error: null } })
    const db = createSupabaseWeeklyDb(m.client, 'u1')
    const claim = await db.findClaim('2026-12-14')
    expect(m.from).toHaveBeenCalledWith('weekly_claims')
    expect(m.findEqUser).toHaveBeenCalledWith('user_id', 'u1')
    expect(m.findEqWeek).toHaveBeenCalledWith('week_start', '2026-12-14')
    expect(claim).toEqual({ weekStart: '2026-12-14', spreadKey: 'celtic-cross' })
  })

  it('findClaim returns null on a missing row or db error', async () => {
    const missing = makeClient({ findClaim: { data: null, error: null } })
    expect(await createSupabaseWeeklyDb(missing.client, 'u1').findClaim('2026-12-14')).toBeNull()

    const broken = makeClient({ findClaim: { data: null, error: { message: 'boom' } } })
    expect(await createSupabaseWeeklyDb(broken.client, 'u1').findClaim('2026-12-14')).toBeNull()
  })

  it('insertClaim writes snake_case columns for the user', async () => {
    const m = makeClient({})
    const db = createSupabaseWeeklyDb(m.client, 'u1')
    const result = await db.insertClaim({ weekStart: '2026-12-14', spreadKey: 'celtic-cross' })
    expect(m.insert).toHaveBeenCalledWith({
      user_id: 'u1',
      week_start: '2026-12-14',
      spread_key: 'celtic-cross',
    })
    expect(result.error).toBeUndefined()
    expect(result.conflict).toBeUndefined()
    expect(result.claim).toEqual({ weekStart: '2026-12-14', spreadKey: 'celtic-cross' })
  })

  it('insertClaim on a unique violation fetches the existing claim (conflict)', async () => {
    const m = makeClient({
      insertClaim: { data: null, error: { message: 'duplicate key', code: '23505' } },
      findClaim: { data: CLAIM_ROW, error: null },
    })
    const db = createSupabaseWeeklyDb(m.client, 'u1')
    const result = await db.insertClaim({ weekStart: '2026-12-14', spreadKey: 'celtic-cross' })
    expect(result.conflict).toBe(true)
    expect(result.claim).toEqual({ weekStart: '2026-12-14', spreadKey: 'celtic-cross' })
    expect(result.error).toBeUndefined()
  })

  it('insertClaim surfaces non-conflict db errors', async () => {
    const m = makeClient({
      insertClaim: { data: null, error: { message: 'rls denied', code: '42501' } },
    })
    const db = createSupabaseWeeklyDb(m.client, 'u1')
    const result = await db.insertClaim({ weekStart: '2026-12-14', spreadKey: 'celtic-cross' })
    expect(result.error).toBe('rls denied')
    expect(result.claim).toBeUndefined()
    expect(result.conflict).toBeUndefined()
  })

  it('insertClaim maps a null spread key (mode A may store no key)', async () => {
    const m = makeClient({
      insertClaim: {
        data: { ...CLAIM_ROW, spread_key: null },
        error: null,
      },
    })
    const db = createSupabaseWeeklyDb(m.client, 'u1')
    const result = await db.insertClaim({ weekStart: '2026-12-14', spreadKey: null })
    expect(result.claim).toEqual({ weekStart: '2026-12-14', spreadKey: null })
  })
})
