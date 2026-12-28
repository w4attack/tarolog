import { Link, NavLink } from 'react-router-dom'
import type { ReactNode } from 'react'
import { strings } from '../../i18n/strings'
import { useLang } from '../../i18n/lang'

/** Admin layout: title, placeholder nav (real screens land in T-051..T-059), back link. */
export function AdminShell({ children }: { children: ReactNode }) {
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
    <section data-testid="admin-shell">
      <h1>{t.adminTitle}</h1>
      <nav data-testid="admin-nav" style={{ display: 'flex', flexWrap: 'wrap', gap: '0.75rem' }}>
        {items.map((item) => (
          <NavLink key={item.to} to={item.to} end={item.end}>
            {item.label}
          </NavLink>
        ))}
      </nav>
      <Link to="/">{t.backHome}</Link>
      <div>{children}</div>
    </section>
  )
}
