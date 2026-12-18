import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { getSpread } from '../content/spreads'
import type { FavoriteEntry, FavoritesApi } from '../api/favorites'
import { useLang } from '../i18n/lang'
import { strings } from '../i18n/strings'

export function FavoritesPage({
  favorites,
  signedIn = false,
}: {
  favorites?: FavoritesApi
  signedIn?: boolean
}) {
  const { lang } = useLang()
  const t = strings[lang]
  const [rows, setRows] = useState<FavoriteEntry[] | null>(favorites ? null : [])
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!signedIn || !favorites) return
    let cancelled = false
    favorites.listFavorites().then((result) => {
      if (cancelled) return
      if (result.error) setError(result.error)
      else setRows(result.rows)
    })
    return () => {
      cancelled = true
    }
  }, [favorites, signedIn])

  if (!signedIn) {
    return (
      <section data-testid="favorites">
        <h1>{t.favTitle}</h1>
        <p>{t.favSignIn}</p>
      </section>
    )
  }

  async function handleRemove(entry: FavoriteEntry) {
    if (!favorites) return
    const result = await favorites.removeFavorite(entry.targetType, entry.targetKey)
    if (result.error) {
      setError(result.error)
      return
    }
    setRows(
      (current) =>
        current?.filter(
          (row) => !(row.targetType === entry.targetType && row.targetKey === entry.targetKey),
        ) ?? null,
    )
  }

  function label(entry: FavoriteEntry): string {
    if (entry.targetType === 'spread') {
      const spread = getSpread(entry.targetKey)
      if (spread) return lang === 'ru' ? spread.nameRu : spread.nameEn
      return entry.targetKey
    }
    return t.favReading
  }

  function href(entry: FavoriteEntry): string {
    return entry.targetType === 'spread' ? `/spread/${entry.targetKey}` : `/history/${entry.targetKey}`
  }

  return (
    <section data-testid="favorites">
      <h1>{t.favTitle}</h1>
      {error && <p role="alert">{error}</p>}
      {rows === null && !error && <p>{t.favLoading}</p>}
      {rows !== null && rows.length === 0 && <p>{t.favEmpty}</p>}
      {rows !== null && rows.length > 0 && (
        <ul>
          {rows.map((entry) => (
            <li key={`${entry.targetType}:${entry.targetKey}`}>
              <Link to={href(entry)}>{label(entry)}</Link>
              <button type="button" onClick={() => handleRemove(entry)}>
                {t.favRemoveBtn}
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
