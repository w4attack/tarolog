import { useEffect, useRef, useState, type CSSProperties, type FormEvent } from 'react'
import { useLang } from '../../i18n/lang'
import { strings, type Strings } from '../../i18n/strings'
import {
  getLangSwitcherMode,
  setLangSwitcherMode,
  type LangSwitcherMode,
} from '../../i18n/switcherMode'
import {
  getFavoritesIconMode,
  getHomeLabelMode,
  getReadingRevealMode,
  getThemeControlMode,
  setFavoritesIconMode,
  setHomeLabelMode,
  setReadingRevealMode,
  setThemeControlMode,
  type FavoritesIconMode,
  type HomeLabelMode,
  type ReadingRevealMode,
  type ThemeControlMode,
} from '../../ui/displayPrefs'
import type { Role } from '../../api/roles'
import {
  DEFAULT_FEATURES,
  KNOWN_FEATURES,
  type FeatureKey,
  type FeatureToggles,
  type TogglesAdminApi,
} from '../../api/admin/togglesAdmin'

type LoadStatus = 'loading' | 'unavailable' | 'error' | 'empty' | 'ready'
type SaveMessage = { kind: 'saved' } | { kind: 'error'; code: string }

const FEATURE_TEXT: Record<FeatureKey, { name: keyof Strings; hint: keyof Strings }> = {
  stars_spending: { name: 'adminTogglesStarsSpending', hint: 'adminTogglesStarsSpendingHint' },
  subscription_charging: {
    name: 'adminTogglesSubscriptionCharging',
    hint: 'adminTogglesSubscriptionChargingHint',
  },
  consultant: { name: 'adminTogglesConsultant', hint: 'adminTogglesConsultantHint' },
  language_switcher: {
    name: 'adminTogglesLanguageSwitcher',
    hint: 'adminTogglesLanguageSwitcherHint',
  },
}

const MANAGE_ROLES: readonly Role[] = ['owner', 'admin']

const boxStyle: CSSProperties = {
  display: 'flex',
  flexDirection: 'column',
  gap: '0.25rem',
}

const inputStyle: CSSProperties = {
  background: 'var(--surface)',
  color: 'var(--fg)',
  border: '1px solid var(--border)',
  borderRadius: '4px',
  padding: '0.35rem 0.5rem',
  font: 'inherit',
}

function saveErrorMessage(code: string, t: Strings): string {
  if (code === 'forbidden') return t.adminTogglesForbidden
  if (code === 'invalid-input' || code === 'unknown-feature' || code === 'invalid-value') {
    return t.adminTogglesInvalid
  }
  return t.adminTogglesSaveError
}

export interface TogglesPageProps {
  api?: TogglesAdminApi
  currentRole?: Role | null
}

