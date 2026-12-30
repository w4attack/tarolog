import type { SupabaseClient } from '@supabase/supabase-js'
import { AuthService, type AuthClient } from './auth'
import { createClientFromEnv } from './client'
import { createSupabaseFavoritesDb } from './supabase-favorites'
import { FavoritesService } from './favorites'
import { createSupabaseHistoryDb } from './supabase-history'
import { HistoryService } from './history'
import { createSupabaseLanguageApi, type LanguageApi } from './language'
import { createSupabaseProfileApi, type ProfileApi } from './profile'
import { createSupabasePurchaseDb } from './supabase-purchase'
import { PurchaseService } from './purchase'
import { demoGateway } from './gateway'
import { createSupabaseRolesDb } from './supabase-roles'
import { RoleService, type Role, type RoleApi } from './roles'
import { createSupabaseStarsDb } from './supabase-stars'
import { StarsService } from './stars'
import { createSupabaseThemeApi, type ThemeApi } from './theme'
import { createSupabaseWeeklyDb } from './supabase-weekly'
import {
  defaultWeeklyConfig,
  WeeklyService,
  type WeeklyConfig,
  type WeeklyMode,
} from './weekly'
import { defaultWeekBoundary, type WeekBoundary } from './week'
import type { Price } from '../catalog/catalog'
import type { CatalogSource } from '../catalog/data'
import { makeCatalogSource } from '../catalog/data'
import type { AdminApis } from '../ui/admin/AdminSection'
import {
  ContentAdminService,
  type ContentOverrides,
  type ContentAdminDb,
} from './admin/contentAdmin'
import { createSupabaseContentAdminDb } from './admin/supabase-content-admin'
import { PricingAdminService, type PricingAdminDb } from './admin/pricingAdmin'
import { createSupabasePricingAdminDb } from './admin/supabase-pricing-admin'
import { SubscriptionPlansService } from './admin/subscriptionPlans'
import { createSupabaseAdminPrefsApi } from './adminPrefs'
import { SpreadsAdminService, inactiveSpreadKeys, type SpreadsAdminDb } from './admin/spreadsAdmin'
import { createSupabaseSpreadsAdminDb } from './admin/supabase-spreads-admin'
import {
  TogglesAdminService,
  type GetTogglesResult,
  type FeatureToggles,
} from './admin/togglesAdmin'
import { createSupabaseTogglesAdminDb } from './admin/supabase-toggles-admin'
import {
  LOGIN_REDIRECT_CONFIG_KEY,
  LoginRedirectService,
  parseLoginRedirect,
  type LoginRedirectTarget,
} from './admin/loginRedirect'
import { TransactionsAdminService } from './admin/transactionsAdmin'
import { createSupabaseTransactionsAdminDb } from './admin/supabase-transactions-admin'
import { RolesAdminService } from './admin/rolesAdmin'
import { createSupabaseRolesAdminRpcDb } from './admin/supabase-roles-admin-rpc'
import { UsersAdminService } from './admin/usersAdmin'
import { createSupabaseUsersAdminRpcDb } from './admin/supabase-users-admin-rpc'
import { GrantsAdminService } from './admin/grantsAdmin'
import { createSupabaseGrantsAdminRpcDb } from './admin/supabase-grants-admin-rpc'
import { StatsAdminService } from './admin/statsAdmin'
import { createSupabaseStatsAdminRpcDb } from './admin/supabase-stats-admin-rpc'
import { AdminStarsService } from './admin/starsAdmin'
import { createSupabaseStarsAdminRpcDb } from './admin/supabase-stars-admin-rpc'

export const WEEKLY_MODE_CONFIG_KEY = 'weekly_mode'
export const WEEK_BOUNDARY_CONFIG_KEY = 'week_boundary'
export const WEEKLY_SPREAD_CONFIG_KEY = 'weekly_spread'

/** Build the live auth service around an existing Supabase client. */
export function createAuthService(client: SupabaseClient): AuthService {
  const authClient: AuthClient = {
    signUp: (credentials) => client.auth.signUp(credentials),
    signInWithPassword: (credentials) => client.auth.signInWithPassword(credentials),
    signOut: () => client.auth.signOut(),
    getSession: () => client.auth.getSession(),
  }
  const accountBlocked = async (): Promise<boolean> => {
    const { data: userData, error: userError } = await client.auth.getUser()
    if (userError || !userData.user) return false
    const { data, error } = await client
      .from('profiles')
      .select('is_blocked')
      .eq('id', userData.user.id)
      .maybeSingle()
    if (error) return false
    return (data as { is_blocked?: unknown } | null)?.is_blocked === true
  }
  return new AuthService(authClient, accountBlocked)
}

