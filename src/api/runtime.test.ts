import { describe, it, expect, vi } from 'vitest'
import type { SupabaseClient } from '@supabase/supabase-js'
import {
  createAdminApis,
  createPublicRuntime,
  createUserRuntime,
  defaultPublicSettings,
  loadPublicSettings,
  loadWeeklyConfig,
  parseWeekBoundary,
  parseWeeklyConfig,
} from './runtime'
import { HistoryService } from './history'
import { FavoritesService } from './favorites'
import { StarsService } from './stars'
import { PurchaseService } from './purchase'
import { WeeklyService, type WeeklyConfig } from './weekly'
import { defaultWeekBoundary } from './week'

function configClient(values: Record<string, unknown>) {
  const eq = vi.fn((_column: string, key: string) => ({
    maybeSingle: vi.fn().mockResolvedValue(
      key in values ? { data: { value: values[key] }, error: null } : { data: null, error: null },
    ),
  }))
  const select = vi.fn(() => ({ eq }))
  const from = vi.fn(() => ({ select }))
  return { client: { from } as unknown as SupabaseClient, from, select, eq }
}

describe('runtime weekly config (D-017)', () => {
  it('parses mode, boundary and spread key with safe defaults', () => {
    expect(parseWeeklyConfig({})).toEqual({
      mode: 'spread_of_week',
      spreadOfWeek: null,
      boundary: defaultWeekBoundary,
    })
    expect(
      parseWeeklyConfig({
        mode: 'any_spread',
        boundary: { weekday: 0, hour: 12, timezone: 'UTC' },
        spreadKey: '  three-card  ',
      }),
    ).toEqual({
      mode: 'any_spread',
      spreadOfWeek: null,
      boundary: { weekday: 0, hour: 12 },
    })
    expect(
      parseWeeklyConfig({
        mode: 'spread_of_week',
        boundary: 'invalid',
        spreadKey: ' celtic-cross ',
      }),
    ).toEqual({
      mode: 'spread_of_week',
      spreadOfWeek: 'celtic-cross',
      boundary: defaultWeekBoundary,
    })
    expect(parseWeeklyConfig({ mode: 'spread_of_week', spreadKey: '   ' })).toMatchObject({
      spreadOfWeek: null,
    })
  })

  it('validates boundary fields individually', () => {
    expect(parseWeekBoundary({ weekday: 6, hour: 23 })).toEqual({ weekday: 6, hour: 23 })
    expect(parseWeekBoundary({ weekday: 7, hour: -1 })).toEqual(defaultWeekBoundary)
    expect(parseWeekBoundary({ weekday: 2.5, hour: '1' })).toEqual(defaultWeekBoundary)
    expect(parseWeekBoundary({ weekday: 3 })).toEqual({ weekday: 3, hour: 0 })
    expect(parseWeekBoundary(null)).toEqual(defaultWeekBoundary)
  })

  it('loads app_config keys through the public client', async () => {
    const m = configClient({
      weekly_mode: 'any_spread',
      week_boundary: { weekday: 0, hour: 12 },
      weekly_spread: 'three-card',
    })
    const config = await loadWeeklyConfig(m.client)
    expect(config).toEqual({
      mode: 'any_spread',
      spreadOfWeek: null,
      boundary: { weekday: 0, hour: 12 },
    })
    expect(m.from).toHaveBeenCalledWith('app_config')
    expect(m.eq).toHaveBeenCalledWith('key', 'weekly_mode')
    expect(m.eq).toHaveBeenCalledWith('key', 'week_boundary')
    expect(m.eq).toHaveBeenCalledWith('key', 'weekly_spread')
  })

  it('falls back to safe defaults when the loader fails', async () => {
    const client = {
      from: vi.fn(() => {
        throw new Error('offline')
      }),
    } as unknown as SupabaseClient
    await expect(loadWeeklyConfig(client)).resolves.toEqual({
      mode: 'spread_of_week',
      spreadOfWeek: null,
      boundary: defaultWeekBoundary,
    })
  })
})

describe('runtime service containers', () => {
  const client = { from: vi.fn() } as unknown as SupabaseClient
  const weekly: WeeklyConfig = {
    mode: 'any_spread',
    spreadOfWeek: null,
    boundary: defaultWeekBoundary,
  }

  it('creates auth, profile, language, theme and role APIs', () => {
    const runtime = createPublicRuntime(client)
    expect(runtime.client).toBe(client)
    expect(runtime.auth.getStatus()).toBe('unknown')
    expect(typeof runtime.profile.getProfile).toBe('function')
    expect(typeof runtime.language.getLanguage).toBe('function')
    expect(typeof runtime.theme.getTheme).toBe('function')
    expect(typeof runtime.roles.getRole).toBe('function')
  })

  it('creates user-scoped services', () => {
    const services = createUserRuntime(client, 'user-1', weekly)
    expect(services.history).toBeInstanceOf(HistoryService)
    expect(services.favorites).toBeInstanceOf(FavoritesService)
    expect(services.stars).toBeInstanceOf(StarsService)
    expect(services.purchase).toBeInstanceOf(PurchaseService)
    expect(services.weekly).toBeInstanceOf(WeeklyService)
    expect(services.purchase.idempotencyKey('three-card')).toBe('user-1:three-card')
  })

  it('creates admin APIs for the configurable live pages', () => {
    const apis = createAdminApis(client)
    expect(typeof apis.contentAdmin?.saveOverride).toBe('function')
    expect(typeof apis.spreadsAdmin?.setActive).toBe('function')
    expect(typeof apis.togglesAdmin?.saveToggles).toBe('function')
    expect(typeof apis.pricingAdmin?.saveConfig).toBe('function')
  })

  it('loads public settings and falls back safely offline', async () => {
    const offline = {
      from: vi.fn(() => {
        throw new Error('offline')
      }),
    } as unknown as SupabaseClient
    await expect(loadPublicSettings(offline)).resolves.toEqual(defaultPublicSettings)
  })
})
