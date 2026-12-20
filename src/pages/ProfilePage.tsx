import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import type { StarLedgerEntry, StarsApi } from '../api/stars'
import { DISPLAY_NAME_MAX, type ProfileApi } from '../api/profile'
import { useLang } from '../i18n/lang'
import { strings } from '../i18n/strings'
import { useTheme } from '../theme/ThemeProvider'

export function ProfilePage({
  stars,
  profile,
  signedIn = false,
  spendEnabled = false,
}: {
  stars?: StarsApi
  profile?: ProfileApi
  signedIn?: boolean
  spendEnabled?: boolean
}) {
  const { lang } = useLang()
  const { theme } = useTheme()
  const t = strings[lang]
  const [balance, setBalance] = useState<number | null>(stars ? null : 0)
  const [ledger, setLedger] = useState<StarLedgerEntry[] | null>(stars ? null : [])
  const [error, setError] = useState<string | null>(null)
  const [retry, setRetry] = useState<{ run: () => void } | null>(null)
  const [reloadToken, setReloadToken] = useState(0)
  const [displayName, setDisplayName] = useState<string | null>(profile ? null : '')
  const [nameDraft, setNameDraft] = useState('')
  const [profileError, setProfileError] = useState<string | null>(null)
  const [nameSaved, setNameSaved] = useState(false)
  const [savingName, setSavingName] = useState(false)

  useEffect(() => {
    if (!signedIn || !profile) return
    let cancelled = false
    setProfileError(null)
    profile
      .getProfile()
      .then((result) => {
        if (cancelled) return
        if (result.error) {
          setProfileError(result.error)
        } else if (result.profile) {
          setDisplayName(result.profile.displayName)
          setNameDraft(result.profile.displayName)
        }
      })
      .catch(() => {
        if (!cancelled) setProfileError(t.uxNetworkError)
      })
    return () => {
      cancelled = true
    }
  }, [profile, signedIn, reloadToken, t.uxNetworkError])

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
      {profileError && (
        <p role="alert" data-testid="profile-error">
          {profileError}
        </p>
      )}
      <div data-testid="profile-fields">
        <p data-testid="profile-display-name">
          {t.profileDisplayName}:{' '}
          {displayName === null ? t.favLoading : displayName || t.profileNamePlaceholder}
        </p>
        {profile && (
          <form
            onSubmit={(event) => {
              event.preventDefault()
              const trimmed = nameDraft.trim()
              setNameSaved(false)
              if (trimmed.length > DISPLAY_NAME_MAX) {
                setProfileError(t.profileNameTooLong)
                return
              }
              setSavingName(true)
              profile
                .setDisplayName(trimmed)
                .then((result) => {
                  if (result.error) {
                    setProfileError(result.error)
                  } else {
                    setProfileError(null)
                    setDisplayName(trimmed)
                    setNameDraft(trimmed)
                    setNameSaved(true)
                  }
                })
                .catch(() => setProfileError(t.uxNetworkError))
                .finally(() => setSavingName(false))
            }}
          >
            <label>
              {t.profileDisplayName}{' '}
              <input
                data-testid="profile-name-input"
                value={nameDraft}
                onChange={(event) => setNameDraft(event.target.value)}
              />
            </label>{' '}
            <button type="submit" data-testid="profile-name-save" disabled={savingName}>
              {t.profileSaveName}
            </button>
            {nameSaved && <span data-testid="profile-name-saved"> {t.profileSaved}</span>}
          </form>
        )}
        <p data-testid="profile-language">
          {t.profileLanguage}: {lang.toUpperCase()}
        </p>
        <p data-testid="profile-theme">
          {t.profileTheme}: {theme === 'dark' ? t.themeDark : t.themeLight}
        </p>
        <p>
          <Link to="/history">{t.profileHistoryLink}</Link>{' '}
          <Link to="/favorites">{t.profileFavoritesLink}</Link>
        </p>
      </div>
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
