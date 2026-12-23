import { render, waitFor } from '@testing-library/react'
import { describe, it, expect, vi } from 'vitest'
import type { SupabaseClient } from '@supabase/supabase-js'
import LiveApp from './RuntimeApp'
import { createPublicRuntime } from './api/runtime'

const state = vi.hoisted(() => ({
  captured: null as Record<string, unknown> | null,
}))

vi.mock('./App', () => ({
  default: (props: Record<string, unknown>) => {
    state.captured = props
    return null
  },
}))

interface AdminApisShape {
  rolesAdmin?: { listUsers?: () => Promise<{ users: unknown[] }> }
  usersAdmin?: { listUsers?: unknown }
  grantsAdmin?: { grantSpread?: unknown }
  statsAdmin?: { getStats?: unknown }
}

describe('LiveApp admin RPC wiring (T-959)', () => {
  it('passes signed-in role and actor id to the admin RPC APIs', async () => {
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
            { id: 'u1', display_name: 'Ivan', email: 'ivan@example.test', role: 'user', is_blocked: false },
          ],
          error: null,
        })
      }
      return Promise.resolve({ data: null, error: null })
    })
    const client = {
      auth: {
        getSession: vi.fn().mockResolvedValue({
          data: { session: { user: { id: 'staff-1' } } },
          error: null,
        }),
        signOut: vi.fn().mockResolvedValue({ error: null }),
        signUp: vi.fn(),
        signInWithPassword: vi.fn(),
      },
      from: vi.fn(() => {
        throw new Error('offline')
      }),
      rpc,
    } as unknown as SupabaseClient
    const runtime = createPublicRuntime(client)
    const getRole = vi.fn().mockResolvedValue({ role: 'owner' })
    runtime.roles = { getRole }
    await runtime.auth.restore()

    render(<LiveApp runtime={runtime} />)

    await waitFor(() => {
      const apis = state.captured?.adminApis as AdminApisShape | undefined
      expect(typeof apis?.rolesAdmin?.listUsers).toBe('function')
      expect(typeof apis?.usersAdmin?.listUsers).toBe('function')
      expect(typeof apis?.grantsAdmin?.grantSpread).toBe('function')
      expect(typeof apis?.statsAdmin?.getStats).toBe('function')
    })

    const apis = state.captured?.adminApis as AdminApisShape
    const listed = await apis.rolesAdmin!.listUsers!()
    expect(listed.users).toHaveLength(1)
    expect(rpc).toHaveBeenCalledWith('admin_get_profile', { p_user_id: 'staff-1' })
  })
})
