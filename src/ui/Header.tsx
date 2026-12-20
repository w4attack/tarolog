import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useLang } from '../i18n/lang'
import { strings } from '../i18n/strings'
import { LangSwitcher } from './LangSwitcher'
import { ThemeToggle } from './ThemeToggle'
import { getHomeLabelMode, subscribeHomeLabelMode } from './displayPrefs'
import {
  isFeatureEnabled,
  type FeatureToggles,
} from '../api/admin/togglesAdmin'

function StarIcon() {
  return (
    <svg className="nav-icon" viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
      <path
        fill="currentColor"
        d="M12 2.5l2.9 5.9 6.5.9-4.7 4.6 1.1 6.5L12 17.3l-5.8 3.1 1.1-6.5L2.6 9.3l6.5-.9L12 2.5z"
      />
    </svg>
  )
}

function PersonIcon() {
  return (
    <svg className="nav-icon" viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
      <path
        fill="currentColor"
        d="M12 12a4.5 4.5 0 1 0 0-9 4.5 4.5 0 0 0 0 9zm0 2c-4.4 0-8 2.2-8 5v1h16v-1c0-2.8-3.6-5-8-5z"
      />
    </svg>
  )
}

function ClockIcon() {
  return (
    <svg className="nav-icon" viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
      <path
        fill="currentColor"
        d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm1 10.6l3.7 2.2-1 1.7-4.7-2.8V6h2v6.6z"
      />
    </svg>
  )
}

function SparkleIcon() {
  return (
    <svg className="consultant-icon" viewBox="0 0 32 32" width="26" height="26" aria-hidden="true">
      <circle cx="16" cy="17" r="9" fill="none" stroke="currentColor" strokeWidth="2" />
      <path d="M11 17c1.5-2.5 3.2-3.8 5-3.8s3.5 1.3 5 3.8" fill="none" stroke="currentColor" strokeWidth="1.8" />
      <path d="M16 3l1.2 3.2L20.5 7.5l-3.3 1.3L16 12l-1.2-3.2L11.5 7.5l3.3-1.3L16 3z" fill="currentColor" />
    </svg>
  )
}

export function Header({ features }: { features?: Partial<FeatureToggles> }) {
  const { lang } = useLang()
  const t = strings[lang]
  const switcherOn = isFeatureEnabled(features, 'language_switcher')
  const [homeLabelMode, setHomeLabelMode] = useState(() => getHomeLabelMode())

  useEffect(() => subscribeHomeLabelMode(() => setHomeLabelMode(getHomeLabelMode())), [])

  const homeLabel = homeLabelMode === 'brand' ? t.appTitle : t.homeLink

  return (
    <header data-testid="site-header" className="site-header">
      <Link to="/" data-testid="home-link" className="home-link">
        {homeLabel}
      </Link>
      <nav className="site-nav" aria-label={t.navAria}>
        <Link
          to="/history"
          data-testid="nav-history"
          className="nav-link nav-link--soon"
          aria-label={t.historyTitle}
          title={`${t.historyTitle} (${t.adminSoon})`}
        >
          <ClockIcon />
          <span className="nav-label">{t.historyTitle}</span>
          <span className="badge-soon" aria-hidden="true">
            ({t.adminSoon})
          </span>
        </Link>
        {switcherOn ? (
          <LangSwitcher />
        ) : (
          <span
            data-testid="lang-switcher-disabled"
            aria-disabled="true"
            title={t.adminSoon}
            className="nav-disabled"
          >
            {`${lang.toUpperCase()} (${t.adminSoon})`}
          </span>
        )}
        <Link to="/favorites" className="nav-link" aria-label={t.favTitle}>
          <StarIcon />
          <span className="nav-label">{t.favTitle}</span>
        </Link>
        <Link to="/profile" className="nav-link" aria-label={t.profileTitle}>
          <PersonIcon />
          <span className="nav-label">{t.profileTitle}</span>
        </Link>
        <ThemeToggle />
      </nav>
    </header>
  )
}

export function ConsultantBubble({ features }: { features?: Partial<FeatureToggles> }) {
  const { lang } = useLang()
  const t = strings[lang]
  const enabled = isFeatureEnabled(features, 'consultant')

  if (!enabled) {
    return (
      <span
        data-testid="nav-consultant-disabled"
        className="consultant-bubble consultant-bubble--disabled"
        aria-disabled="true"
        title={t.adminSoon}
      >
        <SparkleIcon />
        <span className="sr-only">{`${t.consultantTitle} (${t.adminSoon})`}</span>
      </span>
    )
  }

  return (
    <Link
      to="/consultant"
      data-testid="consultant-bubble"
      className="consultant-bubble"
      aria-label={t.consultantTitle}
      title={t.consultantTitle}
    >
      <SparkleIcon />
    </Link>
  )
}
