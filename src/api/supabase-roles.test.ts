import { describe, it, expect, vi } from 'vitest'
import type { SupabaseClient } from '@supabase/supabase-js'
import { createSupabaseRolesDb } from './supabase-roles'

interface Handlers {
  profile?: { data: unknown; error: { message: string } | null }
}

function makeClient(handlers: Handlers) {
  const maybeSingle = vi.fn().mockResolvedValue(
    handlers.profile ?? { data: { role: 'admin' }, error: null },
  )
  const select = vi.fn().mockReturnValue({ maybeSingle })
  const from = vi.fn((table: string) => {
    if (table === 'profiles') return { select }
    throw new Error(`unexpected table: ${table}`)
  })
  const client = { from } as unknown as SupabaseClient
  return { client, from, select, maybeSingle }
}

describe('supabase roles adapter (T-050)', () => {
  it('reads profiles.role for the current user', async () => {
    const m = makeClient({ profile: { data: { role: 'owner' }, error: null } })
    const result = await createSupabaseRolesDb(m.client).selectRole()
    expect(m.from).toHaveBeenCalledWith('profiles')
    expect(m.select).toHaveBeenCalledWith('role')
    expect(m.maybeSingle).toHaveBeenCalled()
    expect(result).toEqual({ role: 'owner' })
  })

  it('maps every schema role', async () => {
    for (const role of ['owner', 'admin', 'moderator', 'support', 'user']) {
      const m = makeClient({ profile: { data: { role }, error: null } })
      expect((await createSupabaseRolesDb(m.client).selectRole()).role).toBe(role)
    }
  })

  it('returns null for an unknown role value', async () => {
    const m = makeClient({ profile: { data: { role: 'superuser' }, error: null } })
    const result = await createSupabaseRolesDb(m.client).selectRole()
    expect(result).toEqual({ role: null })
  })

  it('surfaces db errors and fails closed', async () => {
    const m = makeClient({ profile: { data: null, error: { message: 'boom' } } })
    const result = await createSupabaseRolesDb(m.client).selectRole()
    expect(result).toEqual({ role: null, error: 'boom' })
  })

  it('reports a missing profile row', async () => {
    const m = makeClient({ profile: { data: null, error: null } })
    const result = await createSupabaseRolesDb(m.client).selectRole()
    expect(result).toEqual({ role: null, error: 'profile-not-found' })
  })
})
