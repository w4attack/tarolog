import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import type { AuthService } from '../api/auth'
import { useLang } from '../i18n/lang'
import { strings } from '../i18n/strings'
import { LogoMark } from '../ui/icons'

type AuthMode = 'signIn' | 'signUp'

export function AuthPage({
  auth,
  redirectTo = '/',
}: {
  auth?: AuthService
  redirectTo?: string
}) {
  const { lang } = useLang()
  const t = strings[lang]
  const navigate = useNavigate()
  const [mode, setMode] = useState<AuthMode>('signIn')
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [confirmation, setConfirmation] = useState(false)
  const unavailable = !auth
  const title = mode === 'signIn' ? t.authSignIn : t.authSignUp

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!auth || pending) return
    setPending(true)
    setError(null)
    setConfirmation(false)
    try {
      const result =
        mode === 'signIn'
          ? await auth.signInWithUsername(username, password)
          : await auth.signUpWithUsername(username, password)
      if (!result.ok) {
        setError(result.blocked ? t.authBlocked : (result.error ?? t.uxNetworkError))
        return
      }
      if (result.needsConfirmation) {
        setConfirmation(true)
        setPassword('')
        return
      }
      navigate(redirectTo)
    } catch {
      setError(t.uxNetworkError)
    } finally {
      setPending(false)
    }
  }

  function switchMode() {
    setMode((current) => (current === 'signIn' ? 'signUp' : 'signIn'))
    setError(null)
    setConfirmation(false)
  }

  return (
    <section data-testid="auth-page" className="page-shell auth-page">
      <div className="auth-card">
        <div className="auth-brand">
          <span className="auth-brand__mark" aria-hidden="true">
            <LogoMark size={38} />
          </span>
          <p className="eyebrow">{t.appTitle}</p>
          <h1>{title}</h1>
          <p className="page-subtitle">{t.authSubtitle}</p>
        </div>

        {unavailable && (
          <p role="alert" data-testid="auth-unavailable" className="form-alert">
            {t.authUnavailable}
          </p>
        )}

        <form className="auth-form" onSubmit={handleSubmit} noValidate>
          <label className="field" htmlFor="auth-username">
            <span>{t.authUsername}</span>
            <input
              id="auth-username"
              data-testid="auth-username"
              type="text"
              inputMode="text"
              autoComplete="username"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              value={username}
              disabled={unavailable || pending}
              placeholder="tarot_reader"
              onChange={(event) => setUsername(event.target.value)}
            />
            <span className="field__hint">{t.authUsernameHint}</span>
          </label>

          <label className="field" htmlFor="auth-password">
            <span>{t.authPassword}</span>
            <input
              id="auth-password"
              data-testid="auth-password"
              type="password"
              autoComplete={mode === 'signIn' ? 'current-password' : 'new-password'}
              value={password}
              disabled={unavailable || pending}
              onChange={(event) => setPassword(event.target.value)}
            />
            <span className="field__hint">{t.authPasswordHint}</span>
          </label>

          {error && (
            <p role="alert" data-testid="auth-error" className="form-alert">
              {error}
            </p>
          )}
          {confirmation && (
            <p role="status" data-testid="auth-confirmation" className="form-success">
              {t.authConfirmation}
            </p>
          )}

          <button
            type="submit"
            data-testid="auth-submit"
            className="btn btn--primary btn--block"
            disabled={unavailable || pending}
          >
            {pending
              ? mode === 'signIn'
                ? t.authSigningIn
                : t.authSigningUp
              : mode === 'signIn'
                ? t.authSignIn
                : t.authSignUp}
          </button>
        </form>

        <button
          type="button"
          data-testid="auth-mode-toggle"
          className="btn btn--link auth-mode-toggle"
          onClick={switchMode}
        >
          {mode === 'signIn' ? t.authSwitchToSignUp : t.authSwitchToSignIn}
        </button>

        <p className="auth-back">
          <Link to="/">{t.backHome}</Link>
        </p>
      </div>
    </section>
  )
}
