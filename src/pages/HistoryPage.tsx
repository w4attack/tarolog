import { useEffect, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { getSpread } from '../content/spreads'
import { buildReading } from '../engine/reading'
import type { HistoryApi, HistoryRow } from '../api/history'
import type { FavoritesApi } from '../api/favorites'
import type { ContentOverrides } from '../api/admin/contentAdmin'
import { useLang, type Lang } from '../i18n/lang'
import { strings } from '../i18n/strings'
import { NotFound } from '../ui/NotFound'
import { ReadingView } from '../ui/ReadingView'
import { FavoriteButton } from '../ui/FavoriteButton'
import { BackHomeLink } from '../ui/BackHome'

function formatDate(iso: string, lang: Lang): string {
  return new Date(iso).toLocaleDateString(lang === 'ru' ? 'ru-RU' : 'en-GB', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  })
}

function GuestHint() {
  const { lang } = useLang()
  const t = strings[lang]
  return (
    <>
      <BackHomeLink />
      <section data-testid="history" className="page-shell guest-page">
        <div className="guest-card">
          <span className="eyebrow">{t.appTitle}</span>
          <h1>{t.historyTitle}</h1>
          <p>{t.historySignIn}</p>
          <Link to="/auth" className="btn btn--primary">
            {t.authGuestCta}
          </Link>
        </div>
      </section>
    </>
  )
}

export function HistoryListPage({ history, signedIn = false }: { history?: HistoryApi; signedIn?: boolean }) {
  const { lang } = useLang()
  const t = strings[lang]
  const [rows, setRows] = useState<HistoryRow[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [retry, setRetry] = useState<{ run: () => void } | null>(null)
  const [reloadToken, setReloadToken] = useState(0)
  const [clearing, setClearing] = useState(false)
  const clearingRef = useRef(false)

  useEffect(() => {
    if (!signedIn || !history) return
    let cancelled = false
    setError(null)
    setRetry(null)
    const reload = () => setReloadToken((token) => token + 1)
    history
      .listReadings()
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
  }, [history, signedIn, reloadToken])

  if (!signedIn) return <GuestHint />

  async function handleClear() {
    if (!history || clearingRef.current) return
    clearingRef.current = true
    setClearing(true)
    setError(null)
    setRetry(null)
    const retryClear = () => {
      setError(null)
      setRetry(null)
      void handleClear()
    }
    try {
      const result = await history.clearHistory()
      if (result.ok) setRows([])
      else {
        setError(result.error ?? 'error')
        setRetry({ run: retryClear })
      }
    } catch {
      setError(t.uxNetworkError)
      setRetry({ run: retryClear })
    } finally {
      clearingRef.current = false
      setClearing(false)
    }
  }

  return (
    <>
      <BackHomeLink />
      <section data-testid="history" className="page-shell list-page">
        <header className="page-hero page-hero--compact">
          <span className="eyebrow">{t.appTitle}</span>
          <h1>{t.historyTitle}</h1>
        </header>
        {error && (
          <p role="alert" className="form-alert">
            {error}
          </p>
        )}
        {error && retry && (
          <button
            type="button"
            className="btn btn--ghost"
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
        {rows === null && !error && <p className="muted">{t.historyLoading}</p>}
        {rows !== null && rows.length === 0 && (
          <div className="panel empty-state">
            <p>{t.historyEmpty}</p>
            <Link to="/" className="btn btn--primary">
              {t.uxBackCatalog}
            </Link>
          </div>
        )}
        {rows !== null && rows.length > 0 && (
          <>
            <ul className="card-list">
              {rows.map((row) => {
                const spread = getSpread(row.spreadKey)
                const name = spread ? (lang === 'ru' ? spread.nameRu : spread.nameEn) : row.spreadKey
                return (
                  <li key={row.id}>
                    <Link to={`/history/${row.id}`} className="card-list__title">
                      {name}
                    </Link>
                    <span className="muted"> {formatDate(row.createdAt, lang)}</span>
                  </li>
                )
              })}
            </ul>
            <div>
              <button
                type="button"
                className="btn btn--ghost"
                disabled={clearing}
                onClick={handleClear}
              >
                {t.historyClear}
              </button>
            </div>
          </>
        )}
      </section>
    </>
  )
}

export function HistoryReadingPage({
  history,
  signedIn = false,
  favorites,
  overrides,
}: {
  history?: HistoryApi
  signedIn?: boolean
  favorites?: FavoritesApi
  overrides?: ContentOverrides | null
}) {
  const { id } = useParams()
  const { lang } = useLang()
  const t = strings[lang]
  const [row, setRow] = useState<HistoryRow | null | undefined>(undefined)
  const [error, setError] = useState<string | null>(null)
  const [retry, setRetry] = useState<{ run: () => void } | null>(null)
  const [reloadToken, setReloadToken] = useState(0)

  useEffect(() => {
    if (!signedIn || !history) return
    let cancelled = false
    setError(null)
    setRetry(null)
    const reload = () => setReloadToken((token) => token + 1)
    history
      .listReadings()
      .then((result) => {
        if (cancelled) return
        if (result.error) {
          setError(result.error)
          setRetry({ run: reload })
          return
        }
        setRow(result.rows.find((candidate) => candidate.id === id) ?? null)
      })
      .catch(() => {
        if (cancelled) return
        setError(t.uxNetworkError)
        setRetry({ run: reload })
      })
    return () => {
      cancelled = true
    }
  }, [history, signedIn, id, reloadToken])

  if (!signedIn) return <GuestHint />
  if (error) {
    return (
      <section data-testid="history-reading-error">
        <BackHomeLink />
        <p role="alert">{error}</p>
        {retry && (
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
        <p>
          <Link to="/history">{t.historyTitle}</Link>
        </p>
      </section>
    )
  }
  if (row === undefined) return <p>{t.historyLoading}</p>
  if (row === null) return <NotFound />

  const spread = getSpread(row.spreadKey)
  let reading: ReturnType<typeof buildReading> | null = null
  if (spread) {
    try {
      reading = buildReading({ spreadKey: row.spreadKey, cards: row.cards }, lang, { overrides })
    } catch {
      reading = null
    }
  }
  if (!reading) {
    return (
      <section data-testid="history-reading-unavailable">
        <BackHomeLink />
        <h1>{t.uxReadingUnavailable}</h1>
        <Link to="/history">{t.historyTitle}</Link>
      </section>
    )
  }
  return (
    <article data-testid="history-reading" className="page-shell history-reading">
      <BackHomeLink />
      <Link to="/history" className="btn btn--ghost btn--sm">
        {t.historyTitle}
      </Link>
      <h1>{reading.spreadName}</h1>
      <ReadingView reading={reading} />
      <FavoriteButton
        favorites={favorites}
        signedIn={signedIn}
        targetType="reading"
        targetKey={row.id}
      />
    </article>
  )
}