/** Build the live auth service from Vite env; returns undefined when Supabase is not configured. */
export function createAuthServiceFromEnv(): AuthService | undefined {
  try {
    return createAuthService(createClientFromEnv())
  } catch {
    return undefined
  }
}

export interface PublicRuntime {
  client: SupabaseClient
  auth: AuthService
  profile: ProfileApi
  language: LanguageApi
  theme: ThemeApi
  roles: RoleApi
}

export interface UserRuntime {
  history: HistoryService
  favorites: FavoritesService
  stars: StarsService
  purchase: PurchaseService
  weekly: WeeklyService
}

export interface PublicSettings {
  prices: Record<string, Price | undefined>
  inactiveSpreads: string[]
  overrides: ContentOverrides | null
  features: FeatureToggles | undefined
  weeklyConfig: WeeklyConfig
  loginRedirect: LoginRedirectTarget
}

export const defaultPublicSettings: PublicSettings = {
  prices: {},
  inactiveSpreads: [],
  overrides: null,
  features: undefined,
  weeklyConfig: {
    ...defaultWeeklyConfig,
    boundary: defaultWeekBoundary,
  },
  loginRedirect: 'home',
}

/** Create the client-bound public APIs used by the live app. */
export function createPublicRuntime(client: SupabaseClient): PublicRuntime {
  return {
    client,
    auth: createAuthService(client),
    profile: createSupabaseProfileApi(client),
    language: createSupabaseLanguageApi(client),
    theme: createSupabaseThemeApi(client),
    roles: new RoleService(createSupabaseRolesDb(client)),
  }
}

/** Create the client-bound runtime from env; null means the app runs without Supabase. */
export function createRuntimeFromEnv(): PublicRuntime | null {
  try {
    return createPublicRuntime(createClientFromEnv())
  } catch {
    return null
  }
}

/** Create services whose rows belong to the signed-in user. */
export function createUserRuntime(
  client: SupabaseClient,
  userId: string,
  weeklyConfig: WeeklyConfig = defaultPublicSettings.weeklyConfig,
): UserRuntime {
  return {
    history: new HistoryService(createSupabaseHistoryDb(client, userId)),
    favorites: new FavoritesService(createSupabaseFavoritesDb(client, userId)),
    stars: new StarsService(createSupabaseStarsDb(client, userId)),
    purchase: new PurchaseService(createSupabasePurchaseDb(client, userId), demoGateway, userId),
    weekly: new WeeklyService(createSupabaseWeeklyDb(client, userId), weeklyConfig),
  }
}

/** Admin services that are ready for live configuration pages (staff-only via RLS/RPC). */
export function createAdminApis(
  client: SupabaseClient,
  role: Role | null = null,
  userId: string | null = null,
): AdminApis {
  return {
    contentAdmin: new ContentAdminService(
      createSupabaseContentAdminDb(client) as ContentAdminDb,
    ),
    pricingAdmin: new PricingAdminService(
      createSupabasePricingAdminDb(client) as PricingAdminDb,
    ),
    subscriptionPlansAdmin: new SubscriptionPlansService(
      createSupabasePricingAdminDb(client),
      role,
    ),
    adminPrefs: createSupabaseAdminPrefsApi(client),
    spreadsAdmin: new SpreadsAdminService(
      createSupabaseSpreadsAdminDb(client) as SpreadsAdminDb,
    ),
    togglesAdmin: new TogglesAdminService(createSupabaseTogglesAdminDb(client)),
    loginRedirectAdmin: new LoginRedirectService(
      createSupabasePricingAdminDb(client),
      role,
    ),
    transactionsAdmin: new TransactionsAdminService(
      createSupabaseTransactionsAdminDb(client),
      role,
    ),
    rolesAdmin: new RolesAdminService(createSupabaseRolesAdminRpcDb(client), userId),
    usersAdmin: new UsersAdminService(createSupabaseUsersAdminRpcDb(client), role),
    grantsAdmin: new GrantsAdminService(createSupabaseGrantsAdminRpcDb(client), role),
    statsAdmin: new StatsAdminService(createSupabaseStatsAdminRpcDb(client)),
    starsAdmin: new AdminStarsService(createSupabaseStarsAdminRpcDb(client), role),
  }
}

function parseJsonLike(raw: unknown): unknown {
  if (typeof raw !== 'string') return raw
  const trimmed = raw.trim()
  if (!trimmed) return raw
  try {
    return JSON.parse(trimmed)
  } catch {
    return raw
  }
}

