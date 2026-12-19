import { describe, it, expect, vi } from 'vitest'
import type { SupabaseClient } from '@supabase/supabase-js'
import { createSupabaseContentAdminDb } from './supabase-content-admin'
import { ContentAdminService, CONTENT_OVERRIDES_CONFIG_KEY } from './contentAdmin'

const FOOL = 'major-00-fool'

interface Handlers {
  selectConfig?: { data: unknown; error: { message: string } | null }
  upsertConfig?: { error: { message: string } | null }
}

function makeClient(handlers: Handlers = {}) {
  let selectResult = handlers.selectConfig ?? { data: null, error: null }
  const selectMaybe = vi.fn(async () => selectResult)
  const selectEq = vi.fn().mockReturnValue({ maybeSingle: selectMaybe })
  const select = vi.fn().mockReturnValue({ eq: selectEq })
  const upsert = vi.fn(async (row: { key: string; value: unknown }) => {
    if (row.key === CONTENT_OVERRIDES_CONFIG_KEY) {
      selectResult = { data: { value: row.value }, error: null }
    }
    return handlers.upsertConfig ?? { error: null }
  })
  const from = vi.fn((table: string) => {
    if (table === 'app_config') return { select, upsert }
    throw new Error(`unexpected table: ${table}`)
  })
  const client = { from } as unknown as SupabaseClient
  return { client, from, select, selectEq, selectMaybe, upsert }
}

