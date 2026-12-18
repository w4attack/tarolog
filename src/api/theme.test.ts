import { describe, it, expect, vi } from 'vitest'
import type { SupabaseClient } from '@supabase/supabase-js'
import { createSupabaseThemeApi } from './theme'

interface Handlers {
  user?: { id: string } | null
  userError?: { message: string } | null
  select?: { data: unknown; error: { message: string } | null }
  update?: { data: unknown; error: { message: string } | null }
}

function makeClient(handlers: Handlers = {}) {
  const user = 'user' in handlers ? handlers.user : { id: 'u1' }
  const getUser = vi.fn().mockResolvedValue({
    data: { user },
    error: handlers.userError ?? null,
  })

  const maybeSingle = vi.fn().mockResolvedValue(
    handlers.select ?? { data: { theme: 'dark' }, error: null },
  )
  const eqSelect = vi.fn().mockReturnValue({ maybeSingle })
  const select = vi.fn().mockReturnValue({ eq: eqSelect })

  const eqUpdate = vi.fn().mockResolvedValue(handlers.update ?? { data: null, error: null })
  const update = vi.fn().mockReturnValue({ eq: eqUpdate })

  const from = vi.fn((table: string) => {
    if (table === 'profiles') return { select, update }
    throw new Error(`unexpected table: ${table}`)
  })

  const client = { auth: { getUser }, from } as unknown as SupabaseClient
  return { client, getUser, from, select, eqSelect, maybeSingle, update, eqUpdate }
}

describe('supabase theme adapter (T-060)', () => {
  it('getTheme reads the signed-in user profile theme', async () => {
    const m = makeClient()
    const result = await createSupabaseThemeApi(m.client).getTheme()
    expect(m.from).toHaveBeenCalledWith('profiles')
    expect(m.select).toHaveBeenCalledWith('theme')
    expect(m.eqSelect).toHaveBeenCalledWith('id', 'u1')
    expect(result).toEqual({ theme: 'dark' })
  })

  it('getTheme maps an unknown stored value to no theme', async () => {
    const m = makeClient({ select: { data: { theme: 'neon' }, error: null } })
    const result = await createSupabaseThemeApi(m.client).getTheme()
    expect(result).toEqual({})
  })

  it('getTheme returns no theme when the profile row is missing', async () => {
    const m = makeClient({ select: { data: null, error: null } })
    const result = await createSupabaseThemeApi(m.client).getTheme()
    expect(result).toEqual({})
  })

  it('getTheme requires a signed-in user', async () => {
    const m = makeClient({ user: null })
    const api = createSupabaseThemeApi(m.client)
    const result = await api.getTheme()
    expect(result.error).toBeTruthy()
    expect(m.from).not.toHaveBeenCalled()
  })

  it('getTheme surfaces auth and database errors', async () => {
    const authClient = createSupabaseThemeApi(
      makeClient({ userError: { message: 'auth down' } }).client,
    )
    expect(await authClient.getTheme()).toEqual({ error: 'auth down' })

    const dbClient = createSupabaseThemeApi(
      makeClient({ select: { data: null, error: { message: 'rls denied' } } }).client,
    )
    expect(await dbClient.getTheme()).toEqual({ error: 'rls denied' })
  })

  it('setTheme updates the profile theme for the signed-in user', async () => {
    const m = makeClient()
    const result = await createSupabaseThemeApi(m.client).setTheme('light')
    expect(m.update).toHaveBeenCalledWith({ theme: 'light' })
    expect(m.eqUpdate).toHaveBeenCalledWith('id', 'u1')
    expect(result).toEqual({})
  })

  it('setTheme requires a signed-in user', async () => {
    const m = makeClient({ user: null })
    const result = await createSupabaseThemeApi(m.client).setTheme('dark')
    expect(result.error).toBeTruthy()
    expect(m.update).not.toHaveBeenCalled()
  })

  it('setTheme surfaces database errors', async () => {
    const m = makeClient({ update: { data: null, error: { message: 'rls denied' } } })
    const result = await createSupabaseThemeApi(m.client).setTheme('dark')
    expect(result).toEqual({ error: 'rls denied' })
  })

  it('setTheme refuses an invalid mode without writing', async () => {
    const m = makeClient()
    const api = createSupabaseThemeApi(m.client)
    const result = await api.setTheme('blue' as never)
    expect(result).toEqual({ error: 'invalid-theme' })
    expect(m.update).not.toHaveBeenCalled()
  })
})
