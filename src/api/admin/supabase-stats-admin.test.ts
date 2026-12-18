import { describe, it, expect, vi } from 'vitest'
import type { SupabaseClient } from '@supabase/supabase-js'
import { createSupabaseStatsAdminDb } from './supabase-stats-admin'

interface Handlers {
  orders?: { data: unknown; error: { message: string } | null }
  readings?: { data: unknown; error: { message: string } | null }
  profiles?: { count: number | null; error: { message: string } | null }
}

function makeClient(handlers: Handlers) {
  const ordersEq = vi.fn().mockResolvedValue(handlers.orders ?? { data: [], error: null })
  const ordersSelect = vi.fn().mockReturnValue({ eq: ordersEq })
  const readingsSelect = vi.fn().mockResolvedValue(handlers.readings ?? { data: [], error: null })
  const profilesSelect = vi
    .fn()
    .mockResolvedValue(handlers.profiles ?? { count: 0, error: null })
  const from = vi.fn((table: string) => {
    if (table === 'orders') return { select: ordersSelect }
    if (table === 'readings') return { select: readingsSelect }
    if (table === 'profiles') return { select: profilesSelect }
    throw new Error(`unexpected table: ${table}`)
  })
  const client = { from } as unknown as SupabaseClient
  return { client, from, ordersSelect, ordersEq, readingsSelect, profilesSelect }
}

describe('supabase stats admin adapter (T-058)', () => {
  it('selects paid orders and maps snake_case rows to the port DTO', async () => {
    const m = makeClient({
      orders: {
        data: [
          {
            user_id: 'u1',
            spread_key: 'three-card',
            amount: '100.50',
            currency_code: 'RUB',
            status: 'paid',
            created_at: '2026-12-18T09:00:00.000Z',
          },
        ],
        error: null,
      },
    })
    const result = await createSupabaseStatsAdminDb(m.client).selectPaidOrders()
    expect(m.from).toHaveBeenCalledWith('orders')
    expect(m.ordersSelect).toHaveBeenCalledWith(
      'user_id, spread_key, amount, currency_code, status, created_at',
    )
    expect(m.ordersEq).toHaveBeenCalledWith('status', 'paid')
    expect(result).toEqual({
      rows: [
        {
          userId: 'u1',
          spreadKey: 'three-card',
          amount: 100.5,
          currency: 'RUB',
          status: 'paid',
          createdAt: '2026-12-18T09:00:00.000Z',
        },
      ],
    })
  })

  it('selects readings and maps rows', async () => {
    const m = makeClient({
      readings: {
        data: [
          {
            user_id: 'u2',
            spread_key: 'celtic-cross',
            created_at: '2026-12-17T10:00:00.000Z',
          },
        ],
        error: null,
      },
    })
    const result = await createSupabaseStatsAdminDb(m.client).selectReadings()
    expect(m.from).toHaveBeenCalledWith('readings')
    expect(m.readingsSelect).toHaveBeenCalledWith('user_id, spread_key, created_at')
    expect(result).toEqual({
      rows: [
        { userId: 'u2', spreadKey: 'celtic-cross', createdAt: '2026-12-17T10:00:00.000Z' },
      ],
    })
  })

  it('counts profiles with a head request', async () => {
    const m = makeClient({ profiles: { count: 12, error: null } })
    const result = await createSupabaseStatsAdminDb(m.client).countProfiles()
    expect(m.from).toHaveBeenCalledWith('profiles')
    expect(m.profilesSelect).toHaveBeenCalledWith('id', { count: 'exact', head: true })
    expect(result).toEqual({ count: 12 })
  })

  it('treats a null profile count as zero', async () => {
    const m = makeClient({ profiles: { count: null, error: null } })
    expect(await createSupabaseStatsAdminDb(m.client).countProfiles()).toEqual({ count: 0 })
  })

  it('surfaces query errors instead of throwing', async () => {
    const orders = makeClient({ orders: { data: null, error: { message: 'orders-down' } } })
    expect(await createSupabaseStatsAdminDb(orders.client).selectPaidOrders()).toEqual({
      rows: [],
      error: 'orders-down',
    })

    const readings = makeClient({ readings: { data: null, error: { message: 'readings-down' } } })
    expect(await createSupabaseStatsAdminDb(readings.client).selectReadings()).toEqual({
      rows: [],
      error: 'readings-down',
    })

    const profiles = makeClient({ profiles: { count: null, error: { message: 'rls-denied' } } })
    expect(await createSupabaseStatsAdminDb(profiles.client).countProfiles()).toEqual({
      count: 0,
      error: 'rls-denied',
    })
  })

  it('maps missing data to empty rows', async () => {
    const m = makeClient({ orders: { data: null, error: null }, readings: { data: null, error: null } })
    const db = createSupabaseStatsAdminDb(m.client)
    expect(await db.selectPaidOrders()).toEqual({ rows: [] })
    expect(await db.selectReadings()).toEqual({ rows: [] })
  })
})
