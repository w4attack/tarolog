import { useEffect, useState } from 'react'
import { useLang } from '../i18n/lang'
import { strings } from '../i18n/strings'
import type { FavoriteTargetType, FavoritesApi } from '../api/favorites'

interface FavoriteButtonProps {
  favorites?: FavoritesApi
  signedIn?: boolean
  targetType: FavoriteTargetType
  targetKey: string
}

export function FavoriteButton({ favorites, signedIn = false, targetType, targetKey }: FavoriteButtonProps) {
  const { lang } = useLang()
  const t = strings[lang]
  const [favorited, setFavorited] = useState<boolean | null>(null)
  const [pending, setPending] = useState(false)
  const [prompted, setPrompted] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!favorites || !signedIn) return
    let cancelled = false
    setFavorited(null)
    setError(null)
    favorites.isFavorite(targetType, targetKey).then((value) => {
      if (!cancelled) setFavorited(value)
    })
    return () => {
      cancelled = true
    }
  }, [favorites, signedIn, targetType, targetKey])

  if (!favorites) return null

  if (!signedIn) {
    return (
      <p>
        <button type="button" onClick={() => setPrompted(true)}>
          {t.favAdd}
        </button>
        {prompted && <span data-testid="favorite-signin"> {t.favSignIn}</span>}
      </p>
    )
  }

  async function handleToggle() {
    if (!favorites || pending || favorited === null) return
    setPending(true)
    setError(null)
    const result = await favorites.toggleFavorite(targetType, targetKey)
    setPending(false)
    if (result.error) {
      setError(result.error)
      return
    }
    setFavorited(result.favorited)
  }

  return (
    <p>
      <button type="button" disabled={pending || favorited === null} onClick={handleToggle}>
        {favorited === null ? t.favLoading : favorited ? t.favRemove : t.favAdd}
      </button>
      {error && <span role="alert"> {error}</span>}
    </p>
  )
}
