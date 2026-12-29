import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import type { StarLedgerEntry, StarsApi } from '../api/stars'
import { DISPLAY_NAME_MAX, type ProfileApi } from '../api/profile'
import type { AuthService } from '../api/auth'
import { useLang } from '../i18n/lang'
import { strings } from '../i18n/strings'
import { useTheme } from '../theme/ThemeProvider'

export function ProfilePage({
  stars,
  profile,
  auth,
  signedIn = false,
  spendEnabled = false,
}: {
  stars?: StarsApi
  profile?: ProfileApi
  auth?: AuthService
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
  const [signingOut, setSigningOut] = useState(false)
  const [signOutError, setSignOutError] = useState<string | null>(null)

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

  async function handleSignOut() {
    if (!auth || signingOut) return
    setSigningOut(true)
    setSignOutError(null)
    try {
      const result = await auth.signOut()
      if (!result.ok) setSignOutError(result.error ?? t.uxNetworkError)
    } catch {
      setSignOutError(t.uxNetworkError)
    } finally {
      setSigningOut(false)
    }
  }

  if (!signedIn) {
    return (
      <section data-testid="profile" className="page-shell guest-page">
        <div className="guest-card">
          <span className="eyebrow">{t.appTitle}</span>
          <h1>{t.profileTitle}</h1>
          <p data-testid="profile-guest">{t.starsSignIn}</p>
          <Link to="/auth" className="btn btn--primary" data-testid="profile-auth-link">
            {t.authGuestCta}
          </Link>
        </div>
      </section>
    )
  }

  return (
    <section data-testid="profile" className="page-shell profile-page">
      <header className="page-hero page-hero--compact">
        <span className="eyebrow">{t.appTitle}</span>
        <h1>{t.profileTitle}</h1>
      </header>
      {profileError && (
        <p role="alert" data-testid="profile-error" className="form-alert">
          {profileError}
        </p>
      )}
      <div data-testid="profile-fields" className="profile-grid">
        <div className="panel profile-card">
          <p data-testid="profile-display-name" className="profile-name">
            {t.profileDisplayName}:{' '}
            {displayName === null ? t.favLoading : displayName || t.profileNamePlaceholder}
          </p>
          {profile && (
            <form
              className="profile-name-form"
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
              <label className="field" htmlFor="profile-name">
                <span>{t.profileDisplayName}</span>
                <input
                  id="profile-name"
                  data-testid="profile-name-input"
                  value={nameDraft}
                  onChange={(event) => setNameDraft(event.target.value)}
                />
              </label>
              <button
                type="submit"
                className="btn btn--primary"
                data-testid="profile-name-save"
                disabled={savingName}
              >
                {t.profileSaveName}
              </button>
              {nameSaved && <span data-testid="profile-name-saved"> {t.profileSaved}</span>}
            </form>
          )}
          <dl className="profile-facts">
            <div>
              <dt>{t.profileLanguage}</dt>
              <dd data-testid="profile-language">{lang.toUpperCase()}</dd>
            </div>
            <div>
              <dt>{t.profileTheme}</dt>
              <dd data-testid="profile-theme">
                {theme === 'dark' ? t.themeDark : t.themeLight}
              </dd>
            </div>
            <div>
              <dt>{t.profileEmail}</dt>
              <dd data-testid="profile-email">{t.profileEmailSoon}</dd>
            </div>
          </dl>
          <p className="profile-links">
            <Link to="/history">{t.profileHistoryLink}</Link>{' '}
            <Link to="/favorites">{t.profileFavoritesLink}</Link>
          </p>
          {auth && (
            <div className="profile-account">
              <p className="muted">{t.authSignedInAs}</p>
              <button
                type="button"
                className="btn btn--ghost"
                data-testid="profile-signout"
                disabled={signingOut}
                onClick={handleSignOut}
              >
                {t.authSignOut}
              </button>
              {signOutError && (
                <p role="alert" className="form-alert">
                  {signOutError}
                </p>
              )}
            </div>
          )}
        </div>
        <div className="panel stars-card">
          {error && (
            <p role="alert" className="form-alert">
              {t.starsError} {error}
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
          <p data-testid="stars-balance" className="stars-balance">
            <span>{t.starsLabel}:</span>{' '}
            <span className="emoji" data-testid="star-emoji" aria-hidden="true">
              ⭐
            </span>{' '}
            <strong>{balance === null && !error ? t.favLoading : balance}</strong>
          </p>
          <p className="stars-actions">
            <button
              type="button"
              className="btn btn--primary"
              data-testid="stars-spend"
              disabled={!spendEnabled}
            >
              {t.starsSpend}
            </button>{' '}
            {!spendEnabled && (
              <span data-testid="stars-soon" className="muted">
                {t.starsSoon}
              </span>
            )}
          </p>
          <h2>{t.starsLedger}</h2>
          {ledger === null && !error && <p>{t.favLoading}</p>}
          {ledger !== null && ledger.length === 0 && (
            <>
              <p>{t.starsEmpty}</p>
              <p className="muted">{t.uxLedgerEmptyHint}</p>
              <Link to="/" className="btn btn--ghost">
                {t.uxBackCatalog}
              </Link>
            </>
          )}
          {ledger !== null && ledger.length > 0 && (
            <ul className="ledger-list">
              {ledger.map((entry, index) => (
                <li key={`${entry.createdAt}:${index}`}>
                  <span className={entry.delta > 0 ? 'delta delta--plus' : 'delta'}>
                    {entry.delta > 0 ? `+${entry.delta}` : entry.delta}
                  </span>
                  <span>
                    {' '}
                    → {entry.balanceAfter} · {entry.createdAt.slice(0, 10)}
                    {entry.reason ? ` · ${entry.reason}` : ''}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </section>
  )
}
