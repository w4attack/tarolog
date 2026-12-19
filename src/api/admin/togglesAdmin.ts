import type { Role } from '../roles'

export const FEATURES_CONFIG_KEY = 'features'

export const KNOWN_FEATURES = [
  'stars_spending',
  'subscription_charging',
  'consultant',
  'language_switcher',
] as const
export type FeatureKey = (typeof KNOWN_FEATURES)[number]

export type FeatureToggles = Record<FeatureKey, boolean>

export const DEFAULT_FEATURES: Readonly<FeatureToggles> = {
  stars_spending: false,
  subscription_charging: false,
  consultant: true,
  language_switcher: true,
}

const SAVE_ROLES: readonly Role[] = ['owner', 'admin']

export interface TogglesAdminDb {
  selectAppConfig(key: string): Promise<{ value: unknown; error?: string }>
  upsertAppConfig(key: string, value: unknown): Promise<{ error?: string }>
}

export interface GetTogglesResult {
  toggles?: FeatureToggles
  error?: string
}

export type SaveTogglesResult = { ok: true } | { ok: false; error: string }

export interface TogglesAdminApi {
  getToggles(): Promise<GetTogglesResult>
  saveToggles(input: Partial<FeatureToggles>, role?: Role | null): Promise<SaveTogglesResult>
}

function isKnownFeature(key: string): key is FeatureKey {
  return (KNOWN_FEATURES as readonly string[]).includes(key)
}

function isBooleanRecord(raw: unknown): boolean {
  return raw !== null && typeof raw === 'object' && !Array.isArray(raw)
}

/** Parses stored app_config `features` into a complete toggle map (malformed → defaults). */
export function normalizeToggles(raw: unknown): FeatureToggles {
  const result = { ...DEFAULT_FEATURES }
  if (!isBooleanRecord(raw)) return result
  const obj = raw as Record<string, unknown>
  for (const key of KNOWN_FEATURES) {
    const value = obj[key]
    if (typeof value === 'boolean') result[key] = value
  }
  return result
}

/**
 * Pure helper for user UI: reads one toggle from a toggle map, falling back to
 * the supplied default (or the built-in feature default) when absent/invalid.
 */
export function isFeatureEnabled(
  toggles: Partial<FeatureToggles> | null | undefined,
  key: FeatureKey,
  fallback?: boolean,
): boolean {
  const fallbackValue = fallback ?? (isKnownFeature(key) ? DEFAULT_FEATURES[key] : false)
  if (!isBooleanRecord(toggles)) return fallbackValue
  const value = (toggles as Record<string, unknown>)[key]
  return typeof value === 'boolean' ? value : fallbackValue
}

type ValidationResult =
  | { ok: true; toggles: Partial<FeatureToggles> }
  | { ok: false; error: string }

function validateInput(input: unknown): ValidationResult {
  if (!isBooleanRecord(input)) return { ok: false, error: 'invalid-input' }
  const obj = input as Record<string, unknown>
  const toggles: Partial<FeatureToggles> = {}
  for (const key of Object.keys(obj)) {
    if (!isKnownFeature(key)) return { ok: false, error: 'unknown-feature' }
    const value = obj[key]
    if (typeof value !== 'boolean') return { ok: false, error: 'invalid-value' }
    toggles[key] = value
  }
  return { ok: true, toggles }
}

/**
 * Feature toggles service (FR-14, FR-19). Reads/writes app_config `features`
 * through the injectable TogglesAdminDb port; only owner/admin may save (RLS
 * mirrors this). Partial saves merge onto the stored state and are idempotent.
 */
export class TogglesAdminService implements TogglesAdminApi {
  constructor(
    private db: TogglesAdminDb,
    private defaultRole: Role | null = null,
  ) {}

  async getToggles(): Promise<GetTogglesResult> {
    const res = await this.db.selectAppConfig(FEATURES_CONFIG_KEY)
    if (res.error) return { error: res.error }
    return { toggles: normalizeToggles(res.value) }
  }

  async saveToggles(
    input: Partial<FeatureToggles>,
    role: Role | null | undefined = this.defaultRole,
  ): Promise<SaveTogglesResult> {
    if (role === null || role === undefined || !SAVE_ROLES.includes(role)) {
      return { ok: false, error: 'forbidden' }
    }

    const validated = validateInput(input)
    if (!validated.ok) return { ok: false, error: validated.error }

    const current = await this.getToggles()
    if (current.error || !current.toggles) {
      return { ok: false, error: current.error ?? 'load-failed' }
    }

    const next: FeatureToggles = { ...current.toggles, ...validated.toggles }
    const res = await this.db.upsertAppConfig(FEATURES_CONFIG_KEY, next)
    if (res.error) return { ok: false, error: res.error }
    return { ok: true }
  }
}
