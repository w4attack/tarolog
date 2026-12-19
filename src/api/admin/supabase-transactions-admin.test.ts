import { describe, it, expect, vi } from 'vitest'
import type { SupabaseClient } from '@supabase/supabase-js'
import { createSupabaseTransactionsAdminDb } from './supabase-transactions-admin'
import type { NormalizedTransactionQuery } from './transactionsAdmin'

interface DbError {
  message: string
  code?: string
}

interface Result {
  data: unknown
  error: DbError | null
  count?: number | null
}

function makeQuery(overrides: Partial<NormalizedTransactionQuery> = {}): NormalizedTransactionQuery {
  return {
    type: null,
    userId: null,
    userMatch: 'contains',
    page: 1,
    pageSize: 20,
    from: 0,
    to: 19,
    ...overrides,
  }
}

function makeClient(result: Result = { data: [], error: null, count: 0 }) {
  const calls: Array<{ method: string; args: unknown[] }> = []
  const chain: Record<string, unknown> = {}
  for (const method of ['select', 'eq', 'ilike', 'order']) {
    chain[method] = vi.fn((...args: unknown[]) => {
      calls.push({ method, args })
      return chain
    })
  }
  chain.range = vi.fn((...args: unknown[]) => {
    calls.push({ method: 'range', args })
    return Promise.resolve(result)
  })
  const from = vi.fn((table: string) => {
    if (table !== 'transaction_log') throw new Error(`unexpected table: ${table}`)
    return chain
  })
  const client = { from } as unknown as SupabaseClient
  return { client, from, chain, calls }
}

describe('supabase transactions admin adapter (T-057)', () => {
  it('selects all needed columns, orders newest-first and applies the range', async () => {
    const m = makeClient({
      data: [
        {
          id: 'tx-1',
          user_id: 'u1',
          type: 'purchase',
          subject: 'three-card',
          amount: '100.50',
          currency_code: 'RUB',
          staff_id: null,
          meta: { orderId: 'o-1' },
          created_at: '2026-12-18T09:00:00.000Z',
        },
      ],
      error: null,
      count: 1,
    })
    const result = await createSupabaseTransactionsAdminDb(m.client).selectTransactions(makeQuery())
    expect(m.from).toHaveBeenCalledWith('transaction_log')
    expect(m.calls).toEqual([
      {
        method: 'select',
        args: [
          'id, user_id, type, subject, amount, currency_code, staff_id, meta, created_at',
          { count: 'exact' },
        ],
      },
      { method: 'order', args: ['created_at', { ascending: false }] },
      { method: 'range', args: [0, 19] },
    ])
    expect(result).toEqual({
      rows: [
        {
          id: 'tx-1',
          userId: 'u1',
          type: 'purchase',
          subject: 'three-card',
          amount: 100.5,
          currency: 'RUB',
          staffId: null,
          meta: { orderId: 'o-1' },
          createdAt: '2026-12-18T09:00:00.000Z',
        },
      ],
      total: 1,
    })
  })

  it('applies eq filters for type and exact user id', async () => {
    const m = makeClient({ data: [], error: null, count: 0 })
    await createSupabaseTransactionsAdminDb(m.client).selectTransactions(
      makeQuery({ type: 'grant', userId: 'user-1', userMatch: 'exact', page: 2, pageSize: 10, from: 10, to: 19 }),
    )
    expect(m.calls).toContainEqual({ method: 'eq', args: ['type', 'grant'] })
    expect(m.calls).toContainEqual({ method: 'eq', args: ['user_id', 'user-1'] })
    expect(m.calls).not.toContainEqual(expect.objectContaining({ method: 'ilike' }))
    expect(m.calls).toContainEqual({ method: 'range', args: [10, 19] })
  })

  it('uses ilike for substring user search and escapes like wildcards', async () => {
    const m = makeClient({ data: [], error: null, count: 0 })
    await createSupabaseTransactionsAdminDb(m.client).selectTransactions(
      makeQuery({ userId: 'ab_c%', userMatch: 'contains' }),
    )
    expect(m.calls).toContainEqual({ method: 'ilike', args: ['user_id', '%ab\\_c\\%%'] })
    expect(m.calls).not.toContainEqual(expect.objectContaining({ method: 'eq' }))
  })

  it('maps nullable fields, numeric strings, empty meta and defaults missing count', async () => {
    const m = makeClient({
      data: [
        {
          id: 'tx-2',
          user_id: null,
          type: 'stars_issue',
          subject: '',
          amount: null,
          currency_code: null,
          staff_id: 'staff-1',
          meta: null,
          created_at: '2026-12-18T09:00:00.000Z',
        },
        {
          id: 'tx-3',
          user_id: 'u3',
          type: 'weekly_claim',
          subject: 'single-pull',
          amount: 0,
          currency_code: '',
          staff_id: null,
          meta: ['not', 'an', 'object'],
          created_at: '2026-12-18T08:00:00.000Z',
        },
      ],
      error: null,
      count: null,
    })
    const result = await createSupabaseTransactionsAdminDb(m.client).selectTransactions(makeQuery())
    expect(result).toEqual({
      rows: [
        {
          id: 'tx-2',
          userId: null,
          type: 'stars_issue',
          subject: '',
          amount: null,
          currency: null,
          staffId: 'staff-1',
          meta: {},
          createdAt: '2026-12-18T09:00:00.000Z',
        },
        {
          id: 'tx-3',
          userId: 'u3',
          type: 'weekly_claim',
          subject: 'single-pull',
          amount: 0,
          currency: null,
          staffId: null,
          meta: {},
          createdAt: '2026-12-18T08:00:00.000Z',
        },
      ],
      total: 2,
    })
  })

  it('maps null data to an empty list', async () => {
    const m = makeClient({ data: null, error: null, count: null })
    expect(await createSupabaseTransactionsAdminDb(m.client).selectTransactions(makeQuery())).toEqual({
      rows: [],
      total: 0,
    })
  })

  it('surfaces db errors and maps RLS permission errors to a stable code', async () => {
    const denied = makeClient({ data: null, error: { message: 'rls denied', code: '42501' }, count: null })
    expect(
      await createSupabaseTransactionsAdminDb(denied.client).selectTransactions(makeQuery()),
    ).toEqual({ rows: [], total: 0, error: 'permission-denied' })

    const down = makeClient({ data: null, error: { message: 'db offline' }, count: null })
    expect(
      await createSupabaseTransactionsAdminDb(down.client).selectTransactions(makeQuery()),
    ).toEqual({ rows: [], total: 0, error: 'db offline' })
  })
})