export default function TogglesPage({ api, currentRole }: TogglesPageProps = {}) {
  const { lang } = useLang()
  const t = strings[lang]

  const [status, setStatus] = useState<LoadStatus>(api ? 'loading' : 'unavailable')
  const [toggles, setToggles] = useState<FeatureToggles | null>(null)
  const [savedToggles, setSavedToggles] = useState<FeatureToggles | null>(null)
  const [message, setMessage] = useState<SaveMessage | null>(null)
  const [pending, setPending] = useState(false)
  const pendingRef = useRef(false)
  const [switcherMode, setSwitcherModeState] = useState<LangSwitcherMode>(() =>
    getLangSwitcherMode(),
  )
  const [homeLabelMode, setHomeLabelModeState] = useState<HomeLabelMode>(() =>
    getHomeLabelMode(),
  )
  const [readingRevealMode, setReadingRevealModeState] = useState<ReadingRevealMode>(() =>
    getReadingRevealMode(),
  )
  const [themeControlMode, setThemeControlModeState] = useState<ThemeControlMode>(() =>
    getThemeControlMode(),
  )
  const [favoritesIconMode, setFavoritesIconModeState] = useState<FavoritesIconMode>(() =>
    getFavoritesIconMode(),
  )

  const canManageSwitcher = currentRole != null && MANAGE_ROLES.includes(currentRole)

  useEffect(() => {
    if (!api) {
      setStatus('unavailable')
      return
    }
    let active = true
    setStatus('loading')
    setToggles(null)
    setSavedToggles(null)
    setMessage(null)
    api
      .getToggles()
      .then((result) => {
        if (!active) return
        const raw = result.toggles
        if (result.error || raw === null || raw === undefined || typeof raw !== 'object') {
          setStatus('error')
          return
        }
        const record = raw as Record<string, unknown>
        const hasKnown = KNOWN_FEATURES.some((key) => typeof record[key] === 'boolean')
        if (!hasKnown) {
          setStatus('empty')
          return
        }
        const normalized: FeatureToggles = { ...DEFAULT_FEATURES }
        for (const key of KNOWN_FEATURES) {
          const value = record[key]
          if (typeof value === 'boolean') normalized[key] = value
        }
        setToggles(normalized)
        setSavedToggles(normalized)
        setStatus('ready')
      })
      .catch(() => {
        if (active) setStatus('error')
      })
    return () => {
      active = false
    }
  }, [api])

  function setFeature(key: FeatureKey, value: boolean) {
    setToggles((current) => (current ? { ...current, [key]: value } : current))
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!api || !toggles || !savedToggles || pendingRef.current) return
    pendingRef.current = true
    setPending(true)
    setMessage(null)
    const changed: Partial<FeatureToggles> = {}
    for (const key of KNOWN_FEATURES) {
      if (toggles[key] !== savedToggles[key]) changed[key] = toggles[key]
    }
    try {
      const result = await api.saveToggles(changed, currentRole)
      if (result.ok) {
        setSavedToggles({ ...toggles })
        setMessage({ kind: 'saved' })
      } else {
        setMessage({ kind: 'error', code: result.error })
      }
    } catch {
      setMessage({ kind: 'error', code: 'save-failed' })
    } finally {
      pendingRef.current = false
      setPending(false)
    }
  }

  function handleSwitcherChange(next: LangSwitcherMode) {
    if (!canManageSwitcher) return
    setLangSwitcherMode(next)
    setSwitcherModeState(next)
  }

  function handleHomeLabelChange(next: HomeLabelMode) {
    if (!canManageSwitcher) return
    setHomeLabelMode(next)
    setHomeLabelModeState(next)
  }

  function handleRevealModeChange(next: ReadingRevealMode) {
    if (!canManageSwitcher) return
    setReadingRevealMode(next)
    setReadingRevealModeState(next)
  }

  function handleThemeControlChange(next: ThemeControlMode) {
    if (!canManageSwitcher) return
    setThemeControlMode(next)
    setThemeControlModeState(next)
  }

  function handleFavoritesIconChange(next: FavoritesIconMode) {
    if (!canManageSwitcher) return
    setFavoritesIconMode(next)
    setFavoritesIconModeState(next)
  }

  const switcherModeLabel =
    switcherMode === 'toggle' ? t.adminTogglesSwitcherToggle : t.adminTogglesSwitcherMenu

  return (
    <section
      data-testid="toggles-page"
      style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}
    >
      <h2 style={{ margin: 0 }}>{t.adminTogglesTitle}</h2>

      {status === 'unavailable' && (
        <p role="alert" data-testid="toggles-unavailable" style={{ margin: 0 }}>
          {t.adminTogglesUnavailable}
        </p>
      )}
      {status === 'loading' && (
        <p data-testid="toggles-loading" style={{ margin: 0 }}>
          {t.adminTogglesLoading}
        </p>
      )}
      {status === 'error' && (
        <p role="alert" data-testid="toggles-error" style={{ margin: 0 }}>
          {t.adminTogglesError}
        </p>
      )}
      {status === 'empty' && (
        <p data-testid="toggles-empty" style={{ margin: 0 }}>
          {t.adminTogglesEmpty}
        </p>
      )}

      {status === 'ready' && toggles && (
        <form
          onSubmit={handleSubmit}
          style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}
        >
          <div
            data-testid="toggles-list"
            style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}
          >
            {KNOWN_FEATURES.map((key) => {
              const name = t[FEATURE_TEXT[key].name]
              const hint = t[FEATURE_TEXT[key].hint]
              const hintId = `toggles-hint-${key}`
              return (
                <div key={key} style={boxStyle}>
                  <label
                    htmlFor={`toggle-${key}`}
                    style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}
                  >
                    <input
                      id={`toggle-${key}`}
                      data-testid={`toggle-${key}`}
                      type="checkbox"
                      checked={toggles[key]}
                      disabled={pending}
                      aria-describedby={hintId}
                      onChange={(event) => setFeature(key, event.target.checked)}
                    />
                    <span>{name}</span>
                  </label>
                  <p id={hintId} style={{ margin: '0 0 0 1.5rem', color: 'var(--muted)' }}>
                    {hint}
                  </p>
                </div>
              )
            })}
          </div>

          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              gap: '0.75rem',
              alignItems: 'center',
            }}
          >
            <button type="submit" data-testid="toggles-save" disabled={pending}>
              {pending ? t.adminTogglesSaving : t.adminTogglesSave}
            </button>
            {message?.kind === 'saved' && (
              <p role="status" data-testid="toggles-saved" style={{ margin: 0 }}>
                {t.adminTogglesSaved}
              </p>
            )}
            {message?.kind === 'error' && (
              <p role="alert" data-testid="toggles-save-error" style={{ margin: 0 }}>
                {saveErrorMessage(message.code, t)}
              </p>
            )}
          </div>
        </form>
      )}

      <div
        data-testid="toggles-switcher"
        style={{
          border: '1px solid var(--border)',
          borderRadius: '4px',
          padding: '0.75rem',
          display: 'flex',
          flexDirection: 'column',
          gap: '0.5rem',
        }}
      >
        <h3 style={{ margin: 0 }}>{t.adminTogglesSwitcherSection}</h3>
        <label htmlFor="toggles-switcher-mode" style={boxStyle}>
          {t.adminTogglesSwitcherMode}
          <select
            id="toggles-switcher-mode"
            data-testid="toggles-switcher-mode"
            value={switcherMode}
            disabled={!canManageSwitcher}
            onChange={(event) => handleSwitcherChange(event.target.value as LangSwitcherMode)}
            style={{ ...inputStyle, maxWidth: '16rem' }}
          >
            <option value="menu">{t.adminTogglesSwitcherMenu}</option>
            <option value="toggle">{t.adminTogglesSwitcherToggle}</option>
          </select>
        </label>
        <p data-testid="toggles-switcher-current" style={{ margin: 0, color: 'var(--muted)' }}>
          {t.adminTogglesSwitcherCurrent}: {switcherModeLabel}
        </p>
        {!canManageSwitcher && (
          <p data-testid="toggles-switcher-forbidden" style={{ margin: 0, color: 'var(--muted)' }}>
            {t.adminTogglesSwitcherForbidden}
          </p>
        )}
      </div>

      <div
        data-testid="toggles-display"
        style={{
          border: '1px solid var(--border)',
          borderRadius: '4px',
          padding: '0.75rem',
          display: 'flex',
          flexDirection: 'column',
          gap: '0.5rem',
        }}
      >
        <h3 style={{ margin: 0 }}>{t.adminDisplaySection}</h3>
        <label htmlFor="toggles-home-label" style={boxStyle}>
          {t.adminDisplayHomeLabel}
          <select
            id="toggles-home-label"
            data-testid="toggles-home-label"
            value={homeLabelMode}
            disabled={!canManageSwitcher}
            onChange={(event) => handleHomeLabelChange(event.target.value as HomeLabelMode)}
            style={{ ...inputStyle, maxWidth: '16rem' }}
          >
            <option value="home">{t.adminDisplayHomeLabelHome}</option>
            <option value="brand">{t.adminDisplayHomeLabelBrand}</option>
          </select>
        </label>
        <label htmlFor="toggles-reveal-mode" style={boxStyle}>
          {t.adminDisplayRevealMode}
          <select
            id="toggles-reveal-mode"
            data-testid="toggles-reveal-mode"
            value={readingRevealMode}
            disabled={!canManageSwitcher}
            onChange={(event) => handleRevealModeChange(event.target.value as ReadingRevealMode)}
            style={{ ...inputStyle, maxWidth: '16rem' }}
          >
            <option value="all">{t.adminDisplayRevealAll}</option>
            <option value="step">{t.adminDisplayRevealStep}</option>
          </select>
        </label>
        <label htmlFor="toggles-theme-control" style={boxStyle}>
          {t.adminDisplayThemeControl}
          <select
            id="toggles-theme-control"
            data-testid="toggles-theme-control"
            value={themeControlMode}
            disabled={!canManageSwitcher}
            onChange={(event) =>
              handleThemeControlChange(event.target.value as ThemeControlMode)
            }
            style={{ ...inputStyle, maxWidth: '16rem' }}
          >
            <option value="icon">{t.adminDisplayThemeIcon}</option>
            <option value="words">{t.adminDisplayThemeWords}</option>
            <option value="slider">{t.adminDisplayThemeSlider}</option>
          </select>
        </label>
        <label htmlFor="toggles-favorites-icon" style={boxStyle}>
          {t.adminDisplayFavoritesIcon}
          <select
            id="toggles-favorites-icon"
            data-testid="toggles-favorites-icon"
            value={favoritesIconMode}
            disabled={!canManageSwitcher}
            onChange={(event) =>
              handleFavoritesIconChange(event.target.value as FavoritesIconMode)
            }
            style={{ ...inputStyle, maxWidth: '16rem' }}
          >
            <option value="heart">{t.adminDisplayFavoritesHeart}</option>
            <option value="bookmark">{t.adminDisplayFavoritesBookmark}</option>
          </select>
        </label>
        {!canManageSwitcher && (
          <p data-testid="toggles-display-forbidden" style={{ margin: 0, color: 'var(--muted)' }}>
            {t.adminDisplayForbidden}
          </p>
        )}
      </div>
    </section>
  )
}
