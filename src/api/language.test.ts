import { describe, it, expect, vi } from 'vitest'
import type { SupabaseClient } from '@supabase/supabase-js'
import { createSupabaseLanguageApi } from './language'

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
    handlers.select ?? { data: { language: 'en' }, error: null },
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

describe('supabase language adapter (T-061)', () => {
  it('getLanguage reads the signed-in user profile language', async () => {
    const m = makeClient()
    const result = await createSupabaseLanguageApi(m.client).getLanguage()
    expect(m.from).toHaveBeenCalledWith('profiles')
    expect(m.select).toHaveBeenCalledWith('language')
    expect(m.eqSelect).toHaveBeenCalledWith('id', 'u1')
    expect(result).toEqual({ language: 'en' })
  })

  it('getLanguage maps an unknown stored value to no language', async () => {
    const m = makeClient({ select: { data: { language: 'de' }, error: null } })
    expect(await createSupabaseLanguageApi(m.client).getLanguage()).toEqual({})
  })

  it('getLanguage returns no language when the profile row is missing', async () => {
    const m = makeClient({ select: { data: null, error: null } })
    expect(await createSupabaseLanguageApi(m.client).getLanguage()).toEqual({})
  })

  it('getLanguage requires a signed-in user', async () => {
    const m = makeClient({ user: null })
    const result = await createSupabaseLanguageApi(m.client).getLanguage()
    expect(result.error).toBeTruthy()
    expect(m.from).not.toHaveBeenCalled()
  })

  it('getLanguage surfaces auth and database errors', async () => {
    const authClient = createSupabaseLanguageApi(
      makeClient({ userError: { message: 'auth down' } }).client,
    )
    expect(await authClient.getLanguage()).toEqual({ error: 'auth down' })

    const dbClient = createSupabaseLanguageApi(
      makeClient({ select: { data: null, error: { message: 'rls denied' } } }).client,
    )
    expect(await dbClient.getLanguage()).toEqual({ error: 'rls denied' })
  })

  it('setLanguage updates the profile language for the signed-in user', async () => {
    const m = makeClient()
    const result = await createSupabaseLanguageApi(m.client).setLanguage('ru')
    expect(m.update).toHaveBeenCalledWith({ language: 'ru' })
    expect(m.eqUpdate).toHaveBeenCalledWith('id', 'u1')
    expect(result).toEqual({})
  })

  it('setLanguage requires a signed-in user', async () => {
    const m = makeClient({ user: null })
    const result = await createSupabaseLanguageApi(m.client).setLanguage('en')
    expect(result.error).toBeTruthy()
    expect(m.update).not.toHaveBeenCalled()
  })

  it('setLanguage surfaces database errors', async () => {
    const m = makeClient({ update: { data: null, error: { message: 'rls denied' } } })
    expect(await createSupabaseLanguageApi(m.client).setLanguage('en')).toEqual({
      error: 'rls denied',
    })
  })

  it('setLanguage refuses an invalid language without writing', async () => {
    const m = makeClient()
    const result = await createSupabaseLanguageApi(m.client).setLanguage('de' as never)
    expect(result).toEqual({ error: 'invalid-language' })
    expect(m.update).not.toHaveBeenCalled()
  })
})
