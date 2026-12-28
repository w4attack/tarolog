import { lazy, Suspense, useEffect, useState } from 'react'
import { Route, Routes } from 'react-router-dom'
import { AdminShell } from './AdminShell'
import { NotFound } from '../NotFound'
import { strings } from '../../i18n/strings'
import { useLang } from '../../i18n/lang'
import type { Role, RoleApi } from '../../api/roles'
import type { RolesAdminApi } from '../../api/admin/rolesAdmin'
import type { UsersAdminApi } from '../../api/admin/usersAdmin'
import type { GrantsAdminApi } from '../../api/admin/grantsAdmin'
import type { PricingAdminApi } from '../../api/admin/pricingAdmin'
import type { StatsAdminApi } from '../../api/admin/statsAdmin'
import type { ContentAdminApi } from '../../api/admin/contentAdmin'
import type { SpreadsAdminApi } from '../../api/admin/spreadsAdmin'
import type { TogglesAdminApi } from '../../api/admin/togglesAdmin'
import type { TransactionsAdminApi } from '../../api/admin/transactionsAdmin'
import type { StarsAdminApi } from '../../api/admin/starsAdmin'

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

export interface AdminApis {
  rolesAdmin?: RolesAdminApi
  usersAdmin?: UsersAdminApi
  grantsAdmin?: GrantsAdminApi
  pricingAdmin?: PricingAdminApi
  statsAdmin?: StatsAdminApi
  contentAdmin?: ContentAdminApi
  spreadsAdmin?: SpreadsAdminApi
  togglesAdmin?: TogglesAdminApi
  transactionsAdmin?: TransactionsAdminApi
  starsAdmin?: StarsAdminApi
}

export interface AdminSectionProps {
  roles?: RoleApi
  apis?: AdminApis
  currentUserId?: string
}

/** Lazy admin section: separate chunk, only fetched when a staff member opens /admin. */
export default function AdminSection({ roles, apis, currentUserId }: AdminSectionProps = {}) {
  const { lang } = useLang()
  const t = strings[lang]
  const [role, setRole] = useState<Role | null | undefined>(undefined)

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

  if (role === undefined) return <p data-testid="admin-role-loading">{t.adminLoading}</p>

  return (
    <AdminShell>
      <Suspense fallback={<p data-testid="admin-suspense">{t.adminLoading}</p>}>
        <Routes>
          <Route index element={<AdminHome />} />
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
