import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { Route, Routes, useNavigate } from 'react-router-dom'
import { AdminShell } from './AdminShell'
import { NotFound } from '../NotFound'
import { strings } from '../../i18n/strings'
import { useLang } from '../../i18n/lang'
import type { Role, RoleApi } from '../../api/roles'
import type { AdminApis } from './adminApis'
import { getAdminPrefs, setAdminTheme, subscribeAdminPrefs, type AdminPrefs } from './adminPrefs'
import SettingsOverlay from './SettingsOverlay'
import { useTheme } from '../../theme/ThemeProvider'
import { applyTheme, getSystemTheme, resolveTheme, type ThemeMode } from '../../theme/theme'

export type { AdminApis } from './adminApis'

const AdminHome = lazy(() => import('./AdminHome'))
const RolesPage = lazy(() => import('../../pages/admin/RolesPage'))
const UsersPage = lazy(() => import('../../pages/admin/UsersPage'))
const GrantPage = lazy(() => import('../../pages/admin/GrantPage'))
const PricingPage = lazy(() => import('../../pages/admin/PricingPage'))
const StatsPage = lazy(() => import('../../pages/admin/StatsPage'))
const ContentPage = lazy(() => import('../../pages/admin/ContentPage'))
const SpreadsAdminPage = lazy(() => import('../../pages/admin/SpreadsAdminPage'))
const TogglesPage = lazy(() => import('../../pages/admin/TogglesPage'))
const TransactionsPage = lazy(() => import('../../pages/admin/TransactionsPage'))
const StarsPage = lazy(() => import('../../pages/admin/StarsPage'))

export interface AdminSectionProps {
  roles?: RoleApi
  apis?: AdminApis
  currentUserId?: string
}

/** Lazy admin section: separate chunk, only fetched when a staff member opens /admin. */
export default function AdminSection({ roles, apis, currentUserId }: AdminSectionProps = {}) {
  const { lang } = useLang()
  const t = strings[lang]
  const navigate = useNavigate()
  const siteTheme = useTheme()
  const [role, setRole] = useState<Role | null | undefined>(undefined)
  const [prefs, setPrefs] = useState<AdminPrefs>(() => getAdminPrefs())
  const [overlayOpen, setOverlayOpen] = useState(false)
  const prefsLoadedRef = useRef(false)

  const prefsApi = apis?.adminPrefs
  useEffect(() => {
    if (!prefsApi) return
    let alive = true
    prefsApi.get().then(
      () => {
        if (!alive) return
        prefsLoadedRef.current = true
        setPrefs(getAdminPrefs())
      },
      () => {
        if (alive) prefsLoadedRef.current = true
      },
    )
    return () => {
      alive = false
    }
  }, [prefsApi])

  useEffect(() => {
    if (!prefsLoadedRef.current || !prefsApi) return
    prefsApi.set(prefs).catch(() => {
      // account write failed: local choice still applies
    })
  }, [prefs, prefsApi])

  const resolvedAdmin =
    prefs.syncTheme ? siteTheme.theme : resolveTheme(prefs.themeAdmin, getSystemTheme())

  useEffect(() => subscribeAdminPrefs(() => setPrefs(getAdminPrefs())), [])

  useEffect(() => {
    applyTheme(resolvedAdmin)
    return () => applyTheme(siteTheme.theme)
  }, [resolvedAdmin, siteTheme.theme])

  useEffect(() => {
    let alive = true
    if (!roles) {
      setRole(null)
      return
    }
    roles.getRole().then(
      (result) => {
        if (alive) setRole(result.role ?? null)
      },
      () => {
        if (alive) setRole(null)
      },
    )
    return () => {
      alive = false
    }
  }, [roles])

  const changeAdminTheme = (mode: ThemeMode) => {
    setAdminTheme(mode)
    if (prefs.syncTheme) siteTheme.setMode(mode)
  }

  const toggleTheme = () => {
    const next: ThemeMode = resolvedAdmin === 'dark' ? 'light' : 'dark'
    setAdminTheme(next)
    if (prefs.syncTheme) siteTheme.setMode(next)
  }

  const openSettings = () => {
    if (prefs.redirectMode) navigate('/admin/settings')
    else setOverlayOpen(true)
  }

  const closeOverlay = () => setOverlayOpen(false)

  const settingsProps = {
    role: role ?? null,
    apis,
    currentUserId,
    adminTheme: prefs.themeAdmin,
    onAdminThemeChange: changeAdminTheme,
    onThemeToggle: toggleTheme,
  }

  if (role === undefined) return <p data-testid="admin-role-loading">{t.adminLoading}</p>

  return (
    <AdminShell
      interfaceVersion={prefs.interfaceVersion}
      density={prefs.density}
      onOpenSettings={openSettings}
      onToggleTheme={toggleTheme}
      overlay={
        overlayOpen ? (
          <SettingsOverlay variant="overlay" {...settingsProps} onClose={closeOverlay} />
        ) : undefined
      }
    >
      <Suspense fallback={<p data-testid="admin-suspense">{t.adminLoading}</p>}>
        <Routes>
          <Route index element={<AdminHome />} />
          <Route
            path="settings"
            element={
              <SettingsOverlay
                variant="page"
                {...settingsProps}
                onClose={() => navigate('/admin')}
              />
            }
          />
          <Route
            path="roles"
            element={
              <RolesPage
                api={apis?.rolesAdmin}
                currentRole={role}
                currentUserId={currentUserId}
              />
            }
          />
          <Route path="users" element={<UsersPage api={apis?.usersAdmin} currentRole={role} />} />
          <Route
            path="content"
            element={<ContentPage api={apis?.contentAdmin} currentRole={role} />}
          />
          <Route
            path="spreads"
            element={<SpreadsAdminPage api={apis?.spreadsAdmin} currentRole={role} />}
          />
          <Route
            path="toggles"
            element={<TogglesPage api={apis?.togglesAdmin} currentRole={role} />}
          />
          <Route
            path="pricing"
            element={<PricingPage api={apis?.pricingAdmin} currentRole={role} />}
          />
          <Route
            path="transactions"
            element={<TransactionsPage api={apis?.transactionsAdmin} currentRole={role} />}
          />
          <Route
            path="stars"
            element={<StarsPage api={apis?.starsAdmin} currentRole={role} />}
          />
          <Route path="stats" element={<StatsPage api={apis?.statsAdmin} currentRole={role} />} />
          <Route
            path="grant"
            element={
              <GrantPage
                api={apis?.grantsAdmin}
                currentRole={role}
                staffId={currentUserId ?? ''}
              />
            }
          />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </Suspense>
    </AdminShell>
  )
}
