export type FavoriteTargetType = 'spread' | 'reading'

export interface FavoriteEntry {
  targetType: FavoriteTargetType
  targetKey: string
  createdAt: string
}

export interface FavoriteTarget {
  targetType: FavoriteTargetType
  targetKey: string
}

/** Storage port: FavoritesService talks to this, not to Supabase directly. */
export interface FavoritesDb {
  selectFavorites(): Promise<{ rows: FavoriteEntry[]; error?: string }>
  insertFavorite(target: FavoriteTarget & { createdAt: string }): Promise<{ conflict?: boolean; error?: string }>
  deleteFavorite(target: FavoriteTarget): Promise<{ error?: string }>
}

export interface ToggleResult {
  favorited: boolean
  error?: string
}

/** What the UI needs from favorites — easy to mock in component tests. */
export interface FavoritesApi {
  listFavorites(): Promise<{ rows: FavoriteEntry[]; error?: string }>
  isFavorite(targetType: FavoriteTargetType, targetKey: string): Promise<boolean>
  addFavorite(targetType: FavoriteTargetType, targetKey: string): Promise<ToggleResult>
  removeFavorite(targetType: FavoriteTargetType, targetKey: string): Promise<ToggleResult>
  toggleFavorite(targetType: FavoriteTargetType, targetKey: string): Promise<ToggleResult>
}

export const FAVORITE_TARGET_TYPES: readonly FavoriteTargetType[] = ['spread', 'reading']
export const FAVORITE_TARGET_KEY_MAX = 200

const CONTROL_CHARS = /[\u0000-\u001f\u007f]/

type ValidTarget = { ok: true; targetType: FavoriteTargetType; targetKey: string }
type InvalidTarget = { ok: false; error: 'invalid-target-type' | 'invalid-target-key' }

function validateTarget(targetType: unknown, targetKey: unknown): ValidTarget | InvalidTarget {
  if (
    typeof targetType !== 'string' ||
    !FAVORITE_TARGET_TYPES.includes(targetType as FavoriteTargetType)
  ) {
    return { ok: false, error: 'invalid-target-type' }
  }
  if (typeof targetKey !== 'string' || CONTROL_CHARS.test(targetKey)) {
    return { ok: false, error: 'invalid-target-key' }
  }
  const trimmed = targetKey.trim()
  if (!trimmed || trimmed.length > FAVORITE_TARGET_KEY_MAX) {
    return { ok: false, error: 'invalid-target-key' }
  }
  return { ok: true, targetType: targetType as FavoriteTargetType, targetKey: trimmed }
}

export class FavoritesService implements FavoritesApi {
  constructor(
    private db: FavoritesDb,
    private now: () => string = () => new Date().toISOString(),
  ) {}

  async listFavorites(): Promise<{ rows: FavoriteEntry[]; error?: string }> {
    return this.db.selectFavorites()
  }

  async isFavorite(targetType: FavoriteTargetType, targetKey: string): Promise<boolean> {
    const target = validateTarget(targetType, targetKey)
    if (!target.ok) return false
    const { rows } = await this.db.selectFavorites()
    return rows.some(
      (row) => row.targetType === target.targetType && row.targetKey === target.targetKey,
    )
  }

  async addFavorite(targetType: FavoriteTargetType, targetKey: string): Promise<ToggleResult> {
    const target = validateTarget(targetType, targetKey)
    if (!target.ok) return { favorited: false, error: target.error }
    const result = await this.db.insertFavorite({
      targetType: target.targetType,
      targetKey: target.targetKey,
      createdAt: this.now(),
    })
    if (result.error) return { favorited: false, error: result.error }
    return { favorited: true }
  }

  async removeFavorite(targetType: FavoriteTargetType, targetKey: string): Promise<ToggleResult> {
    const target = validateTarget(targetType, targetKey)
    if (!target.ok) return { favorited: false, error: target.error }
    const result = await this.db.deleteFavorite({
      targetType: target.targetType,
      targetKey: target.targetKey,
    })
    if (result.error) return { favorited: true, error: result.error }
    return { favorited: false }
  }

  async toggleFavorite(targetType: FavoriteTargetType, targetKey: string): Promise<ToggleResult> {
    const target = validateTarget(targetType, targetKey)
    if (!target.ok) return { favorited: false, error: target.error }
    const { rows, error } = await this.db.selectFavorites()
    if (error) return { favorited: false, error }
    const exists = rows.some(
      (row) => row.targetType === target.targetType && row.targetKey === target.targetKey,
    )
    return exists
      ? this.removeFavorite(target.targetType, target.targetKey)
      : this.addFavorite(target.targetType, target.targetKey)
  }
}
