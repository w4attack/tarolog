import { Link, NavLink } from 'react-router-dom'
import type { ReactNode } from 'react'
import { strings } from '../../i18n/strings'
import { useLang } from '../../i18n/lang'
import type { AdminDensity, AdminInterface } from './adminPrefs'
import './admin.css'

export interface AdminShellProps {
  children: ReactNode
  interfaceVersion?: AdminInterface
  density?: AdminDensity
  onOpenSettings?: () => void
  onToggleTheme?: () => void
  overlay?: ReactNode
}

/** Admin layout: title, gear/theme controls, nav links, optional floating settings overlay. */
export function AdminShell({
  children,
  interfaceVersion = 'v1',
  density = 'comfortable',
  onOpenSettings,
  onToggleTheme,
  overlay,
}: AdminShellProps) {
  const { lang } = useLang()
  const t = strings[lang]
  const items = [
    { to: '/admin', label: t.adminHome, end: true },
    { to: '/admin/roles', label: t.adminNavRoles },
    { to: '/admin/users', label: t.adminNavUsers },
    { to: '/admin/grant', label: t.adminGrantTitle },
    { to: '/admin/content', label: t.adminNavContent },
    { to: '/admin/spreads', label: t.adminNavSpreads },
    { to: '/admin/pricing', label: t.adminNavPricing },
    { to: '/admin/transactions', label: t.adminNavTransactions },
    { to: '/admin/stars', label: t.adminNavStars },
    { to: '/admin/toggles', label: t.adminNavFeatures },
    { to: '/admin/stats', label: t.adminNavStats },
  ]
  return (
    <section
      data-testid="admin-shell"
      data-interface={interfaceVersion}
      data-density={density}
      className={`admin-root admin-v${interfaceVersion === 'v1' ? '1' : '2'} admin-density-${density}`}
    >
      <header className="admin-hud">
        <h1>{t.adminTitle}</h1>
        <div className="admin-hud-actions">
          <button
            type="button"
            className="adm-icon-btn"
            data-testid="admin-settings-gear"
            aria-label={t.adminSettingsOpen}
            title={t.adminSettingsOpen}
            onClick={onOpenSettings}
          >
            <svg
              width="18"
              height="18"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.75"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <circle cx="12" cy="12" r="3" />
              <path d="M19.4 15a1.7 1.7 0 0 0 .3 1.9l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.9-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.9.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.9 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.9l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.9.3h.1a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5h.1a1.7 1.7 0 0 0 1.9-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.9v.1a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z" />
            </svg>
          </button>
          <button
            type="button"
            className="adm-icon-btn"
            data-testid="admin-theme-toggle"
            aria-label={t.adminSettingsThemeToggle}
            title={t.adminSettingsThemeToggle}
            onClick={onToggleTheme}
          >
            <svg
              width="18"
              height="18"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.75"
              strokeLinecap="round"
              aria-hidden="true"
            >
              <path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z" />
            </svg>
          </button>
          <Link to="/">{t.backHome}</Link>
        </div>
      </header>
      <nav data-testid="admin-nav" className="admin-nav" aria-label={t.adminTitle}>
        {items.map((item) => (
          <NavLink key={item.to} to={item.to} end={item.end}>
            {item.label}
          </NavLink>
        ))}
      </nav>
      <div className="admin-body">{children}</div>
      {overlay}
    </section>
  )
}
