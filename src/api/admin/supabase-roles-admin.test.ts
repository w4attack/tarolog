import { describe, it, expect, vi } from 'vitest'
import type { SupabaseClient } from '@supabase/supabase-js'
import { createSupabaseRolesAdminDb } from './supabase-roles-admin'

interface Handlers {
  list?: { data: unknown; error: { message: string } | null }
  get?: { data: unknown; error: { message: string } | null }
  update?: { data: unknown; error: { message: string } | null }
}

const ROWS = [
  {
    id: 'u1',
    display_name: 'Owner',
    role: 'owner',
    created_at: '2026-12-17T10:00:00Z',
  },
  {
    id: 'u2',
    display_name: 'Admin',
    role: 'admin',
    created_at: '2026-12-18T10:00:00Z',
  },
]

function makeClient(handlers: Handlers) {
  const maybeSingle = vi.fn().mockResolvedValue(handlers.get ?? { data: ROWS[0], error: null })
  const eq = vi.fn().mockReturnValue({ maybeSingle })
  const select = vi.fn((columns: string) => {
    if (columns !== 'id, display_name, role, created_at') {
      throw new Error(`unexpected columns: ${columns}`)
    }
    return Object.assign(Promise.resolve(handlers.list ?? { data: ROWS, error: null }), { eq })
  })

  const updateEq = vi.fn().mockResolvedValue(handlers.update ?? { data: null, error: null })
  const update = vi.fn().mockReturnValue({ eq: updateEq })

  const from = vi.fn((table: string) => {
    if (table === 'profiles') return { select, update }
    throw new Error(`unexpected table: ${table}`)
  })
  const client = { from } as unknown as SupabaseClient
  return { client, from, select, eq, maybeSingle, update, updateEq }
}

describe('supabase roles admin adapter (T-051)', () => {
  it('listUsers selects the profile columns and maps snake_case rows', async () => {
    const m = makeClient({})
    const result = await createSupabaseRolesAdminDb(m.client).listUsers()
    expect(m.from).toHaveBeenCalledWith('profiles')
    expect(m.select).toHaveBeenCalledWith('id, display_name, role, created_at')
    expect(result).toEqual({
      users: [
        { id: 'u1', displayName: 'Owner', role: 'owner' },
        { id: 'u2', displayName: 'Admin', role: 'admin' },
      ],
    })
    expect(result.error).toBeUndefined()
  })

  it('listUsers returns an empty list for null data', async () => {
    const m = makeClient({ list: { data: null, error: null } })
    expect(await createSupabaseRolesAdminDb(m.client).listUsers()).toEqual({ users: [] })
  })

  it('listUsers surfaces db errors with an empty list', async () => {
    const m = makeClient({ list: { data: null, error: { message: 'rls denied' } } })
    expect(await createSupabaseRolesAdminDb(m.client).listUsers()).toEqual({
      users: [],
      error: 'rls denied',
    })
  })

  it('listUsers maps an unknown role to user (safe fallback)', async () => {
    const m = makeClient({
      list: {
        data: [
          { id: 'u9', display_name: 'Odd', role: 'superuser', created_at: '2026-12-18T00:00:00Z' },
        ],
        error: null,
      },
    })
    const result = await createSupabaseRolesAdminDb(m.client).listUsers()
    expect(result.users).toEqual([{ id: 'u9', displayName: 'Odd', role: 'user' }])
  })

  it('getUser selects the profile columns filtered by id and maps the row', async () => {
    const m = makeClient({})
    const result = await createSupabaseRolesAdminDb(m.client).getUser('u1')
    expect(m.from).toHaveBeenCalledWith('profiles')
    expect(m.select).toHaveBeenCalledWith('id, display_name, role, created_at')
    expect(m.eq).toHaveBeenCalledWith('id', 'u1')
    expect(m.maybeSingle).toHaveBeenCalled()
    expect(result).toEqual({
      user: { id: 'u1', displayName: 'Owner', role: 'owner' },
    })
  })

  it('getUser returns null when the profile is missing or errors', async () => {
    const missing = makeClient({ get: { data: null, error: null } })
    expect(await createSupabaseRolesAdminDb(missing.client).getUser('ghost')).toEqual({
      user: null,
    })
    const broken = makeClient({ get: { data: null, error: { message: 'boom' } } })
    expect(await createSupabaseRolesAdminDb(broken.client).getUser('u1')).toEqual({
      user: null,
      error: 'boom',
    })
  })

  it('updateRole calls profiles.update({ role }).eq(id, userId)', async () => {
    const m = makeClient({})
    const result = await createSupabaseRolesAdminDb(m.client).updateRole('u2', 'support')
    expect(m.from).toHaveBeenCalledWith('profiles')
    expect(m.update).toHaveBeenCalledWith({ role: 'support' })
    expect(m.updateEq).toHaveBeenCalledWith('id', 'u2')
    expect(result).toEqual({})
  })

  it('updateRole surfaces db errors', async () => {
    const m = makeClient({ update: { data: null, error: { message: 'permission denied' } } })
    expect(await createSupabaseRolesAdminDb(m.client).updateRole('u2', 'admin')).toEqual({
      error: 'permission denied',
    })
  })
})
