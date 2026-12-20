import { useEffect, useState } from 'react'
import { useLang } from '../i18n/lang'
import { strings } from '../i18n/strings'
import type { FavoriteTargetType, FavoritesApi } from '../api/favorites'
import {
  getFavoritesIconMode,
  subscribeDisplayPrefs,
  type FavoritesIconMode,
} from './displayPrefs'
import { FavoritesIcon } from './icons'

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
  const [retry, setRetry] = useState<{ run: () => void } | null>(null)
  const [reloadToken, setReloadToken] = useState(0)
  const [iconMode, setIconMode] = useState<FavoritesIconMode>(() => getFavoritesIconMode())

  useEffect(() => subscribeDisplayPrefs(() => setIconMode(getFavoritesIconMode())), [])

  useEffect(() => {
    if (!favorites || !signedIn) return
    let cancelled = false
    setFavorited(null)
    setError(null)
    setRetry(null)
    const reload = () => setReloadToken((token) => token + 1)
    favorites
      .isFavorite(targetType, targetKey)
      .then((value) => {
        if (!cancelled) setFavorited(value)
      })
      .catch(() => {
        if (cancelled) return
        setError(t.uxNetworkError)
        setRetry({ run: reload })
      })
    return () => {
      cancelled = true
    }
  }, [favorites, signedIn, targetType, targetKey, reloadToken])

  if (!favorites) return null

  if (!signedIn) {
    return (
      <p className="favorite-action">
        <button
          type="button"
          className="btn btn--ghost favorite-button"
          onClick={() => setPrompted(true)}
        >
          <FavoritesIcon mode={iconMode} className="btn-icon" />
          <span>{t.favAdd}</span>
        </button>
        {prompted && <span data-testid="favorite-signin"> {t.favSignIn}</span>}
      </p>
    )
  }

  async function handleToggle() {
    if (!favorites || pending || favorited === null) return
    setPending(true)
    setError(null)
    setRetry(null)
    const retryToggle = () => {
      setError(null)
      setRetry(null)
      void handleToggle()
    }
    try {
      const result = await favorites.toggleFavorite(targetType, targetKey)
      if (result.error) {
        setError(result.error)
        setRetry({ run: retryToggle })
        return
      }
      setFavorited(result.favorited)
    } catch {
      setError(t.uxNetworkError)
      setRetry({ run: retryToggle })
    } finally {
      setPending(false)
    }
  }

  return (
    <p className="favorite-action">
      <button
        type="button"
        className="btn btn--ghost favorite-button"
        disabled={pending || favorited === null}
        onClick={handleToggle}
      >
        <FavoritesIcon mode={iconMode} filled={favorited === true} className="btn-icon" />
        <span>{favorited === null ? t.favLoading : favorited ? t.favRemove : t.favAdd}</span>
      </button>
      {error && <span role="alert"> {error}</span>}
      {error && retry && (
        <button
          type="button"
          onClick={() => {
            const action = retry
            setError(null)
            setRetry(null)
            action.run()
          }}
        >
          {t.uxRetry}
        </button>
      )}
    </p>
  )
}
