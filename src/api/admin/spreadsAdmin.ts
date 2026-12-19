import type { Role } from '../roles'
import { spreads } from '../../content/spreads'
import {
  DEFAULT_PRICE_LABEL,
  KNOWN_SPREAD_KEYS,
  MAX_PRICE_LABEL_LENGTH,
  PRICE_LABELS_CONFIG_KEY,
  type SpreadKey,
} from './pricingAdmin'

export { DEFAULT_PRICE_LABEL, PRICE_LABELS_CONFIG_KEY }
export type { SpreadKey }

const WRITE_ROLES: readonly Role[] = ['owner', 'admin']

export interface StoredSpreadState {
  key: string
  active: boolean
}

export interface SpreadAdminEntry {
  key: string
  titleRu: string
  titleEn: string
  active: boolean
  label: string
}

export interface SpreadsAdminDb {
  selectSpreadStates(): Promise<{ rows: StoredSpreadState[]; error?: string }>
  updateSpreadActive(key: string, active: boolean): Promise<{ error?: string }>
  selectAppConfig(key: string): Promise<{ value: unknown; error?: string }>
  upsertAppConfig(key: string, value: unknown): Promise<{ error?: string }>
}

export interface GetSpreadsResult {
  spreads?: SpreadAdminEntry[]
  error?: string
}

export type SpreadsAdminWriteResult = { ok: true } | { ok: false; error: string }

export interface SpreadsAdminApi {
  getSpreads(): Promise<GetSpreadsResult>
  setActive(
    key: string,
    active: boolean,
    role?: Role | null,
  ): Promise<SpreadsAdminWriteResult>
  saveLabels(
    labels: Record<string, string>,
    role?: Role | null,
  ): Promise<SpreadsAdminWriteResult>
}

export function isKnownSpreadKey(key: unknown): key is SpreadKey {
  return typeof key === 'string' && (KNOWN_SPREAD_KEYS as readonly string[]).includes(key)
}

export type LabelValidation =
  | { ok: true; value: string }
  | { ok: false; error: 'invalid-label' | 'label-too-long' }

export function validateSpreadLabel(raw: unknown): LabelValidation {
  if (typeof raw !== 'string') return { ok: false, error: 'invalid-label' }
  const trimmed = raw.trim()
  if (trimmed === '') return { ok: false, error: 'invalid-label' }
  if (trimmed.length > MAX_PRICE_LABEL_LENGTH) return { ok: false, error: 'label-too-long' }
  return { ok: true, value: trimmed }
}

export function parseStoredLabels(raw: unknown): Partial<Record<SpreadKey, string>> {
  if (raw === null || typeof raw !== 'object' || Array.isArray(raw)) return {}
  const obj = raw as Record<string, unknown>
  const labels: Partial<Record<SpreadKey, string>> = {}
  for (const key of KNOWN_SPREAD_KEYS) {
    const value = obj[key]
    if (typeof value !== 'string') continue
    const trimmed = value.trim()
    if (trimmed === '') continue
    labels[key] = trimmed.slice(0, MAX_PRICE_LABEL_LENGTH)
  }
  return labels
}

export function filterActiveSpreads<T extends { active: boolean }>(entries: readonly T[]): T[] {
  return entries.filter((entry) => entry.active)
}

export function inactiveSpreadKeys(
  entries: readonly Pick<SpreadAdminEntry, 'key' | 'active'>[],
): string[] {
  return entries.filter((entry) => !entry.active).map((entry) => entry.key)
}

function isWriteRole(role: Role | null | undefined): role is Role {
  return role !== null && role !== undefined && WRITE_ROLES.includes(role)
}

/**
 * Spreads admin service (FR-14 active state + FR-15 price labels).
 * Reads/writes through the injectable SpreadsAdminDb port; only owner/admin
 * may write (RLS mirrors this). Price amounts are owned by PricingAdminService.
 */
export class SpreadsAdminService implements SpreadsAdminApi {
  constructor(
    private db: SpreadsAdminDb,
    private defaultRole: Role | null = null,
  ) {}

  async getSpreads(): Promise<GetSpreadsResult> {
    const [statesRes, labelsRes] = await Promise.all([
      this.db.selectSpreadStates(),
      this.db.selectAppConfig(PRICE_LABELS_CONFIG_KEY),
    ])
    if (statesRes.error) return { error: statesRes.error }
    if (labelsRes.error) return { error: labelsRes.error }

    const activeByKey = new Map(statesRes.rows.map((row) => [row.key, row.active]))
    const labels = parseStoredLabels(labelsRes.value)

    const entries: SpreadAdminEntry[] = spreads.map((spread) => {
      const storedActive = activeByKey.get(spread.key)
      const label = isKnownSpreadKey(spread.key) ? labels[spread.key] : undefined
      return {
        key: spread.key,
        titleRu: spread.nameRu,
        titleEn: spread.nameEn,
        active: storedActive === undefined ? true : storedActive === true,
        label: label ?? DEFAULT_PRICE_LABEL,
      }
    })
    return { spreads: entries }
  }

  async setActive(
    key: string,
    active: boolean,
    role: Role | null | undefined = this.defaultRole,
  ): Promise<SpreadsAdminWriteResult> {
    if (!isWriteRole(role)) return { ok: false, error: 'forbidden' }
    if (!isKnownSpreadKey(key)) return { ok: false, error: 'unknown-spread' }
    if (typeof active !== 'boolean') return { ok: false, error: 'invalid-input' }

    const res = await this.db.updateSpreadActive(key, active)
    return res.error ? { ok: false, error: res.error } : { ok: true }
  }

  async saveLabels(
    input: Record<string, string>,
    role: Role | null | undefined = this.defaultRole,
  ): Promise<SpreadsAdminWriteResult> {
    if (!isWriteRole(role)) return { ok: false, error: 'forbidden' }
    if (input === null || typeof input !== 'object' || Array.isArray(input)) {
      return { ok: false, error: 'invalid-input' }
    }

    const keys = Object.keys(input)
    if (keys.length === 0) return { ok: false, error: 'invalid-input' }

    const validated: Record<string, string> = {}
    for (const key of keys) {
      if (!isKnownSpreadKey(key)) return { ok: false, error: 'unknown-spread' }
      const check = validateSpreadLabel((input as Record<string, unknown>)[key])
      if (!check.ok) return { ok: false, error: check.error }
      validated[key] = check.value
    }

    const existing = await this.db.selectAppConfig(PRICE_LABELS_CONFIG_KEY)
    if (existing.error) return { ok: false, error: existing.error }

    const merged = { ...parseStoredLabels(existing.value), ...validated }
    const res = await this.db.upsertAppConfig(PRICE_LABELS_CONFIG_KEY, merged)
    return res.error ? { ok: false, error: res.error } : { ok: true }
  }
}
