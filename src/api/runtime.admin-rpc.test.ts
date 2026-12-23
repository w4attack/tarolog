import { describe, it, expect, vi } from 'vitest'
import type { SupabaseClient } from '@supabase/supabase-js'
import { createAdminApis } from './runtime'

describe('runtime admin RPC APIs (T-959)', () => {
  it('wires roles, users, grants and stats admin APIs', () => {
    const client = { from: vi.fn(), rpc: vi.fn() } as unknown as SupabaseClient
    const apis = createAdminApis(client, 'owner', 'staff-1')
    expect(typeof apis.rolesAdmin?.listUsers).toBe('function')
    expect(typeof apis.usersAdmin?.listUsers).toBe('function')
    expect(typeof apis.grantsAdmin?.grantSpread).toBe('function')
    expect(typeof apis.statsAdmin?.getStats).toBe('function')
  })

  it('uses the signed-in actor id for role admin RPC calls', async () => {
    const rpc = vi.fn((name: string, args?: Record<string, unknown>) => {
      if (name === 'admin_get_profile') {
        if (args?.p_user_id === 'staff-1') {
          return Promise.resolve({
            data: [{ id: 'staff-1', display_name: 'Owner', role: 'owner', is_blocked: false }],
            error: null,
          })
        }
        return Promise.resolve({ data: [], error: null })
      }
      if (name === 'admin_list_profiles') {
        return Promise.resolve({
          data: [
            {
              id: 'u1',
              display_name: 'Ivan',
              email: 'ivan@example.test',
              role: 'user',
              is_blocked: false,
            },
          ],
          error: null,
        })
      }
      return Promise.resolve({ data: null, error: null })
    })
    const client = {
      from: vi.fn(() => {
        throw new Error('offline')
      }),
      rpc,
    } as unknown as SupabaseClient
    const apis = createAdminApis(client, 'owner', 'staff-1')
    const result = await apis.rolesAdmin!.listUsers()
    expect(rpc).toHaveBeenCalledWith('admin_get_profile', { p_user_id: 'staff-1' })
    expect(rpc).toHaveBeenCalledWith('admin_list_profiles')
    expect(result.users).toEqual([
      { id: 'u1', displayName: 'Ivan', email: 'ivan@example.test', role: 'user' },
    ])
  })
})
