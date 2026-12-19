import { describe, it, expect, vi } from 'vitest'
import type { SupabaseClient } from '@supabase/supabase-js'
import { createSupabaseSpreadsAdminDb } from './supabase-spreads-admin'
import { SpreadsAdminService, PRICE_LABELS_CONFIG_KEY } from './spreadsAdmin'

interface Handlers {
  selectSpreads?: { data: unknown; error: { message: string } | null }
  updateSpread?: { error: { message: string } | null }
  selectConfig?: { data: unknown; error: { message: string } | null }
  upsertConfig?: { error: { message: string } | null }
}

function makeClient(handlers: Handlers = {}) {
  const spreadSelect = vi
    .fn()
    .mockResolvedValue(handlers.selectSpreads ?? { data: [], error: null })
  const updateEq = vi.fn().mockResolvedValue(handlers.updateSpread ?? { error: null })
  const update = vi.fn().mockReturnValue({ eq: updateEq })

  const appSelectMaybe = vi
    .fn()
    .mockResolvedValue(handlers.selectConfig ?? { data: null, error: null })
  const appSelectEq = vi.fn().mockReturnValue({ maybeSingle: appSelectMaybe })
  const appSelect = vi.fn().mockReturnValue({ eq: appSelectEq })
  const upsert = vi.fn().mockResolvedValue(handlers.upsertConfig ?? { error: null })

  const from = vi.fn((table: string) => {
    if (table === 'spreads') return { select: spreadSelect, update }
    if (table === 'app_config') return { select: appSelect, upsert }
    throw new Error(`unexpected table: ${table}`)
  })
  const client = { from } as unknown as SupabaseClient
  return {
    client,
    from,
    spreadSelect,
    update,
    updateEq,
    appSelect,
    appSelectEq,
    appSelectMaybe,
    upsert,
  }
}

describe('supabase spreads admin adapter (T-054b)', () => {
  it('selectSpreadStates reads key/active from spreads and maps rows', async () => {
    const m = makeClient({
      selectSpreads: {
        data: [
          { key: 'three-card', active: true },
          { key: 'horseshoe', active: false },
          { key: 'celtic-cross', active: null },
        ],
        error: null,
      },
    })
    const db = createSupabaseSpreadsAdminDb(m.client)
    const result = await db.selectSpreadStates()
    expect(m.from).toHaveBeenCalledWith('spreads')
    expect(m.spreadSelect).toHaveBeenCalledWith('key, active')
    expect(result.error).toBeUndefined()
    expect(result.rows).toEqual([
      { key: 'three-card', active: true },
      { key: 'horseshoe', active: false },
      { key: 'celtic-cross', active: false },
    ])
  })

  it('selectSpreadStates handles a null payload and surfaces errors', async () => {
    const empty = makeClient({ selectSpreads: { data: null, error: null } })
    expect(await createSupabaseSpreadsAdminDb(empty.client).selectSpreadStates()).toEqual({
      rows: [],
    })

    const broken = makeClient({
      selectSpreads: { data: null, error: { message: 'spreads denied' } },
    })
    expect(await createSupabaseSpreadsAdminDb(broken.client).selectSpreadStates()).toEqual({
      rows: [],
      error: 'spreads denied',
    })
  })

  it('updateSpreadActive writes the boolean active column by spread key', async () => {
    const m = makeClient()
    const db = createSupabaseSpreadsAdminDb(m.client)
    expect(await db.updateSpreadActive('three-card', false)).toEqual({})
    expect(m.from).toHaveBeenCalledWith('spreads')
    expect(m.update).toHaveBeenCalledWith({ active: false })
    expect(m.updateEq).toHaveBeenCalledWith('key', 'three-card')
  })

  it('updateSpreadActive surfaces an error', async () => {
    const broken = makeClient({ updateSpread: { error: { message: 'rls denied' } } })
    expect(
      await createSupabaseSpreadsAdminDb(broken.client).updateSpreadActive('three-card', true),
    ).toEqual({ error: 'rls denied' })
  })

  it('selectAppConfig reads a jsonb value by key and handles nulls/errors', async () => {
    const m = makeClient({
      selectConfig: { data: { value: { horseshoe: 'Подкова' } }, error: null },
    })
    const result = await createSupabaseSpreadsAdminDb(m.client).selectAppConfig(
      PRICE_LABELS_CONFIG_KEY,
    )
    expect(m.from).toHaveBeenCalledWith('app_config')
    expect(m.appSelect).toHaveBeenCalledWith('value')
    expect(m.appSelectEq).toHaveBeenCalledWith('key', 'price_labels')
    expect(result).toEqual({ value: { horseshoe: 'Подкова' } })

    const missing = makeClient({ selectConfig: { data: null, error: null } })
    expect(
      await createSupabaseSpreadsAdminDb(missing.client).selectAppConfig(PRICE_LABELS_CONFIG_KEY),
    ).toEqual({ value: null })

    const broken = makeClient({ selectConfig: { data: null, error: { message: 'config denied' } } })
    expect(
      await createSupabaseSpreadsAdminDb(broken.client).selectAppConfig(PRICE_LABELS_CONFIG_KEY),
    ).toEqual({ value: null, error: 'config denied' })
  })

  it('upsertAppConfig upserts jsonb by key and surfaces errors', async () => {
    const m = makeClient()
    const value = { horseshoe: 'Подкова' }
    expect(
      await createSupabaseSpreadsAdminDb(m.client).upsertAppConfig(PRICE_LABELS_CONFIG_KEY, value),
    ).toEqual({})
    expect(m.from).toHaveBeenCalledWith('app_config')
    expect(m.upsert).toHaveBeenCalledWith({ key: 'price_labels', value }, { onConflict: 'key' })

    const broken = makeClient({ upsertConfig: { error: { message: 'upsert denied' } } })
    expect(
      await createSupabaseSpreadsAdminDb(broken.client).upsertAppConfig(
        PRICE_LABELS_CONFIG_KEY,
        value,
      ),
    ).toEqual({ error: 'upsert denied' })
  })

  it('works end-to-end with SpreadsAdminService through the fake client', async () => {
    const m = makeClient({
      selectSpreads: {
        data: [
          { key: 'card-of-the-day', active: true },
          { key: 'single-pull', active: false },
          { key: 'three-card', active: true },
          { key: 'horseshoe', active: true },
          { key: 'celtic-cross', active: true },
        ],
        error: null,
      },
      selectConfig: { data: { value: { horseshoe: 'Подкова' } }, error: null },
    })
    const db = createSupabaseSpreadsAdminDb(m.client)
    const service = new SpreadsAdminService(db)

    const result = await service.getSpreads()
    expect(result.error).toBeUndefined()
    const byKey = Object.fromEntries((result.spreads ?? []).map((s) => [s.key, s]))
    expect(byKey['single-pull']).toMatchObject({ active: false, titleEn: 'Single Pull' })
    expect(byKey.horseshoe).toMatchObject({ active: true, label: 'Подкова' })

    expect(await service.setActive('single-pull', true, 'owner')).toEqual({ ok: true })
    expect(m.update).toHaveBeenCalledWith({ active: true })

    expect(await service.saveLabels({ horseshoe: 'Новое' }, 'admin')).toEqual({ ok: true })
    expect(m.upsert).toHaveBeenCalledWith(
      { key: PRICE_LABELS_CONFIG_KEY, value: { horseshoe: 'Новое' } },
      { onConflict: 'key' },
    )
  })
})
