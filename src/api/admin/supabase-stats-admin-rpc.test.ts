import { describe, it, expect, vi } from 'vitest'
import type { SupabaseClient } from '@supabase/supabase-js'
import { createSupabaseStatsAdminRpcDb } from './supabase-stats-admin-rpc'

function makeClient(options: {
  rpc?: { data: unknown; error: { message: string; code?: string } | null }
  orders?: unknown[]
  readings?: unknown[]
}) {
  const ordersEq = vi.fn().mockResolvedValue({ data: options.orders ?? [], error: null })
  const ordersSelect = vi.fn().mockReturnValue({ eq: ordersEq })
  const readingsSelect = vi
    .fn()
    .mockResolvedValue({ data: options.readings ?? [], error: null })
  const from = vi.fn((table: string) => {
    if (table === 'orders') return { select: ordersSelect }
    if (table === 'readings') return { select: readingsSelect }
    throw new Error(`unexpected table: ${table}`)
  })
  const rpc = vi.fn().mockResolvedValue(options.rpc ?? { data: 0, error: null })
  return { client: { from, rpc } as unknown as SupabaseClient, from, rpc, ordersSelect, readingsSelect }
}

describe('supabase stats admin RPC adapter (T-959)', () => {
  it('counts all profiles through admin_count_profiles instead of own-row RLS', async () => {
    const m = makeClient({ rpc: { data: 12, error: null } })
    const result = await createSupabaseStatsAdminRpcDb(m.client).countProfiles()
    expect(m.rpc).toHaveBeenCalledWith('admin_count_profiles')
    expect(result).toEqual({ count: 12 })
  })

  it('coerces a numeric string count and never treats malformed data as a count', async () => {
    const stringCount = makeClient({ rpc: { data: '12', error: null } })
    expect(await createSupabaseStatsAdminRpcDb(stringCount.client).countProfiles()).toEqual({
      count: 12,
    })

    const malformed = makeClient({ rpc: { data: null, error: null } })
    expect(await createSupabaseStatsAdminRpcDb(malformed.client).countProfiles()).toEqual({
      count: 0,
    })
  })

  it('surfaces count RPC errors', async () => {
    const m = makeClient({
      rpc: { data: null, error: { message: 'permission denied', code: '42501' } },
    })
    expect(await createSupabaseStatsAdminRpcDb(m.client).countProfiles()).toEqual({
      count: 0,
      error: 'permission-denied',
    })
  })

  it('keeps the existing staff-read reads for paid orders and readings', async () => {
    const m = makeClient({
      orders: [
        {
          user_id: 'u1',
          spread_key: 'three-card',
          amount: '50.00',
          currency_code: 'RUB',
          status: 'paid',
          created_at: '2026-12-18T09:00:00Z',
        },
      ],
      readings: [
        { user_id: 'u2', spread_key: 'celtic-cross', created_at: '2026-12-18T08:00:00Z' },
      ],
    })
    const db = createSupabaseStatsAdminRpcDb(m.client)
    expect((await db.selectPaidOrders()).rows).toEqual([
      {
        userId: 'u1',
        spreadKey: 'three-card',
        amount: 50,
        currency: 'RUB',
        status: 'paid',
        createdAt: '2026-12-18T09:00:00Z',
      },
    ])
    expect((await db.selectReadings()).rows).toEqual([
      { userId: 'u2', spreadKey: 'celtic-cross', createdAt: '2026-12-18T08:00:00Z' },
    ])
  })
})