export function parseWeekBoundary(raw: unknown): WeekBoundary {
  const value = parseJsonLike(raw)
  const obj =
    value !== null && typeof value === 'object' && !Array.isArray(value)
      ? (value as Record<string, unknown>)
      : {}
  const weekday =
    typeof obj.weekday === 'number' &&
    Number.isInteger(obj.weekday) &&
    obj.weekday >= 0 &&
    obj.weekday <= 6
      ? obj.weekday
      : defaultWeekBoundary.weekday
  const hour =
    typeof obj.hour === 'number' &&
    Number.isInteger(obj.hour) &&
    obj.hour >= 0 &&
    obj.hour <= 23
      ? obj.hour
      : defaultWeekBoundary.hour
  return { weekday, hour }
}

export function parseWeeklyConfig(values: {
  mode?: unknown
  boundary?: unknown
  spreadKey?: unknown
}): WeeklyConfig {
  const rawMode = parseJsonLike(values.mode)
  const mode: WeeklyMode = rawMode === 'any_spread' ? 'any_spread' : 'spread_of_week'
  const rawSpread = parseJsonLike(values.spreadKey)
  const spreadOfWeek =
    mode === 'spread_of_week' && typeof rawSpread === 'string' && rawSpread.trim()
      ? rawSpread.trim()
      : null
  return {
    mode,
    spreadOfWeek,
    boundary: parseWeekBoundary(values.boundary),
  }
}

async function readConfigValue(client: SupabaseClient, key: string): Promise<unknown> {
  const { data, error } = await client
    .from('app_config')
    .select('value')
    .eq('key', key)
    .maybeSingle()
  if (error) throw new Error(error.message)
  return parseJsonLike((data as { value?: unknown } | null)?.value)
}

/** Load weekly config from app_config; any read failure keeps the safe defaults. */
export async function loadWeeklyConfig(client: SupabaseClient): Promise<WeeklyConfig> {
  try {
    const [mode, boundary, spreadKey] = await Promise.all([
      readConfigValue(client, WEEKLY_MODE_CONFIG_KEY),
      readConfigValue(client, WEEK_BOUNDARY_CONFIG_KEY),
      readConfigValue(client, WEEKLY_SPREAD_CONFIG_KEY),
    ])
    return parseWeeklyConfig({ mode, boundary, spreadKey })
  } catch {
    return parseWeeklyConfig({})
  }
}

function emptyPrices(): Record<string, Price | undefined> {
  return {}
}

/** Load the public pricing/content/toggle/weekly settings; failures degrade to local defaults. */
export async function loadPublicSettings(client: SupabaseClient): Promise<PublicSettings> {
  const pricingDb = createSupabasePricingAdminDb(client)
  const spreadsDb = createSupabaseSpreadsAdminDb(client)
  const contentDb = createSupabaseContentAdminDb(client)
  const togglesService = new TogglesAdminService(createSupabaseTogglesAdminDb(client))

  const [pricingRes, statesRes, contentRes, togglesRes, weeklyConfig, loginRedirectRaw] =
    await Promise.all([
      pricingDb.selectSpreadPrices().catch(() => ({ rows: [], error: 'network' })),
      spreadsDb.selectSpreadStates().catch(() => ({ rows: [], error: 'network' })),
      contentDb.selectContentOverrides().catch(() => ({ overrides: {}, error: 'network' })),
      togglesService
        .getToggles()
        .catch((): GetTogglesResult => ({ error: 'network' })),
      loadWeeklyConfig(client),
      readConfigValue(client, LOGIN_REDIRECT_CONFIG_KEY).catch(() => null),
    ])

  const prices = emptyPrices()
  if (!pricingRes.error) {
    for (const row of pricingRes.rows) {
      if (row.amount !== null) prices[row.key] = { amount: row.amount, currency: row.currency }
    }
  }

  return {
    prices,
    inactiveSpreads: statesRes.error ? [] : inactiveSpreadKeys(statesRes.rows),
    overrides: contentRes.error ? null : contentRes.overrides,
    features: togglesRes.error ? undefined : togglesRes.toggles,
    weeklyConfig,
    loginRedirect: parseLoginRedirect(loginRedirectRaw),
  }
}

/** Build the catalog source from loaded settings, keeping local defaults for missing keys. */
export function createCatalogSourceFromSettings(settings: PublicSettings): CatalogSource {
  return makeCatalogSource({
    prices: settings.prices,
    inactiveKeys: settings.inactiveSpreads,
  })
}
