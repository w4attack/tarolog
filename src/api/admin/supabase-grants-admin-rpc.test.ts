import { describe, it, expect, vi } from 'vitest'
import type { SupabaseClient } from '@supabase/supabase-js'
import { createSupabaseGrantsAdminRpcDb } from './supabase-grants-admin-rpc'

function makeClient(result: { data: unknown; error: { message: string; code?: string } | null }) {
  const rpc = vi.fn().mockResolvedValue(result)
  return { client: { rpc } as unknown as SupabaseClient, rpc }
}

describe('supabase grants admin RPC adapter (T-959)', () => {
  it('calls the atomic grant RPC with user, spread and meta only (no client staff id)', async () => {
    const m = makeClient({ data: { status: 'granted' }, error: null })
    const db = createSupabaseGrantsAdminRpcDb(m.client)
    const result = await db.grantSpread({
      userId: 'user-1',
      spreadKey: 'celtic-cross',
      staffId: 'spoofed-staff',
      meta: { reason: 'support-case' },
    })
    expect(m.rpc).toHaveBeenCalledWith('admin_grant_spread', {
      p_user_id: 'user-1',
      p_spread_key: 'celtic-cross',
      p_meta: { reason: 'support-case' },
    })
    expect(result).toEqual({ status: 'granted' })
  })

  it('defaults meta to an empty object and maps already-unlocked', async () => {
    const m = makeClient({ data: { status: 'already-unlocked' }, error: null })
    const db = createSupabaseGrantsAdminRpcDb(m.client)
    expect(
      await db.grantSpread({ userId: 'user-1', spreadKey: 'three-card', staffId: 'staff-1' }),
    ).toEqual({ status: 'already-unlocked' })
    expect(m.rpc).toHaveBeenCalledWith('admin_grant_spread', {
      p_user_id: 'user-1',
      p_spread_key: 'three-card',
      p_meta: {},
    })
  })

  it('surfaces RPC errors as stable error results', async () => {
    const denied = makeClient({
      data: null,
      error: { message: 'permission denied', code: '42501' },
    })
    expect(
      await createSupabaseGrantsAdminRpcDb(denied.client).grantSpread({
        userId: 'user-1',
        spreadKey: 'three-card',
        staffId: 'staff-1',
      }),
    ).toEqual({ status: 'error', error: 'permission-denied' })

    const forbidden = makeClient({ data: null, error: { message: 'forbidden', code: '42501' } })
    expect(
      await createSupabaseGrantsAdminRpcDb(forbidden.client).grantSpread({
        userId: 'user-1',
        spreadKey: 'three-card',
        staffId: 'staff-1',
      }),
    ).toEqual({ status: 'error', error: 'forbidden' })
  })

  it('rejects malformed RPC responses instead of claiming success', async () => {
    const m = makeClient({ data: { status: 'weird' }, error: null })
    expect(
      await createSupabaseGrantsAdminRpcDb(m.client).grantSpread({
        userId: 'user-1',
        spreadKey: 'three-card',
        staffId: 'staff-1',
      }),
    ).toEqual({ status: 'error', error: 'grant-failed' })
  })
})
