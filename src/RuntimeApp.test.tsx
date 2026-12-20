import { render, waitFor, act } from '@testing-library/react'
import { describe, it, expect, vi } from 'vitest'
import type { SupabaseClient } from '@supabase/supabase-js'
import LiveApp from './RuntimeApp'
import { createPublicRuntime, type PublicRuntime } from './api/runtime'

const state = vi.hoisted(() => ({
  captured: null as Record<string, unknown> | null,
}))

const captured = () => state.captured as Record<string, unknown> | null

vi.mock('./App', () => ({
  default: (props: Record<string, unknown>) => {
    state.captured = props
    return null
  },
}))

function makeRuntime(): PublicRuntime {
  const session = { user: { id: 'user-1' } }
  const client = {
    auth: {
      getSession: vi.fn().mockResolvedValue({ data: { session }, error: null }),
      signOut: vi.fn().mockResolvedValue({ error: null }),
      signUp: vi.fn(),
      signInWithPassword: vi.fn(),
    },
    from: vi.fn(() => {
      throw new Error('offline')
    }),
  } as unknown as SupabaseClient
  return createPublicRuntime(client)
}

describe('LiveApp runtime wiring', () => {
  it('falls back to the plain app when Supabase is not configured', () => {
    state.captured = null
    render(<LiveApp runtime={null} />)
    expect(captured()).not.toBeNull()
    expect(captured()?.auth).toBeUndefined()
    expect(captured()?.signedIn).toBe(false)
    expect(captured()?.adminApis).toBeUndefined()
  })

  it('wires public APIs, authenticated services and admin APIs for a signed-in user', async () => {
    state.captured = null
    const runtime = makeRuntime()
    await runtime.auth.restore()

    render(<LiveApp runtime={runtime} />)

    await waitFor(() => {
      expect(captured()?.signedIn).toBe(true)
      expect(captured()?.auth).toBe(runtime.auth)
      expect(captured()?.profile).toBe(runtime.profile)
      expect(captured()?.language).toBe(runtime.language)
      expect(captured()?.theme).toBe(runtime.theme)
      expect(captured()?.roles).toBe(runtime.roles)
      expect(captured()?.history).toBeDefined()
      expect(captured()?.favorites).toBeDefined()
      expect(captured()?.stars).toBeDefined()
      expect(captured()?.purchase).toBeDefined()
      expect(captured()?.weekly).toBeDefined()
      expect(captured()?.adminApis).toBeDefined()
      expect(captured()?.currentUserId).toBe('user-1')
    })
  })

  it('drops user-scoped services after sign out', async () => {
    state.captured = null
    const runtime = makeRuntime()
    await runtime.auth.restore()
    render(<LiveApp runtime={runtime} />)
    await waitFor(() => expect(captured()?.signedIn).toBe(true))
    expect(captured()?.history).toBeDefined()

    await act(async () => {
      await runtime.auth.signOut()
    })

    await waitFor(() => {
      expect(captured()?.signedIn).toBe(false)
      expect(captured()?.history).toBeUndefined()
      expect(captured()?.favorites).toBeUndefined()
      expect(captured()?.stars).toBeUndefined()
      expect(captured()?.purchase).toBeUndefined()
      expect(captured()?.weekly).toBeUndefined()
    })
  })
})
