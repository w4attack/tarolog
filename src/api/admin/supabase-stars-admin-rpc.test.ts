import { describe, it, expect, vi } from 'vitest'
import type { SupabaseClient } from '@supabase/supabase-js'
import { createSupabaseStarsAdminRpcDb } from './supabase-stars-admin-rpc'

interface Handlers {
  list?: { data: unknown; error: { message: string; code?: string } | null }
  change?: { data: unknown; error: { message: string; code?: string } | null }
}

function makeClient(handlers: Handlers = {}) {
  const rpc = vi.fn((name: string, args?: Record<string, unknown>) => {
    if (name === 'admin_list_star_profiles') {
      return Promise.resolve(handlers.list ?? { data: [], error: null })
    }
    if (name === 'admin_change_stars') {
      return Promise.resolve(handlers.change ?? { data: { balance: 0 }, error: null })
    }
    return Promise.resolve({ data: null, error: { message: `unexpected rpc: ${name}: ${JSON.stringify(args)}` } })
  })
  return { client: { rpc } as unknown as SupabaseClient, rpc }
}

const ROW = {
  id: 'u1',
  display_name: 'Ivan',
  email: 'ivan@example.test',
  role: 'user',
  is_blocked: false,
  stars_balance: 12,
}

describe('supabase stars admin RPC adapter (T-961)', () => {
  it('lists users with balances through admin_list_star_profiles and maps rows', async () => {
    const m = makeClient({
      list: {
        data: [ROW, { ...ROW, id: 'u2', display_name: '', email: '', role: 'superuser', stars_balance: null }],
        error: null,
      },
    })
    const result = await createSupabaseStarsAdminRpcDb(m.client).selectUsers()
    expect(m.rpc).toHaveBeenCalledWith('admin_list_star_profiles')
    expect(result).toEqual({
      rows: [
        {
          id: 'u1',
          displayName: 'Ivan',
          email: 'ivan@example.test',
          role: 'user',
          blocked: false,
          starsBalance: 12,
        },
        {
          id: 'u2',
          displayName: '',
          email: '',
          role: 'user',
          blocked: false,
          starsBalance: 0,
        },
      ],
    })
  })

  it('maps list RPC errors to stable service codes', async () => {
    const permission = makeClient({ list: { data: null, error: { message: 'permission denied', code: '42501' } } })
    expect(await createSupabaseStarsAdminRpcDb(permission.client).selectUsers()).toEqual({
      rows: [],
      error: 'permission-denied',
    })
    const forbidden = makeClient({ list: { data: null, error: { message: 'forbidden', code: '42501' } } })
    expect(await createSupabaseStarsAdminRpcDb(forbidden.client).selectUsers()).toEqual({
      rows: [],
      error: 'forbidden',
    })
  })

  it('changes stars through admin_change_stars with delta, type and reason', async () => {
    const m = makeClient({ change: { data: { balance: 15 }, error: null } })
    const result = await createSupabaseStarsAdminRpcDb(m.client).changeStars({
      userId: 'u1',
      delta: 5,
      type: 'stars_issue',
      reason: 'promo',
    })
    expect(m.rpc).toHaveBeenCalledWith('admin_change_stars', {
      p_user_id: 'u1',
      p_delta: 5,
      p_type: 'stars_issue',
      p_reason: 'promo',
    })
    expect(result).toEqual({ balance: 15 })
  })

  it('accepts a single-row array response from the change RPC', async () => {
    const m = makeClient({ change: { data: [{ balance: 7 }], error: null } })
    const result = await createSupabaseStarsAdminRpcDb(m.client).changeStars({
      userId: 'u1',
      delta: -3,
      type: 'stars_adjust',
      reason: '',
    })
    expect(result).toEqual({ balance: 7 })
  })

  it('returns an error when the RPC response lacks a numeric balance', async () => {
    const m = makeClient({ change: { data: { balance: 'oops' }, error: null } })
    const result = await createSupabaseStarsAdminRpcDb(m.client).changeStars({
      userId: 'u1',
      delta: 5,
      type: 'stars_issue',
      reason: '',
    })
    expect(result).toEqual({ error: 'stars-change-failed' })
  })

  it('maps known change RPC errors (including insufficient-stars)', async () => {
    const cases = [
      ['insufficient-stars', '22023', 'insufficient-stars'],
      ['invalid-amount', '22023', 'invalid-amount'],
      ['owner-protected', '42501', 'owner-protected'],
      ['forbidden', '42501', 'forbidden'],
      ['user-not-found', 'P0002', 'user-not-found'],
      ['permission denied', '42501', 'permission-denied'],
    ] as const
    for (const [message, code, expected] of cases) {
      const m = makeClient({ change: { data: null, error: { message, code } } })
      const result = await createSupabaseStarsAdminRpcDb(m.client).changeStars({
        userId: 'u1',
        delta: -99,
        type: 'stars_adjust',
        reason: '',
      })
      expect(result).toEqual({ error: expected })
    }
  })
})
