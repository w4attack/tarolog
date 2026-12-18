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

export class FavoritesService implements FavoritesApi {
  constructor(
    private db: FavoritesDb,
    private now: () => string = () => new Date().toISOString(),
  ) {}

  async listFavorites(): Promise<{ rows: FavoriteEntry[]; error?: string }> {
    return this.db.selectFavorites()
  }

  async isFavorite(targetType: FavoriteTargetType, targetKey: string): Promise<boolean> {
    const { rows } = await this.db.selectFavorites()
    return rows.some((row) => row.targetType === targetType && row.targetKey === targetKey)
  }

  async addFavorite(targetType: FavoriteTargetType, targetKey: string): Promise<ToggleResult> {
    const result = await this.db.insertFavorite({ targetType, targetKey, createdAt: this.now() })
    if (result.error) return { favorited: false, error: result.error }
    return { favorited: true }
  }

  async removeFavorite(targetType: FavoriteTargetType, targetKey: string): Promise<ToggleResult> {
    const result = await this.db.deleteFavorite({ targetType, targetKey })
    if (result.error) return { favorited: true, error: result.error }
    return { favorited: false }
  }

  async toggleFavorite(targetType: FavoriteTargetType, targetKey: string): Promise<ToggleResult> {
    const { rows, error } = await this.db.selectFavorites()
    if (error) return { favorited: false, error }
    const exists = rows.some((row) => row.targetType === targetType && row.targetKey === targetKey)
    return exists
      ? this.removeFavorite(targetType, targetKey)
      : this.addFavorite(targetType, targetKey)
  }
}
