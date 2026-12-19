import { describe, it, expect, vi } from 'vitest'
import {
  TogglesAdminService,
  FEATURES_CONFIG_KEY,
  KNOWN_FEATURES,
  DEFAULT_FEATURES,
  isFeatureEnabled,
  type FeatureKey,
  type FeatureToggles,
  type TogglesAdminDb,
} from './togglesAdmin'

function makeDb(seed?: { stored?: unknown; selectError?: string; upsertError?: string }) {
  const appConfig = new Map<string, unknown>()
  if (seed && 'stored' in seed) appConfig.set(FEATURES_CONFIG_KEY, seed.stored)

  const selectAppConfig = vi.fn(async (key: string) => {
    if (seed?.selectError) return { value: null, error: seed.selectError }
    return { value: appConfig.has(key) ? appConfig.get(key) : null }
  })
  const upsertAppConfig = vi.fn(async (key: string, value: unknown) => {
    if (seed?.upsertError) return { error: seed.upsertError }
    appConfig.set(key, value)
    return {}
  })

  const db: TogglesAdminDb = { selectAppConfig, upsertAppConfig }
  return { db, appConfig, selectAppConfig, upsertAppConfig }
}

describe('togglesAdmin constants (T-055)', () => {
  it('exposes the app_config key and known feature keys', () => {
    expect(FEATURES_CONFIG_KEY).toBe('features')
    expect(KNOWN_FEATURES).toEqual(
      expect.arrayContaining([
        'stars_spending',
        'subscription_charging',
        'consultant',
        'language_switcher',
      ]),
    )
  })

  it('ships safe defaults: spending/charging off, consultant/switcher on', () => {
    expect(DEFAULT_FEATURES.stars_spending).toBe(false)
    expect(DEFAULT_FEATURES.subscription_charging).toBe(false)
    expect(DEFAULT_FEATURES.consultant).toBe(true)
    expect(DEFAULT_FEATURES.language_switcher).toBe(true)
    for (const key of KNOWN_FEATURES) {
      expect(typeof DEFAULT_FEATURES[key]).toBe('boolean')
    }
  })
})

describe('isFeatureEnabled helper (T-055)', () => {
  const toggles: FeatureToggles = {
    stars_spending: true,
    subscription_charging: false,
    consultant: true,
    language_switcher: false,
  }

  it('returns the stored boolean for a known key', () => {
    expect(isFeatureEnabled(toggles, 'stars_spending', false)).toBe(true)
    expect(isFeatureEnabled(toggles, 'subscription_charging', true)).toBe(false)
    expect(isFeatureEnabled(toggles, 'language_switcher', true)).toBe(false)
  })

  it('falls back when toggles are missing, the key is absent or the value is not boolean', () => {
    expect(isFeatureEnabled(null, 'stars_spending', false)).toBe(false)
    expect(isFeatureEnabled(undefined, 'consultant', true)).toBe(true)
    expect(isFeatureEnabled({}, 'consultant', true)).toBe(true)
    expect(
      isFeatureEnabled(
        { stars_spending: 'yes' } as unknown as FeatureToggles,
        'stars_spending',
        false,
      ),
    ).toBe(false)
    expect(
      isFeatureEnabled({ consultant: undefined } as unknown as FeatureToggles, 'consultant', true),
    ).toBe(true)
  })

  it('uses the key default when no fallback is supplied, and false for unknown keys', () => {
    expect(isFeatureEnabled({}, 'consultant')).toBe(true)
    expect(isFeatureEnabled({}, 'stars_spending')).toBe(false)
    expect(isFeatureEnabled(toggles, 'does_not_exist' as FeatureKey)).toBe(false)
    expect(isFeatureEnabled(toggles, 'does_not_exist' as FeatureKey, true)).toBe(true)
  })
})

describe('TogglesAdminService.getToggles (T-055)', () => {
  it('returns defaults when app_config has no features row', async () => {
    const { db, selectAppConfig } = makeDb()
    const service = new TogglesAdminService(db)
    const result = await service.getToggles()
    expect(result.error).toBeUndefined()
    expect(result.toggles).toEqual(DEFAULT_FEATURES)
    expect(selectAppConfig).toHaveBeenCalledWith('features')
  })

  it('merges stored booleans over defaults and ignores unknown keys', async () => {
    const { db } = makeDb({
      stored: {
        stars_spending: true,
        consultant: false,
        unknown_feature: true,
        language_switcher: 'nope',
      },
    })
    const result = await new TogglesAdminService(db).getToggles()
    expect(result.error).toBeUndefined()
    expect(result.toggles).toEqual({
      stars_spending: true,
      subscription_charging: false,
      consultant: false,
      language_switcher: true,
    })
  })

  it('returns defaults for malformed stored values instead of throwing', async () => {
    for (const stored of [null, undefined, 'garbage', 42, true, [], ['stars_spending']]) {
      const { db } = makeDb({ stored })
      const result = await new TogglesAdminService(db).getToggles()
      expect(result.error).toBeUndefined()
      expect(result.toggles).toEqual(DEFAULT_FEATURES)
    }
  })

  it('returns a stable error and no toggles when the DB read fails', async () => {
    const { db } = makeDb({ selectError: 'config denied' })
    expect(await new TogglesAdminService(db).getToggles()).toEqual({ error: 'config denied' })
  })
})

