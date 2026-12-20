import { describe, it, expect, vi } from 'vitest'
import type { SupabaseClient } from '@supabase/supabase-js'
import { createSupabaseProfileApi, DISPLAY_NAME_MAX } from './profile'

function makeClient(handlers: {
  getUser?: { data: { user: { id: string } | null }; error: { message: string } | null }
  select?: { data: unknown; error: { message: string } | null }
  update?: { error: { message: string } | null }
  throwOnGetUser?: boolean
} = {}) {
  const getUser = handlers.throwOnGetUser
    ? vi.fn().mockRejectedValue(new Error('network down'))
    : vi.fn().mockResolvedValue(
        handlers.getUser ?? { data: { user: { id: 'u1' } }, error: null },
      )
  const maybeSingle = vi.fn().mockResolvedValue(handlers.select ?? { data: null, error: null })
  const selectEq = vi.fn().mockReturnValue({ maybeSingle })
  const select = vi.fn().mockReturnValue({ eq: selectEq })
  const updateEq = vi.fn().mockResolvedValue(handlers.update ?? { error: null })
  const update = vi.fn().mockReturnValue({ eq: updateEq })
  const from = vi.fn((table: string) => {
    if (table !== 'profiles') throw new Error(`unexpected table: ${table}`)
    return { select, update }
  })
  const client = { auth: { getUser }, from } as unknown as SupabaseClient
  return { client, getUser, from, select, selectEq, maybeSingle, update, updateEq }
}

describe('supabase profile adapter (T-921)', () => {
  it('reads the own display name (empty when the row has no name)', async () => {
    const m = makeClient({ select: { data: null, error: null } })
    const result = await createSupabaseProfileApi(m.client).getProfile()
    expect(m.from).toHaveBeenCalledWith('profiles')
    expect(m.select).toHaveBeenCalledWith('display_name')
    expect(m.selectEq).toHaveBeenCalledWith('id', 'u1')
    expect(result).toEqual({ profile: { displayName: '' } })
  })

  it('maps a stored display name', async () => {
    const m = makeClient({ select: { data: { display_name: 'Ann' }, error: null } })
    const result = await createSupabaseProfileApi(m.client).getProfile()
    expect(result).toEqual({ profile: { displayName: 'Ann' } })
  })

  it('surfaces select errors', async () => {
    const m = makeClient({ select: { data: null, error: { message: 'denied' } } })
    const result = await createSupabaseProfileApi(m.client).getProfile()
    expect(result).toEqual({ error: 'denied' })
  })

  it('reports a guest as not signed in', async () => {
    const m = makeClient({ getUser: { data: { user: null }, error: null } })
    const result = await createSupabaseProfileApi(m.client).getProfile()
    expect(result).toEqual({ error: 'not-signed-in' })
  })

  it('saves a trimmed display name on the own row', async () => {
    const m = makeClient()
    const result = await createSupabaseProfileApi(m.client).setDisplayName('  Ann  ')
    expect(m.update).toHaveBeenCalledWith({ display_name: 'Ann' })
    expect(m.updateEq).toHaveBeenCalledWith('id', 'u1')
    expect(result).toEqual({})
  })

  it('rejects names longer than the limit without a db call', async () => {
    const m = makeClient()
    const result = await createSupabaseProfileApi(m.client).setDisplayName(
      'x'.repeat(DISPLAY_NAME_MAX + 1),
    )
    expect(result).toEqual({ error: 'display-name-too-long' })
    expect(m.update).not.toHaveBeenCalled()
  })

  it('surfaces update and network errors', async () => {
    const updateFail = makeClient({ update: { error: { message: 'nope' } } })
    expect(
      await createSupabaseProfileApi(updateFail.client).setDisplayName('Ann'),
    ).toEqual({ error: 'nope' })

    const offline = makeClient({ throwOnGetUser: true })
    expect(
      await createSupabaseProfileApi(offline.client).setDisplayName('Ann'),
    ).toEqual({ error: 'network down' })
  })
})
