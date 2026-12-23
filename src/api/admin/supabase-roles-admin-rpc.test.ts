import { describe, it, expect, vi } from 'vitest'
import type { SupabaseClient } from '@supabase/supabase-js'
import { createSupabaseRolesAdminRpcDb } from './supabase-roles-admin-rpc'

interface Handlers {
  list?: { data: unknown; error: { message: string; code?: string } | null }
  get?: { data: unknown; error: { message: string; code?: string } | null }
  update?: { data: unknown; error: { message: string; code?: string } | null }
}

function makeClient(handlers: Handlers = {}) {
  const rpc = vi.fn((name: string) => {
    if (name === 'admin_list_profiles') {
      return Promise.resolve(handlers.list ?? { data: [], error: null })
    }
    if (name === 'admin_get_profile') {
      return Promise.resolve(handlers.get ?? { data: [], error: null })
    }
    if (name === 'admin_update_role') {
      return Promise.resolve(handlers.update ?? { data: null, error: null })
    }
    return Promise.resolve({ data: null, error: { message: `unexpected rpc: ${name}` } })
  })
  return { client: { rpc } as unknown as SupabaseClient, rpc }
}

const ROW = {
  id: 'u1',
  display_name: 'Ivan',
  email: 'ivan@example.test',
  role: 'user',
  is_blocked: false,
  created_at: '2026-12-01T00:00:00Z',
}

describe('supabase roles admin RPC adapter (T-959)', () => {
  it('lists staff-visible profiles through admin_list_profiles and maps rows', async () => {
    const m = makeClient({
      list: {
        data: [
          ROW,
          { ...ROW, id: 'u2', display_name: 'Owner', email: 'owner@example.test', role: 'owner' },
        ],
        error: null,
      },
    })
    const result = await createSupabaseRolesAdminRpcDb(m.client).listUsers()
    expect(m.rpc).toHaveBeenCalledWith('admin_list_profiles')
    expect(result).toEqual({
      users: [
        { id: 'u1', displayName: 'Ivan', email: 'ivan@example.test', role: 'user' },
        { id: 'u2', displayName: 'Owner', email: 'owner@example.test', role: 'owner' },
      ],
    })
  })

  it('maps missing emails to an omitted field and unknown roles to user', async () => {
    const m = makeClient({
      list: {
        data: [{ ...ROW, email: '', role: 'superuser' }],
        error: null,
      },
    })
    const result = await createSupabaseRolesAdminRpcDb(m.client).listUsers()
    expect(result.users).toEqual([{ id: 'u1', displayName: 'Ivan', role: 'user' }])
  })

  it('surfaces permission and database errors from listUsers', async () => {
    const m = makeClient({ list: { data: null, error: { message: 'forbidden', code: '42501' } } })
    expect(await createSupabaseRolesAdminRpcDb(m.client).listUsers()).toEqual({
      users: [],
      error: 'forbidden',
    })
  })

  it('gets one profile through admin_get_profile and accepts a table row array', async () => {
    const m = makeClient({ get: { data: [ROW], error: null } })
    const result = await createSupabaseRolesAdminRpcDb(m.client).getUser('u1')
    expect(m.rpc).toHaveBeenCalledWith('admin_get_profile', { p_user_id: 'u1' })
    expect(result).toEqual({
      user: { id: 'u1', displayName: 'Ivan', email: 'ivan@example.test', role: 'user' },
    })
  })

  it('returns null for a missing profile and maps RPC errors', async () => {
    const missing = makeClient({ get: { data: [], error: null } })
    expect(await createSupabaseRolesAdminRpcDb(missing.client).getUser('ghost')).toEqual({
      user: null,
    })
    const broken = makeClient({
      get: { data: null, error: { message: 'permission denied', code: '42501' } },
    })
    expect(await createSupabaseRolesAdminRpcDb(broken.client).getUser('u1')).toEqual({
      user: null,
      error: 'permission-denied',
    })
  })

  it('updates roles through admin_update_role without trusting client role writes', async () => {
    const m = makeClient()
    const result = await createSupabaseRolesAdminRpcDb(m.client).updateRole('u2', 'support')
    expect(m.rpc).toHaveBeenCalledWith('admin_update_role', {
      p_user_id: 'u2',
      p_role: 'support',
    })
    expect(result).toEqual({})
  })

  it('maps known RPC role errors to stable service codes', async () => {
    const cases = [
      ['owner-protected', 'owner-protected'],
      ['cannot-modify-admin', 'cannot-modify-admin'],
      ['self-change', 'self-change'],
      ['invalid-role', 'invalid-role'],
      ['user-not-found', 'user-not-found'],
    ] as const
    for (const [message, expected] of cases) {
      const m = makeClient({ update: { data: null, error: { message, code: '42501' } } })
      expect(await createSupabaseRolesAdminRpcDb(m.client).updateRole('u2', 'admin')).toEqual({
        error: expected,
      })
    }
  })
})
