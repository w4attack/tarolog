import { describe, it, expect, vi } from 'vitest'
import type { SupabaseClient } from '@supabase/supabase-js'
import { createSupabaseUsersAdminDb } from './supabase-users-admin'

interface Handlers {
  list?: { data: unknown; error: { message: string } | null }
  update?: { error: { message: string } | null }
}

function makeClient(handlers: Handlers = {}) {
  const listResult = handlers.list ?? { data: [], error: null }
  const updateResult = handlers.update ?? { error: null }
  const select = vi.fn().mockResolvedValue(listResult)
  const eq = vi.fn().mockResolvedValue(updateResult)
  const update = vi.fn().mockReturnValue({ eq })
  const from = vi.fn((table: string) => {
    if (table === 'profiles') return { select, update }
    throw new Error(`unexpected table: ${table}`)
  })
  const client = { from } as unknown as SupabaseClient
  return { client, from, select, update, eq }
}

describe('supabase users admin adapter (T-052)', () => {
  it('lists profiles with the expected columns and maps snake_case to our shape', async () => {
    const m = makeClient({
      list: {
        data: [
          {
            id: 'u1',
            display_name: 'Ivan',
            email: 'ivan@example.com',
            role: 'user',
            is_blocked: false,
            created_at: '2026-12-01T00:00:00Z',
          },
          {
            id: 'u2',
            display_name: 'Bob',
            role: 'admin',
            is_blocked: true,
            created_at: '2026-12-02T00:00:00Z',
          },
        ],
        error: null,
      },
    })
    const result = await createSupabaseUsersAdminDb(m.client).selectUsers()
    expect(m.from).toHaveBeenCalledWith('profiles')
    expect(m.select).toHaveBeenCalledWith('id, display_name, role, is_blocked, created_at')
    expect(result).toEqual({
      rows: [
        { id: 'u1', displayName: 'Ivan', email: 'ivan@example.com', role: 'user', blocked: false },
        { id: 'u2', displayName: 'Bob', email: '', role: 'admin', blocked: true },
      ],
    })
  })

  it('maps every schema role and falls back to user for an unknown role', async () => {
    const roles = ['owner', 'admin', 'moderator', 'support', 'user', 'superuser']
    const m = makeClient({
      list: {
        data: roles.map((role, index) => ({
          id: `u${index}`,
          display_name: `User ${index}`,
          role,
          is_blocked: false,
          created_at: '2026-12-01T00:00:00Z',
        })),
        error: null,
      },
    })
    const result = await createSupabaseUsersAdminDb(m.client).selectUsers()
    expect(result.rows.map((row) => row.role)).toEqual([
      'owner',
      'admin',
      'moderator',
      'support',
      'user',
      'user',
    ])
    expect(result.rows.every((row) => row.email === '')).toBe(true)
  })

  it('returns an empty list for null data', async () => {
    const m = makeClient({ list: { data: null, error: null } })
    expect(await createSupabaseUsersAdminDb(m.client).selectUsers()).toEqual({ rows: [] })
  })

  it('surfaces a list error', async () => {
    const m = makeClient({ list: { data: null, error: { message: 'rls denied' } } })
    const result = await createSupabaseUsersAdminDb(m.client).selectUsers()
    expect(result).toEqual({ rows: [], error: 'rls denied' })
  })

  it('updates profiles.is_blocked by id for block and unblock', async () => {
    const m = makeClient()
    const db = createSupabaseUsersAdminDb(m.client)
    expect(await db.updateBlocked('u1', true)).toEqual({})
    expect(m.from).toHaveBeenCalledWith('profiles')
    expect(m.update).toHaveBeenCalledWith({ is_blocked: true })
    expect(m.eq).toHaveBeenCalledWith('id', 'u1')

    expect(await db.updateBlocked('u2', false)).toEqual({})
    expect(m.update).toHaveBeenCalledWith({ is_blocked: false })
    expect(m.eq).toHaveBeenCalledWith('id', 'u2')
  })

  it('surfaces an update error', async () => {
    const m = makeClient({ update: { error: { message: 'permission denied' } } })
    const result = await createSupabaseUsersAdminDb(m.client).updateBlocked('u1', true)
    expect(result).toEqual({ error: 'permission denied' })
  })
})
