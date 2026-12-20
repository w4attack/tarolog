import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { getSpread } from '../content/spreads'
import type { FavoriteEntry, FavoritesApi } from '../api/favorites'
import { useLang } from '../i18n/lang'
import { strings } from '../i18n/strings'
import { BackHomeLink } from '../ui/BackHome'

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
  const [retry, setRetry] = useState<{ run: () => void } | null>(null)
  const [reloadToken, setReloadToken] = useState(0)
  const [pending, setPending] = useState<Set<string>>(new Set())
  const pendingRef = useRef<Set<string>>(new Set())

  useEffect(() => {
    if (!signedIn || !favorites) return
    let cancelled = false
    setError(null)
    setRetry(null)
    const reload = () => setReloadToken((token) => token + 1)
    favorites
      .listFavorites()
      .then((result) => {
        if (cancelled) return
        if (result.error) {
          setError(result.error)
          setRetry({ run: reload })
        } else {
          setRows(result.rows)
        }
      })
      .catch(() => {
        if (cancelled) return
        setError(t.uxNetworkError)
        setRetry({ run: reload })
      })
    return () => {
      cancelled = true
    }
  }, [favorites, signedIn, reloadToken])

  if (!signedIn) {
    return (
      <>
        <BackHomeLink />
        <section data-testid="favorites">
          <h1>{t.favTitle}</h1>
          <p>{t.favSignIn}</p>
        </section>
      </>
    )
  }

  async function handleRemove(entry: FavoriteEntry) {
    if (!favorites) return
    const entryKey = `${entry.targetType}:${entry.targetKey}`
    if (pendingRef.current.has(entryKey)) return
    pendingRef.current.add(entryKey)
    setPending((current) => new Set(current).add(entryKey))
    setError(null)
    setRetry(null)
    const retryRemove = () => {
      setError(null)
      setRetry(null)
      void handleRemove(entry)
    }
    try {
      const result = await favorites.removeFavorite(entry.targetType, entry.targetKey)
      if (result.error) {
        setError(result.error)
        setRetry({ run: retryRemove })
        return
      }
      setRows(
        (current) =>
          current?.filter(
            (row) => !(row.targetType === entry.targetType && row.targetKey === entry.targetKey),
          ) ?? null,
      )
    } catch {
      setError(t.uxNetworkError)
      setRetry({ run: retryRemove })
    } finally {
      pendingRef.current.delete(entryKey)
      setPending((current) => {
        const next = new Set(current)
        next.delete(entryKey)
        return next
      })
    }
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
    <>
      <BackHomeLink />
      <section data-testid="favorites">
        <h1>{t.favTitle}</h1>
        {error && <p role="alert">{error}</p>}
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
      {rows === null && !error && <p>{t.favLoading}</p>}
      {rows !== null && rows.length === 0 && (
        <>
          <p>{t.favEmpty}</p>
          <Link to="/">{t.uxBackCatalog}</Link>
        </>
      )}
      {rows !== null && rows.length > 0 && (
        <ul>
          {rows.map((entry) => (
            <li key={`${entry.targetType}:${entry.targetKey}`}>
              <Link to={href(entry)}>{label(entry)}</Link>
              <button
                type="button"
                disabled={pending.has(`${entry.targetType}:${entry.targetKey}`)}
                onClick={() => handleRemove(entry)}
              >
                {t.favRemoveBtn}
              </button>
            </li>
          ))}
        </ul>
      )}
      </section>
    </>
  )
}
