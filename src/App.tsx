import { lazy, Suspense } from 'react'
import { HashRouter, Link, Route, Routes } from 'react-router-dom'
import { LangProvider, useLang } from './i18n/lang'
import { strings } from './i18n/strings'
import { CatalogPage } from './pages/CatalogPage'
import { SpreadDetailPage } from './pages/SpreadDetailPage'
import { HistoryListPage, HistoryReadingPage } from './pages/HistoryPage'
import { FavoritesPage } from './pages/FavoritesPage'
import { ProfilePage } from './pages/ProfilePage'
import { ConsultantPage } from './pages/ConsultantPage'
import { NotFound } from './ui/NotFound'
import { LangSwitcher } from './ui/LangSwitcher'
import { ThemeToggle } from './ui/ThemeToggle'
import { ThemeProvider } from './theme/ThemeProvider'
import type { ThemeApi } from './api/theme'
import { StaffGuard } from './ui/StaffGuard'
import type { CatalogSource } from './catalog/data'
import type { HistoryApi } from './api/history'
import type { PurchaseApi } from './api/purchase'
import type { WeeklyApi } from './api/weekly'
import type { FavoritesApi } from './api/favorites'
import type { StarsApi } from './api/stars'
import type { SpreadDraw } from './engine/draw'
import type { RoleApi } from './api/roles'

// Admin code is a separate chunk: fetched only when a staff member opens /admin (T-050).
const AdminSection = lazy(() => import('./ui/admin/AdminSection'))

function Header() {
  const { lang } = useLang()
  const t = strings[lang]
  return (
    <header
      style={{
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        gap: '1rem',
        padding: '0.75rem 1rem',
        borderBottom: '1px solid var(--border)',
      }}
    >
      <strong>{t.appTitle}</strong>
      <nav style={{ display: 'flex', gap: '0.75rem', alignItems: 'center', flexWrap: 'wrap' }}>
        <Link to="/consultant">{t.consultantTitle}</Link>
        <Link to="/profile">{t.profileTitle}</Link>
        <Link to="/favorites">{t.favTitle}</Link>
        <Link to="/history">{t.historyTitle}</Link>
        <LangSwitcher />
        <ThemeToggle />
      </nav>
    </header>
  )
}

interface AppRoutesProps {
  source?: CatalogSource
  history?: HistoryApi
  purchase?: PurchaseApi
  weekly?: WeeklyApi
  favorites?: FavoritesApi
  stars?: StarsApi
  theme?: ThemeApi
  roles?: RoleApi
  signedIn?: boolean
  spendEnabled?: boolean
  drawFn?: (cardCount: number) => SpreadDraw
}

export function AppRoutes({
  source,
  history,
  purchase,
  weekly,
  favorites,
  stars,
  theme,
  roles,
  signedIn = false,
  spendEnabled = false,
  drawFn,
}: AppRoutesProps = {}) {
  const { lang } = useLang()
  const t = strings[lang]
  return (
    <ThemeProvider api={theme} signedIn={signedIn}>
    <>
      <Header />
      <main style={{ padding: '1rem', maxWidth: 720, margin: '0 auto' }}>
        <Routes>
          <Route path="/" element={<CatalogPage source={source} />} />
          <Route
            path="/spread/:key"
            element={
              <SpreadDetailPage
                source={source}
                signedIn={signedIn}
                purchase={purchase}
                weekly={weekly}
                favorites={favorites}
              />
            }
          />
          <Route path="/history" element={<HistoryListPage history={history} signedIn={signedIn} />} />
          <Route
            path="/history/:id"
            element={<HistoryReadingPage history={history} signedIn={signedIn} favorites={favorites} />}
          />
          <Route path="/favorites" element={<FavoritesPage favorites={favorites} signedIn={signedIn} />} />
          <Route
            path="/consultant"
            element={<ConsultantPage history={history} signedIn={signedIn} drawFn={drawFn} />}
          />
          <Route
            path="/profile"
            element={<ProfilePage stars={stars} signedIn={signedIn} spendEnabled={spendEnabled} />}
          />
          <Route
            path="/admin/*"
            element={
              <StaffGuard roles={roles}>
                <Suspense fallback={<p data-testid="admin-chunk-loading">{t.adminLoading}</p>}>
                  <AdminSection roles={roles} />
                </Suspense>
              </StaffGuard>
            }
          />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </main>
    </>
    </ThemeProvider>
  )
}

function App() {
  return (
    <LangProvider>
      <HashRouter>
        <AppRoutes />
      </HashRouter>
    </LangProvider>
  )
}

export default App
