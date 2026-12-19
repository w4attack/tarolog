import { describe, it, expect, vi } from 'vitest'
import {
  SpreadsAdminService,
  DEFAULT_PRICE_LABEL,
  PRICE_LABELS_CONFIG_KEY,
  isKnownSpreadKey,
  validateSpreadLabel,
  parseStoredLabels,
  filterActiveSpreads,
  inactiveSpreadKeys,
  type SpreadsAdminDb,
  type StoredSpreadState,
} from './spreadsAdmin'
import { KNOWN_SPREAD_KEYS } from './pricingAdmin'
import { spreads } from '../../content/spreads'
import { buildCatalog } from '../../catalog/catalog'

function makeDb(seed?: { states?: StoredSpreadState[]; labels?: unknown }) {
  const states = new Map<string, StoredSpreadState>()
  for (const row of seed?.states ?? []) states.set(row.key, { ...row })
  const appConfig = new Map<string, unknown>()
  if (seed?.labels !== undefined) appConfig.set(PRICE_LABELS_CONFIG_KEY, seed.labels)

  const updateSpreadActive = vi.fn(async (key: string, active: boolean) => {
    states.set(key, { key, active })
    return {}
  })
  const upsertAppConfig = vi.fn(async (key: string, value: unknown) => {
    appConfig.set(key, value)
    return {}
  })

  const db: SpreadsAdminDb = {
    selectSpreadStates: vi.fn(async () => ({ rows: [...states.values()] })),
    updateSpreadActive,
    selectAppConfig: vi.fn(async (key: string) => ({
      value: appConfig.has(key) ? appConfig.get(key) : null,
    })),
    upsertAppConfig,
  }
  return { db, states, appConfig, updateSpreadActive, upsertAppConfig }
}

describe('spreads admin pure helpers (T-054b)', () => {
  it('knows exactly the five catalog spread keys', () => {
    expect([...KNOWN_SPREAD_KEYS].sort()).toEqual(spreads.map((s) => s.key).sort())
    for (const key of KNOWN_SPREAD_KEYS) expect(isKnownSpreadKey(key)).toBe(true)
  })

  it.each([['mystery-spread'], [''], ['  '], [null], [undefined], [42], [{}]])(
    'rejects non-catalog key %j',
    (key) => {
      expect(isKnownSpreadKey(key)).toBe(false)
    },
  )

  it('validateSpreadLabel trims and accepts 1..60 characters', () => {
    expect(validateSpreadLabel('  Разовый  ')).toEqual({ ok: true, value: 'Разовый' })
    const sixty = 'x'.repeat(60)
    expect(validateSpreadLabel(sixty)).toEqual({ ok: true, value: sixty })
  })

  it.each([[''], ['   '], [null], [undefined], [42]])(
    'validateSpreadLabel rejects empty/non-string %j as invalid-label',
    (raw) => {
      expect(validateSpreadLabel(raw)).toEqual({ ok: false, error: 'invalid-label' })
    },
  )

  it('validateSpreadLabel rejects a 61-char label as label-too-long', () => {
    expect(validateSpreadLabel('x'.repeat(61))).toEqual({ ok: false, error: 'label-too-long' })
  })

  it('parseStoredLabels keeps only known string keys, normalized', () => {
    expect(
      parseStoredLabels({
        'three-card': '  Три карты  ',
        'single-pull': 42,
        'mystery-spread': 'ignored',
        horseshoe: '',
      }),
    ).toEqual({ 'three-card': 'Три карты' })
    expect(parseStoredLabels(null)).toEqual({})
    expect(parseStoredLabels([1, 2])).toEqual({})
    expect(parseStoredLabels('nope')).toEqual({})
  })

  it('filterActiveSpreads/inactiveSpreadKeys split by active state', () => {
    const entries = [
      { key: 'card-of-the-day', active: true },
      { key: 'single-pull', active: false },
      { key: 'three-card', active: true },
    ]
    expect(filterActiveSpreads(entries).map((e) => e.key)).toEqual(['card-of-the-day', 'three-card'])
    expect(inactiveSpreadKeys(entries)).toEqual(['single-pull'])
  })
})

