import { describe, it, expect, vi } from 'vitest'
import type { SupabaseClient } from '@supabase/supabase-js'
import { createSupabaseUsersAdminRpcDb } from './supabase-users-admin-rpc'

interface Handlers {
  list?: { data: unknown; error: { message: string; code?: string } | null }
  update?: { data: unknown; error: { message: string; code?: string } | null }
}

function makeClient(handlers: Handlers = {}) {
  const rpc = vi.fn((name: string) => {
    if (name === 'admin_list_profiles') {
      return Promise.resolve(handlers.list ?? { data: [], error: null })
    }
    if (name === 'admin_update_user_blocked') {
      return Promise.resolve(handlers.update ?? { data: null, error: null })
    }
    return Promise.resolve({ data: null, error: { message: `unexpected rpc: ${name}` } })
  })
  return { client: { rpc } as unknown as SupabaseClient, rpc }
}

describe('supabase users admin RPC adapter (T-959)', () => {
  it('lists profiles and emails through admin_list_profiles', async () => {
    const m = makeClient({
      list: {
        data: [
          {
            id: 'u1',
            display_name: 'Ivan',
            email: 'ivan@example.test',
            role: 'user',
            is_blocked: false,
            created_at: '2026-12-01T00:00:00Z',
          },
          {
            id: 'u2',
            display_name: '',
            email: '',
            role: 'admin',
            is_blocked: true,
            created_at: '2026-12-02T00:00:00Z',
          },
        ],
        error: null,
      },
    })
    const result = await createSupabaseUsersAdminRpcDb(m.client).selectUsers()
    expect(m.rpc).toHaveBeenCalledWith('admin_list_profiles')
    expect(result).toEqual({
      rows: [
        { id: 'u1', displayName: 'Ivan', email: 'ivan@example.test', role: 'user', blocked: false },
        { id: 'u2', displayName: '', email: '', role: 'admin', blocked: true },
      ],
    })
  })

  it('surface errors from the list RPC', async () => {
    const m = makeClient({ list: { data: null, error: { message: 'db-down', code: 'XX000' } } })
    expect(await createSupabaseUsersAdminRpcDb(m.client).selectUsers()).toEqual({
      rows: [],
      error: 'db-down',
    })
  })

  it('blocks and unblocks through admin_update_user_blocked', async () => {
    const m = makeClient()
    const db = createSupabaseUsersAdminRpcDb(m.client)
    expect(await db.updateBlocked('u1', true)).toEqual({})
    expect(m.rpc).toHaveBeenCalledWith('admin_update_user_blocked', {
      p_user_id: 'u1',
      p_blocked: true,
    })
    expect(await db.updateBlocked('u1', false)).toEqual({})
    expect(m.rpc).toHaveBeenCalledWith('admin_update_user_blocked', {
      p_user_id: 'u1',
      p_blocked: false,
    })
  })

  it('maps owner-protection and permission errors from the block RPC', async () => {
    const protectedOwner = makeClient({
      update: { data: null, error: { message: 'owner-protected', code: '42501' } },
    })
    expect(await createSupabaseUsersAdminRpcDb(protectedOwner.client).updateBlocked('owner', true)).toEqual({
      error: 'owner-protected',
    })
    const denied = makeClient({
      update: { data: null, error: { message: 'permission denied', code: '42501' } },
    })
    expect(await createSupabaseUsersAdminRpcDb(denied.client).updateBlocked('u1', true)).toEqual({
      error: 'permission-denied',
    })
  })
})
