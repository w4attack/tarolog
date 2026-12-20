import { describe, it, expect, vi } from 'vitest'
import type { SupabaseClient } from '@supabase/supabase-js'
import { createSupabaseStarsDb } from './supabase-stars'

interface Handlers {
  balance?: { data: unknown; error: { message: string } | null }
  ledger?: { data: unknown; error: { message: string } | null }
}

const RAW_ROW = {
  delta: 10,
  balance_after: 10,
  reason: 'admin-issue',
  created_at: '2026-12-18T12:00:00Z',
}

function makeClient(handlers: Handlers) {
  const maybeSingle = vi.fn().mockResolvedValue(
    handlers.balance ?? { data: { stars_balance: 7 }, error: null },
  )
  const balanceEq = vi.fn().mockReturnValue({ maybeSingle })
  const balanceSelect = vi.fn().mockReturnValue({ eq: balanceEq })

  const order = vi.fn().mockResolvedValue(
    handlers.ledger ?? { data: [RAW_ROW], error: null },
  )
  const ledgerEq = vi.fn().mockReturnValue({ order })
  const ledgerSelect = vi.fn().mockReturnValue({ eq: ledgerEq })

  const from = vi.fn((table: string) => {
    if (table === 'profiles') return { select: balanceSelect }
    if (table === 'star_ledger') return { select: ledgerSelect }
    throw new Error(`unexpected table: ${table}`)
  })
  const client = { from } as unknown as SupabaseClient
  return { client, from, balanceSelect, balanceEq, maybeSingle, ledgerSelect, ledgerEq, order }
}

describe('supabase stars adapter (T-036)', () => {
  it('selectBalance reads stars_balance from the own profile row', async () => {
    const m = makeClient({})
    const result = await createSupabaseStarsDb(m.client, 'u1').selectBalance()
    expect(m.from).toHaveBeenCalledWith('profiles')
    expect(m.balanceSelect).toHaveBeenCalledWith('stars_balance')
    expect(m.balanceEq).toHaveBeenCalledWith('id', 'u1')
    expect(m.maybeSingle).toHaveBeenCalled()
    expect(result).toEqual({ balance: 7 })
  })

  it('selectBalance surfaces db errors', async () => {
    const m = makeClient({ balance: { data: null, error: { message: 'boom' } } })
    const result = await createSupabaseStarsDb(m.client, 'u1').selectBalance()
    expect(result).toEqual({ balance: 0, error: 'boom' })
  })

  it('selectBalance reports a missing profile row', async () => {
    const m = makeClient({ balance: { data: null, error: null } })
    const result = await createSupabaseStarsDb(m.client, 'u1').selectBalance()
    expect(result).toEqual({ balance: 0, error: 'profile-not-found' })
  })

  it('selectLedger reads own ledger rows newest first and maps snake_case', async () => {
    const m = makeClient({})
    const result = await createSupabaseStarsDb(m.client, 'u1').selectLedger()
    expect(m.from).toHaveBeenCalledWith('star_ledger')
    expect(m.ledgerSelect).toHaveBeenCalledWith('delta, balance_after, reason, created_at')
    expect(m.ledgerEq).toHaveBeenCalledWith('user_id', 'u1')
    expect(m.order).toHaveBeenCalledWith('created_at', { ascending: false })
    expect(result.rows).toEqual([
      {
        delta: 10,
        balanceAfter: 10,
        reason: 'admin-issue',
        createdAt: '2026-12-18T12:00:00Z',
      },
    ])
    expect(result.error).toBeUndefined()
  })

  it('selectLedger surfaces db errors with an empty list', async () => {
    const m = makeClient({ ledger: { data: null, error: { message: 'denied' } } })
    const result = await createSupabaseStarsDb(m.client, 'u1').selectLedger()
    expect(result).toEqual({ rows: [], error: 'denied' })
  })

  it('applyChange refuses client writes: issuance is server-side only', async () => {
    const m = makeClient({})
    const result = await createSupabaseStarsDb(m.client, 'u1').applyChange({
      delta: 10,
      balanceAfter: 10,
      reason: 'admin-issue',
      createdAt: '2026-12-18T12:00:00Z',
    })
    expect(result).toEqual({ error: 'server-side-required' })
    expect(m.from).not.toHaveBeenCalled()
  })
})