describe('SpreadsAdminService.getSpreads (T-054b)', () => {
  it('lists every catalog spread with RU/EN titles, active state and labels', async () => {
    const { db } = makeDb()
    const service = new SpreadsAdminService(db)
    const result = await service.getSpreads()
    expect(result.error).toBeUndefined()
    expect(result.spreads).toEqual(
      spreads.map((s) => ({
        key: s.key,
        titleRu: s.nameRu,
        titleEn: s.nameEn,
        active: true,
        label: DEFAULT_PRICE_LABEL,
      })),
    )
  })

  it('reflects stored active=false and stored labels', async () => {
    const { db } = makeDb({
      states: [
        { key: 'three-card', active: false },
        { key: 'horseshoe', active: true },
      ],
      labels: { 'three-card': 'Три карты', 'mystery-spread': 'ignored' },
    })
    const service = new SpreadsAdminService(db)
    const result = await service.getSpreads()
    const byKey = Object.fromEntries((result.spreads ?? []).map((s) => [s.key, s]))
    expect(byKey['three-card']).toMatchObject({ active: false, label: 'Три карты' })
    expect(byKey.horseshoe).toMatchObject({ active: true, label: DEFAULT_PRICE_LABEL })
    expect(byKey['single-pull']).toMatchObject({ active: true, label: DEFAULT_PRICE_LABEL })
    expect(byKey['mystery-spread']).toBeUndefined()
  })

  it('defaults a spread missing from the db to active', async () => {
    const { db } = makeDb({ states: [{ key: 'three-card', active: false }] })
    const result = await new SpreadsAdminService(db).getSpreads()
    const byKey = Object.fromEntries((result.spreads ?? []).map((s) => [s.key, s]))
    expect(byKey['celtic-cross'].active).toBe(true)
  })

  it('surfaces db errors from states and app config', async () => {
    const base = makeDb()
    const db1: SpreadsAdminDb = {
      ...base.db,
      selectSpreadStates: vi.fn(async () => ({ rows: [], error: 'spreads-down' })),
    }
    expect((await new SpreadsAdminService(db1).getSpreads()).error).toBe('spreads-down')

    const db2: SpreadsAdminDb = {
      ...base.db,
      selectAppConfig: vi.fn(async () => ({ value: null, error: 'config-down' })),
    }
    expect((await new SpreadsAdminService(db2).getSpreads()).error).toBe('config-down')
  })
})

describe('SpreadsAdminService.setActive (T-054b, AC-14.2)', () => {
  it.each(['owner', 'admin'] as const)('allows %s to toggle active state', async (role) => {
    const { db, updateSpreadActive } = makeDb()
    const service = new SpreadsAdminService(db)
    expect(await service.setActive('three-card', false, role)).toEqual({ ok: true })
    expect(updateSpreadActive).toHaveBeenCalledWith('three-card', false)
    expect(await service.setActive('three-card', true, role)).toEqual({ ok: true })
    expect(updateSpreadActive).toHaveBeenLastCalledWith('three-card', true)
  })

  it.each(['moderator', 'support', 'user', null, undefined] as const)(
    'forbids role %s without touching the db',
    async (role) => {
      const { db, updateSpreadActive } = makeDb()
      const result = await new SpreadsAdminService(db).setActive('three-card', false, role)
      expect(result).toEqual({ ok: false, error: 'forbidden' })
      expect(updateSpreadActive).not.toHaveBeenCalled()
    },
  )

  it('uses the constructor role by default and an explicit role over it', async () => {
    const { db } = makeDb()
    const ownerService = new SpreadsAdminService(db, 'owner')
    expect(await ownerService.setActive('three-card', false)).toEqual({ ok: true })
    expect(await ownerService.setActive('three-card', true, 'support')).toEqual({
      ok: false,
      error: 'forbidden',
    })
  })

  it('rejects unknown spread keys without touching the db', async () => {
    const { db, updateSpreadActive } = makeDb()
    const result = await new SpreadsAdminService(db).setActive('mystery-spread', false, 'owner')
    expect(result).toEqual({ ok: false, error: 'unknown-spread' })
    expect(updateSpreadActive).not.toHaveBeenCalled()
  })

  it('rejects a non-boolean active state without touching the db', async () => {
    const { db, updateSpreadActive } = makeDb()
    const service = new SpreadsAdminService(db)
    expect(await service.setActive('three-card', 'false' as unknown as boolean, 'owner')).toEqual({
      ok: false,
      error: 'invalid-input',
    })
    expect(updateSpreadActive).not.toHaveBeenCalled()
  })

  it('surfaces a db error when the update fails', async () => {
    const base = makeDb()
    const db: SpreadsAdminDb = {
      ...base.db,
      updateSpreadActive: vi.fn(async () => ({ error: 'rls-denied' })),
    }
    expect(await new SpreadsAdminService(db).setActive('three-card', false, 'admin')).toEqual({
      ok: false,
      error: 'rls-denied',
    })
  })

  it('AC-14.2 data level: inactive spread is removed from the user catalog', async () => {
    const { db } = makeDb()
    const service = new SpreadsAdminService(db)
    await service.setActive('three-card', false, 'owner')
    const { spreads: entries } = await service.getSpreads()
    const catalog = buildCatalog('ru', spreads, { inactiveKeys: inactiveSpreadKeys(entries ?? []) })
    expect(catalog.map((s) => s.key)).not.toContain('three-card')
    expect(catalog).toHaveLength(spreads.length - 1)
  })
})

