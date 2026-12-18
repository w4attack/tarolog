import { lazy, Suspense } from 'react'
import { Route, Routes } from 'react-router-dom'
import { AdminShell } from './AdminShell'
import { NotFound } from '../NotFound'
import { strings } from '../../i18n/strings'
import { useLang } from '../../i18n/lang'

const AdminHome = lazy(() => import('./AdminHome'))

function AdminPlaceholder({ label }: { label: string }) {
  const { lang } = useLang()
  const t = strings[lang]
  return <p data-testid="admin-placeholder">{`${label} — ${t.adminSoon}`}</p>
}

/** Lazy admin section: separate chunk, only fetched when a staff member opens /admin. */
export default function AdminSection() {
  const { lang } = useLang()
  const t = strings[lang]
  return (
    <AdminShell>
      <Suspense fallback={<p data-testid="admin-suspense">{t.adminLoading}</p>}>
        <Routes>
          <Route index element={<AdminHome />} />
          <Route path="roles" element={<AdminPlaceholder label={t.adminNavRoles} />} />
          <Route path="users" element={<AdminPlaceholder label={t.adminNavUsers} />} />
          <Route path="content" element={<AdminPlaceholder label={t.adminNavContent} />} />
          <Route path="pricing" element={<AdminPlaceholder label={t.adminNavPricing} />} />
          <Route path="transactions" element={<AdminPlaceholder label={t.adminNavTransactions} />} />
          <Route path="stats" element={<AdminPlaceholder label={t.adminNavStats} />} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </Suspense>
    </AdminShell>
  )
}
