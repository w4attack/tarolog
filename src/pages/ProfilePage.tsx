import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import type { StarLedgerEntry, StarsApi } from '../api/stars'
import { useLang } from '../i18n/lang'
import { strings } from '../i18n/strings'

export function ProfilePage({
  stars,
  signedIn = false,
  spendEnabled = false,
}: {
  stars?: StarsApi
  signedIn?: boolean
  spendEnabled?: boolean
}) {
  const { lang } = useLang()
  const t = strings[lang]
  const [balance, setBalance] = useState<number | null>(stars ? null : 0)
  const [ledger, setLedger] = useState<StarLedgerEntry[] | null>(stars ? null : [])
  const [error, setError] = useState<string | null>(null)
  const [retry, setRetry] = useState<{ run: () => void } | null>(null)
  const [reloadToken, setReloadToken] = useState(0)

  useEffect(() => {
    if (!signedIn || !stars) return
    let cancelled = false
    setError(null)
    setRetry(null)
    const reload = () => setReloadToken((token) => token + 1)
    stars
      .getBalance()
      .then((result) => {
        if (cancelled) return
        if (result.error) {
          setError(result.error)
          setRetry({ run: reload })
        } else {
          setBalance(result.balance)
        }
      })
      .catch(() => {
        if (cancelled) return
        setError(t.uxNetworkError)
        setRetry({ run: reload })
      })
    stars
      .getLedger()
      .then((result) => {
        if (cancelled) return
        if (result.error) {
          setError(result.error)
          setRetry({ run: reload })
        } else {
          setLedger(result.rows)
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
  }, [stars, signedIn, reloadToken])

  if (!signedIn) {
    return (
      <section data-testid="profile">
        <h1>{t.profileTitle}</h1>
        <p data-testid="profile-guest">{t.starsSignIn}</p>
      </section>
    )
  }

  return (
    <section data-testid="profile">
      <h1>{t.profileTitle}</h1>
      {error && (
        <p role="alert">
          {t.starsError} {error}
        </p>
      )}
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
      <p data-testid="stars-balance">
        {t.starsLabel}: {balance === null && !error ? t.favLoading : balance}
      </p>
      <p>
        <button type="button" data-testid="stars-spend" disabled={!spendEnabled}>
          {t.starsSpend}
        </button>{' '}
        {!spendEnabled && <span data-testid="stars-soon">{t.starsSoon}</span>}
      </p>
      <h2>{t.starsLedger}</h2>
      {ledger === null && !error && <p>{t.favLoading}</p>}
      {ledger !== null && ledger.length === 0 && (
        <>
          <p>{t.starsEmpty}</p>
          <p>{t.uxLedgerEmptyHint}</p>
          <Link to="/">{t.uxBackCatalog}</Link>
        </>
      )}
      {ledger !== null && ledger.length > 0 && (
        <ul>
          {ledger.map((entry, index) => (
            <li key={`${entry.createdAt}:${index}`}>
              {entry.delta > 0 ? `+${entry.delta}` : entry.delta} → {entry.balanceAfter} ·{' '}
              {entry.createdAt.slice(0, 10)}
              {entry.reason ? ` · ${entry.reason}` : ''}
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