describe('TogglesAdminService.saveToggles (T-055)', () => {
  it('requires owner/admin: guest, user, moderator and support are forbidden', async () => {
    for (const role of [null, undefined, 'user', 'moderator', 'support'] as const) {
      const { db, upsertAppConfig } = makeDb()
      const service = new TogglesAdminService(db, role)
      const result = await service.saveToggles({ stars_spending: true }, role ?? undefined)
      expect(result).toEqual({ ok: false, error: 'forbidden' })
      expect(upsertAppConfig).not.toHaveBeenCalled()
    }
  })

  it('allows owner and admin (constructor default or per-call role)', async () => {
    const a = makeDb()
    expect(
      await new TogglesAdminService(a.db, 'owner').saveToggles({ stars_spending: true }),
    ).toEqual({ ok: true })

    const b = makeDb()
    expect(
      await new TogglesAdminService(b.db).saveToggles({ stars_spending: true }, 'admin'),
    ).toEqual({ ok: true })
  })

  it('rejects non-object input with invalid-input', async () => {
    const invalidInputs = [null, undefined, 'x', 1, true, ['stars_spending']]
    for (const input of invalidInputs) {
      const { db, upsertAppConfig } = makeDb()
      const result = await new TogglesAdminService(db, 'admin').saveToggles(
        input as unknown as Partial<FeatureToggles>,
      )
      expect(result).toEqual({ ok: false, error: 'invalid-input' })
      expect(upsertAppConfig).not.toHaveBeenCalled()
    }
  })

  it('rejects unknown feature keys with unknown-feature and writes nothing', async () => {
    const { db, upsertAppConfig } = makeDb()
    const result = await new TogglesAdminService(db, 'admin').saveToggles({
      stars_spending: true,
      mystery_flag: false,
    } as unknown as Partial<FeatureToggles>)
    expect(result).toEqual({ ok: false, error: 'unknown-feature' })
    expect(upsertAppConfig).not.toHaveBeenCalled()
  })

  it('rejects non-boolean values with invalid-value and writes nothing', async () => {
    for (const value of ['true', 1, 0, null, undefined, {}, []]) {
      const { db, upsertAppConfig } = makeDb()
      const result = await new TogglesAdminService(db, 'admin').saveToggles({
        stars_spending: value,
      } as unknown as Partial<FeatureToggles>)
      expect(result).toEqual({ ok: false, error: 'invalid-value' })
      expect(upsertAppConfig).not.toHaveBeenCalled()
    }
  })

  it('saves a full normalized toggle map over partial input, keeping stored values for omitted keys', async () => {
    const { db, appConfig, upsertAppConfig } = makeDb({
      stored: { consultant: false, stars_spending: true },
    })
    const result = await new TogglesAdminService(db, 'admin').saveToggles({
      subscription_charging: true,
    })
    expect(result).toEqual({ ok: true })
    const expected = {
      stars_spending: true,
      subscription_charging: true,
      consultant: false,
      language_switcher: true,
    }
    expect(upsertAppConfig).toHaveBeenCalledTimes(1)
    expect(upsertAppConfig).toHaveBeenCalledWith('features', expected)
    expect(appConfig.get('features')).toEqual(expected)
  })

  it('saving the same toggles twice is idempotent', async () => {
    const { db, appConfig, upsertAppConfig } = makeDb()
    const service = new TogglesAdminService(db, 'owner')
    const input = { stars_spending: true, consultant: false }
    expect(await service.saveToggles(input)).toEqual({ ok: true })
    const first = { ...(appConfig.get('features') as Record<string, boolean>) }
    expect(await service.saveToggles(input)).toEqual({ ok: true })
    expect(appConfig.get('features')).toEqual(first)
    expect(upsertAppConfig).toHaveBeenCalledTimes(2)
    expect(upsertAppConfig).toHaveBeenLastCalledWith('features', first)
  })

  it('surfaces DB errors from read and write as stable results', async () => {
    const readBroken = makeDb({ selectError: 'read denied' })
    expect(
      await new TogglesAdminService(readBroken.db, 'admin').saveToggles({ consultant: false }),
    ).toEqual({ ok: false, error: 'read denied' })
    expect(readBroken.upsertAppConfig).not.toHaveBeenCalled()

    const writeBroken = makeDb({ upsertError: 'write denied' })
    expect(
      await new TogglesAdminService(writeBroken.db, 'admin').saveToggles({ consultant: false }),
    ).toEqual({ ok: false, error: 'write denied' })
  })
})