describe('supabase content admin adapter (T-054a)', () => {
  it('reads the content_overrides jsonb row and maps valid overrides', async () => {
    const m = makeClient({
      selectConfig: {
        data: {
          value: {
            [FOOL]: {
              upright: { ru: 'RU прямое', en: 'EN upright' },
              reversed: { en: 'EN reversed' },
            },
          },
        },
        error: null,
      },
    })
    const result = await createSupabaseContentAdminDb(m.client).selectContentOverrides()
    expect(m.from).toHaveBeenCalledWith('app_config')
    expect(m.select).toHaveBeenCalledWith('value')
    expect(m.selectEq).toHaveBeenCalledWith('key', CONTENT_OVERRIDES_CONFIG_KEY)
    expect(result).toEqual({
      overrides: {
        [FOOL]: {
          upright: { ru: 'RU прямое', en: 'EN upright' },
          reversed: { en: 'EN reversed' },
        },
      },
    })
  })

  it('treats a missing row as an empty override map', async () => {
    const m = makeClient({ selectConfig: { data: null, error: null } })
    expect(await createSupabaseContentAdminDb(m.client).selectContentOverrides()).toEqual({
      overrides: {},
    })
  })

  it('accepts a JSON string value and maps it', async () => {
    const m = makeClient({
      selectConfig: {
        data: {
          value: JSON.stringify({ [FOOL]: { reversed: { ru: 'строка' } } }),
        },
        error: null,
      },
    })
    expect(await createSupabaseContentAdminDb(m.client).selectContentOverrides()).toEqual({
      overrides: { [FOOL]: { reversed: { ru: 'строка' } } },
    })
  })

  it.each([
    ['invalid JSON string', '{not json'],
    ['top-level array', []],
    ['top-level number', 42],
    ['empty string value', ''],
    ['card entry not an object', { [FOOL]: 'oops' }],
    ['orientation entry not an object', { [FOOL]: { upright: 'oops' } }],
    ['meaning not a string', { [FOOL]: { upright: { ru: 42 } } }],
    ['null meaning', { [FOOL]: { reversed: { en: null } } }],
  ])('returns a stable malformed-config result for %s', async (_name, value) => {
    const m = makeClient({ selectConfig: { data: { value }, error: null } })
    expect(await createSupabaseContentAdminDb(m.client).selectContentOverrides()).toEqual({
      overrides: {},
      error: 'malformed-config',
    })
  })

  it('ignores unknown orientation/language keys while mapping', async () => {
    const m = makeClient({
      selectConfig: {
        data: {
          value: {
            [FOOL]: {
              upright: { ru: 'ok', de: 'ignored' },
              sideways: { ru: 'ignored' },
            },
          },
        },
        error: null,
      },
    })
    expect(await createSupabaseContentAdminDb(m.client).selectContentOverrides()).toEqual({
      overrides: { [FOOL]: { upright: { ru: 'ok' } } },
    })
  })

  it('surfaces db errors from the select', async () => {
    const m = makeClient({
      selectConfig: { data: null, error: { message: 'config denied' } },
    })
    expect(await createSupabaseContentAdminDb(m.client).selectContentOverrides()).toEqual({
      overrides: {},
      error: 'config denied',
    })
  })

  it('upserts content_overrides jsonb by key and surfaces errors', async () => {
    const m = makeClient()
    const overrides = { [FOOL]: { upright: { ru: 'text', en: 'text-en' } } }
    const result = await createSupabaseContentAdminDb(m.client).upsertContentOverrides(overrides)
    expect(result.error).toBeUndefined()
    expect(m.from).toHaveBeenCalledWith('app_config')
    expect(m.upsert).toHaveBeenCalledWith(
      { key: CONTENT_OVERRIDES_CONFIG_KEY, value: overrides },
      { onConflict: 'key' },
    )

    const broken = makeClient({ upsertConfig: { error: { message: 'upsert denied' } } })
    expect(
      await createSupabaseContentAdminDb(broken.client).upsertContentOverrides(overrides),
    ).toEqual({ error: 'upsert denied' })
  })

  it('writes only valid nested override fields', async () => {
    const m = makeClient()
    const overrides = {
      [FOOL]: {
        upright: { ru: 'ok', de: 'drop' as unknown as string },
        reversed: {},
      },
      empty: {},
    }
    await createSupabaseContentAdminDb(m.client).upsertContentOverrides(
      overrides as never,
    )
    expect(m.upsert).toHaveBeenCalledWith(
      { key: CONTENT_OVERRIDES_CONFIG_KEY, value: { [FOOL]: { upright: { ru: 'ok' } } } },
      { onConflict: 'key' },
    )
  })

  it('works end-to-end with ContentAdminService through the fake client', async () => {
    const m = makeClient({
      selectConfig: {
        data: { value: { [FOOL]: { upright: { ru: 'Старт' } } } },
        error: null,
      },
    })
    const db = createSupabaseContentAdminDb(m.client)
    const service = new ContentAdminService(db, 'owner')

    expect(await service.getOverride(FOOL, 'upright', 'ru')).toEqual({ override: 'Старт' })

    expect(
      await service.saveOverride({
        cardKey: FOOL,
        orientation: 'reversed',
        lang: 'en',
        text: '  Saved reversed  ',
      }),
    ).toEqual({ ok: true })

    const after = await service.getOverride(FOOL, 'reversed', 'en')
    expect(after).toEqual({ override: 'Saved reversed' })
    const { cards } = await service.listCards()
    const fool = cards.find((c) => c.key === FOOL)!
    expect(fool.effectiveMeaning.uprightRu).toBe('Старт')
    expect(fool.effectiveMeaning.reversedEn).toBe('Saved reversed')
  })

  it('propagates a malformed row back through the service without crashing', async () => {
    const m = makeClient({
      selectConfig: { data: { value: { [FOOL]: { upright: { ru: 7 } } } }, error: null },
    })
    const service = new ContentAdminService(createSupabaseContentAdminDb(m.client), 'owner')
    expect(await service.listCards()).toEqual({ cards: [], error: 'malformed-config' })
    expect(await service.getOverride(FOOL, 'upright', 'ru')).toEqual({
      override: null,
      error: 'malformed-config',
    })
    expect(
      await service.saveOverride({
        cardKey: FOOL,
        orientation: 'upright',
        lang: 'ru',
        text: 'ok',
      }),
    ).toEqual({ ok: false, error: 'malformed-config' })
  })
})
