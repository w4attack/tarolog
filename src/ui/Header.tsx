import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useLang } from '../i18n/lang'
import { strings } from '../i18n/strings'
import { LangSwitcher } from './LangSwitcher'
import { ThemeToggle } from './ThemeToggle'
import {
  getFavoritesIconMode,
  getHomeLabelMode,
  subscribeDisplayPrefs,
  subscribeHomeLabelMode,
  type FavoritesIconMode,
} from './displayPrefs'
import {
  ClockIcon,
  FavoritesIcon,
  LoginIcon,
  LogoMark,
  SparkleIcon,
  UserIcon,
} from './icons'
import {
  isFeatureEnabled,
  type FeatureToggles,
} from '../api/admin/togglesAdmin'

export function Header({
  features,
  signedIn = false,
}: {
  features?: Partial<FeatureToggles>
  signedIn?: boolean
}) {
  const { lang } = useLang()
  const t = strings[lang]
  const switcherOn = isFeatureEnabled(features, 'language_switcher')
  const [homeLabelMode, setHomeLabelMode] = useState(() => getHomeLabelMode())
  const [favoritesIconMode, setFavoritesIconModeState] = useState<FavoritesIconMode>(() =>
    getFavoritesIconMode(),
  )

  useEffect(() => subscribeHomeLabelMode(() => setHomeLabelMode(getHomeLabelMode())), [])
  useEffect(
    () => subscribeDisplayPrefs(() => setFavoritesIconModeState(getFavoritesIconMode())),
    [],
  )

  const homeLabel = homeLabelMode === 'brand' ? t.appTitle : t.homeLink

  return (
    <header data-testid="site-header" className="site-header">
      <Link to="/" data-testid="home-link" className="home-link" aria-label={homeLabel}>
        <LogoMark />
        <span className="home-label">{homeLabel}</span>
      </Link>
      <nav className="site-nav" aria-label={t.navAria}>
        <Link
          to="/history"
          data-testid="nav-history"
          className="nav-link nav-link--soon"
          aria-label={t.historyTitle}
          title={`${t.historyTitle} (${t.adminSoon})`}
        >
          <ClockIcon className="nav-icon" />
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
        <Link
          to="/favorites"
          data-testid="nav-favorites"
          className="nav-link"
          aria-label={t.favTitle}
        >
          <FavoritesIcon mode={favoritesIconMode} className="nav-icon" />
          <span className="nav-label">{t.favTitle}</span>
        </Link>
        <Link to="/profile" className="nav-link" aria-label={t.profileTitle}>
          <UserIcon className="nav-icon" />
          <span className="nav-label">{t.profileTitle}</span>
        </Link>
        {!signedIn && (
          <Link
            to="/auth"
            data-testid="nav-auth"
            className="nav-link nav-link--primary"
            aria-label={t.authSignIn}
          >
            <LoginIcon className="nav-icon" />
            <span className="nav-label">{t.authSignIn}</span>
          </Link>
        )}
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
        <SparkleIcon size={26} />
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
      <SparkleIcon size={26} />
    </Link>
  )
}
