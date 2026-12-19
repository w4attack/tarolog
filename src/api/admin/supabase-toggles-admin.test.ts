import { describe, it, expect, vi } from 'vitest'
import type { SupabaseClient } from '@supabase/supabase-js'
import { createSupabaseTogglesAdminDb } from './supabase-toggles-admin'
import { TogglesAdminService, DEFAULT_FEATURES } from './togglesAdmin'

interface Handlers {
  selectConfig?: { data: unknown; error: { message: string } | null }
  upsertConfig?: { error: { message: string } | null }
}

function makeClient(handlers: Handlers = {}) {
  const appSelectMaybe = vi
    .fn()
    .mockResolvedValue(handlers.selectConfig ?? { data: null, error: null })
  const appSelectEq = vi.fn().mockReturnValue({ maybeSingle: appSelectMaybe })
  const appSelect = vi.fn().mockReturnValue({ eq: appSelectEq })
  const upsert = vi.fn().mockResolvedValue(handlers.upsertConfig ?? { error: null })

  const from = vi.fn((table: string) => {
    if (table === 'app_config') return { select: appSelect, upsert }
    throw new Error(`unexpected table: ${table}`)
  })
  const client = { from } as unknown as SupabaseClient
  return { client, from, appSelect, appSelectEq, appSelectMaybe, upsert }
}

describe('supabase toggles admin adapter (T-055)', () => {
  it('selectAppConfig reads the features jsonb value by key', async () => {
    const m = makeClient({
      selectConfig: { data: { value: { stars_spending: true } }, error: null },
    })
    const result = await createSupabaseTogglesAdminDb(m.client).selectAppConfig('features')
    expect(m.from).toHaveBeenCalledWith('app_config')
    expect(m.appSelect).toHaveBeenCalledWith('value')
    expect(m.appSelectEq).toHaveBeenCalledWith('key', 'features')
    expect(result).toEqual({ value: { stars_spending: true } })
  })

  it('returns value null for a missing row', async () => {
    const m = makeClient({ selectConfig: { data: null, error: null } })
    expect(
      await createSupabaseTogglesAdminDb(m.client).selectAppConfig('features'),
    ).toEqual({ value: null })
  })

  it('parses a JSON-string value and treats malformed JSON as null without throwing', async () => {
    const valid = makeClient({
      selectConfig: { data: { value: '{"consultant":false}' }, error: null },
    })
    expect(
      await createSupabaseTogglesAdminDb(valid.client).selectAppConfig('features'),
    ).toEqual({ value: { consultant: false } })

    const malformed = makeClient({
      selectConfig: { data: { value: '{not json' }, error: null },
    })
    expect(
      await createSupabaseTogglesAdminDb(malformed.client).selectAppConfig('features'),
    ).toEqual({ value: null })
  })

  it('returns a stable error when the DB read fails', async () => {
    const m = makeClient({ selectConfig: { data: null, error: { message: 'config denied' } } })
    expect(
      await createSupabaseTogglesAdminDb(m.client).selectAppConfig('features'),
    ).toEqual({ value: null, error: 'config denied' })
  })

  it('upsertAppConfig upserts the features jsonb by key and surfaces errors', async () => {
    const m = makeClient()
    const value = { ...DEFAULT_FEATURES, stars_spending: true }
    const result = await createSupabaseTogglesAdminDb(m.client).upsertAppConfig('features', value)
    expect(result.error).toBeUndefined()
    expect(m.from).toHaveBeenCalledWith('app_config')
    expect(m.upsert).toHaveBeenCalledWith({ key: 'features', value }, { onConflict: 'key' })

    const broken = makeClient({ upsertConfig: { error: { message: 'upsert denied' } } })
    expect(
      await createSupabaseTogglesAdminDb(broken.client).upsertAppConfig('features', value),
    ).toEqual({ error: 'upsert denied' })
  })

  it('works end-to-end with TogglesAdminService through the fake client', async () => {
    const m = makeClient({
      selectConfig: { data: { value: { stars_spending: true } }, error: null },
    })
    const service = new TogglesAdminService(createSupabaseTogglesAdminDb(m.client), 'admin')
    const loaded = await service.getToggles()
    expect(loaded).toEqual({
      toggles: { ...DEFAULT_FEATURES, stars_spending: true },
    })
  })
})