describe('SpreadsAdminService.saveLabels (T-054b, FR-15 labels)', () => {
  it.each(['owner', 'admin'] as const)('allows %s to save trimmed labels', async (role) => {
    const { db, appConfig } = makeDb()
    const service = new SpreadsAdminService(db)
    const result = await service.saveLabels(
      { 'three-card': '  Три карты  ', horseshoe: 'Подкова' },
      role,
    )
    expect(result).toEqual({ ok: true })
    expect(appConfig.get(PRICE_LABELS_CONFIG_KEY)).toEqual({
      'three-card': 'Три карты',
      horseshoe: 'Подкова',
    })
  })

  it.each(['moderator', 'support', 'user', null, undefined] as const)(
    'forbids role %s without touching the db',
    async (role) => {
      const { db, upsertAppConfig } = makeDb()
      const result = await new SpreadsAdminService(db).saveLabels({ horseshoe: 'X' }, role)
      expect(result).toEqual({ ok: false, error: 'forbidden' })
      expect(upsertAppConfig).not.toHaveBeenCalled()
    },
  )

  it('merges new labels over existing ones, preserving untouched keys', async () => {
    const { db, appConfig } = makeDb({ labels: { 'single-pull': 'Разовый', horseshoe: 'Старое' } })
    const service = new SpreadsAdminService(db)
    expect(await service.saveLabels({ horseshoe: 'Новое' }, 'owner')).toEqual({ ok: true })
    expect(appConfig.get(PRICE_LABELS_CONFIG_KEY)).toEqual({
      'single-pull': 'Разовый',
      horseshoe: 'Новое',
    })
  })

  it('rejects unknown spread keys without writing', async () => {
    const { db, upsertAppConfig } = makeDb()
    const result = await new SpreadsAdminService(db).saveLabels(
      { 'mystery-spread': 'X' },
      'owner',
    )
    expect(result).toEqual({ ok: false, error: 'unknown-spread' })
    expect(upsertAppConfig).not.toHaveBeenCalled()
  })

  it.each([[''], ['   '], [42], [null]])(
    'rejects empty/non-string label %j as invalid-label',
    async (value) => {
      const { db, upsertAppConfig } = makeDb()
      const result = await new SpreadsAdminService(db).saveLabels(
        { horseshoe: value as unknown as string },
        'owner',
      )
      expect(result).toEqual({ ok: false, error: 'invalid-label' })
      expect(upsertAppConfig).not.toHaveBeenCalled()
    },
  )

  it('rejects a 61-char label as label-too-long', async () => {
    const { db, upsertAppConfig } = makeDb()
    const result = await new SpreadsAdminService(db).saveLabels(
      { horseshoe: 'x'.repeat(61) },
      'owner',
    )
    expect(result).toEqual({ ok: false, error: 'label-too-long' })
    expect(upsertAppConfig).not.toHaveBeenCalled()
  })

  it('accepts a 60-char label', async () => {
    const { db, appConfig } = makeDb()
    const longLabel = 'x'.repeat(60)
    expect(await new SpreadsAdminService(db).saveLabels({ horseshoe: longLabel }, 'owner')).toEqual({
      ok: true,
    })
    expect(appConfig.get(PRICE_LABELS_CONFIG_KEY)).toEqual({ horseshoe: longLabel })
  })

  it.each([[null], [undefined], ['nope'], [[]]])(
    'rejects malformed input %j as invalid-input',
    async (input) => {
      const { db, upsertAppConfig } = makeDb()
      const result = await new SpreadsAdminService(db).saveLabels(
        input as unknown as Record<string, string>,
        'owner',
      )
      expect(result).toEqual({ ok: false, error: 'invalid-input' })
      expect(upsertAppConfig).not.toHaveBeenCalled()
    },
  )

  it('rejects an empty label object as invalid-input', async () => {
    const { db, upsertAppConfig } = makeDb()
    expect(await new SpreadsAdminService(db).saveLabels({}, 'owner')).toEqual({
      ok: false,
      error: 'invalid-input',
    })
    expect(upsertAppConfig).not.toHaveBeenCalled()
  })

  it('is idempotent: saving the same labels twice yields the same stored state', async () => {
    const { db, appConfig } = makeDb()
    const service = new SpreadsAdminService(db)
    expect(await service.saveLabels({ horseshoe: 'Подкова' }, 'admin')).toEqual({ ok: true })
    const first = appConfig.get(PRICE_LABELS_CONFIG_KEY)
    expect(await service.saveLabels({ horseshoe: 'Подкова' }, 'admin')).toEqual({ ok: true })
    expect(appConfig.get(PRICE_LABELS_CONFIG_KEY)).toEqual(first)
  })

  it('surfaces a db error when reading existing labels fails', async () => {
    const base = makeDb()
    const db: SpreadsAdminDb = {
      ...base.db,
      selectAppConfig: vi.fn(async () => ({ value: null, error: 'config-down' })),
    }
    expect(await new SpreadsAdminService(db).saveLabels({ horseshoe: 'X' }, 'owner')).toEqual({
      ok: false,
      error: 'config-down',
    })
  })

  it('surfaces a db error when writing labels fails', async () => {
    const base = makeDb()
    const db: SpreadsAdminDb = {
      ...base.db,
      upsertAppConfig: vi.fn(async () => ({ error: 'config-denied' })),
    }
    expect(await new SpreadsAdminService(db).saveLabels({ horseshoe: 'X' }, 'owner')).toEqual({
      ok: false,
      error: 'config-denied',
    })
  })
})
