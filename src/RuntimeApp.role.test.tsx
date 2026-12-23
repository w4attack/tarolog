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

describe('LiveApp admin role wiring (T-958)', () => {
  it('loads the signed-in role and passes it to the live admin APIs', async () => {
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
    } as unknown as SupabaseClient
    const runtime = createPublicRuntime(client)
    const getRole = vi.fn().mockResolvedValue({ role: 'moderator' })
    runtime.roles = { getRole }
    await runtime.auth.restore()

    render(<LiveApp runtime={runtime} />)

    await waitFor(() => {
      expect(state.captured?.signedIn).toBe(true)
      const adminApis = state.captured?.adminApis as
        | { transactionsAdmin?: { listTransactions?: unknown } }
        | undefined
      expect(typeof adminApis?.transactionsAdmin?.listTransactions).toBe('function')
      expect(getRole).toHaveBeenCalled()
    })
  })
})
