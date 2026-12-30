import { lazy, Suspense, useEffect, useMemo, useState } from 'react'
import { HashRouter, Route, Routes, useLocation } from 'react-router-dom'
import { LangProvider, useLang, type Lang } from './i18n/lang'
import { strings } from './i18n/strings'
import { CatalogPage } from './pages/CatalogPage'
import { SpreadDetailPage } from './pages/SpreadDetailPage'
import { HistoryListPage, HistoryReadingPage } from './pages/HistoryPage'
import { FavoritesPage } from './pages/FavoritesPage'
import { ProfilePage } from './pages/ProfilePage'
import { AuthPage } from './pages/AuthPage'
import { ConsultantPage } from './pages/ConsultantPage'
import { NotFound } from './ui/NotFound'
import { ThemeProvider } from './theme/ThemeProvider'
import { Header, ConsultantBubble } from './ui/Header'
import type { ThemeApi } from './api/theme'
import { StaffGuard } from './ui/StaffGuard'
import type { AdminApis } from './ui/admin/AdminSection'
import type { AuthService, AuthStatus } from './api/auth'
import { loadCatalog, type CatalogSource } from './catalog/data'
import type { ContentOverrides } from './api/admin/contentAdmin'
import type { LanguageApi } from './api/language'
import type { HistoryApi } from './api/history'
import type { PurchaseApi } from './api/purchase'
import type { WeeklyApi } from './api/weekly'
import type { FavoritesApi } from './api/favorites'
import type { StarsApi } from './api/stars'
import type { ProfileApi } from './api/profile'
import type { SpreadDraw } from './engine/draw'
import type { RoleApi } from './api/roles'
import {
  isFeatureEnabled,
  type FeatureToggles,
} from './api/admin/togglesAdmin'

// Admin code is a separate chunk: fetched only when a staff member opens /admin (T-050).
const AdminSection = lazy(() => import('./ui/admin/AdminSection'))

function DisabledFeature({ title, testId }: { title: string; testId: string }) {
  const { lang } = useLang()
  const t = strings[lang]
  return (
    <section data-testid={testId} style={{ opacity: 0.6 }}>
      <h1>{title}</h1>
      <p data-testid={`${testId}-hint`}>{t.adminSoon}</p>
    </section>
  )
}

interface AppRoutesProps {
  source?: CatalogSource
  history?: HistoryApi
  purchase?: PurchaseApi
  weekly?: WeeklyApi
  favorites?: FavoritesApi
  stars?: StarsApi
  profile?: ProfileApi
  theme?: ThemeApi
  roles?: RoleApi
  features?: Partial<FeatureToggles>
  loginRedirect?: string
  overrides?: ContentOverrides | null
  inactiveSpreads?: readonly string[]
  signedIn?: boolean
  spendEnabled?: boolean
  drawFn?: (cardCount: number) => SpreadDraw
  auth?: AuthService
  adminApis?: AdminApis
  currentUserId?: string
}

export function AppRoutes({
  source,
  history,
  purchase,
  weekly,
  favorites,
  stars,
  profile,
  theme,
  roles,
  features,
  loginRedirect = '/',
  overrides,
  inactiveSpreads,
  signedIn = false,
  spendEnabled = false,
  drawFn,
  auth,
  adminApis,
  currentUserId,
}: AppRoutesProps = {}) {
  const { lang } = useLang()
  const t = strings[lang]
  const location = useLocation()
  const [authStatus, setAuthStatus] = useState<AuthStatus>(() => auth?.getStatus() ?? 'unknown')
  const effectiveSignedIn = auth ? authStatus === 'signedIn' : signedIn

  useEffect(() => {
    if (!auth) return
    const unsubscribe = auth.subscribe(setAuthStatus)
    if (auth.getStatus() === 'unknown') void auth.restore()
    return unsubscribe
  }, [auth])

  const isAdminRoute = location.pathname === '/admin' || location.pathname.startsWith('/admin/')
  const consultantOn = isFeatureEnabled(features, 'consultant')
  const starsSpendingOn = isFeatureEnabled(features, 'stars_spending')
  const inactiveKey = (inactiveSpreads ?? []).join('\u0000')
  const effectiveSource = useMemo<CatalogSource | undefined>(() => {
    if (!inactiveKey) return source
    const inactive = new Set(inactiveKey.split('\u0000'))
    const base = source ?? loadCatalog
    return (catalogLang: Lang) =>
      base(catalogLang).filter((spread) => !inactive.has(spread.key))
  }, [source, inactiveKey])
  return (
    <ThemeProvider api={theme} signedIn={effectiveSignedIn}>
    <>
      {!isAdminRoute && <Header features={features} signedIn={effectiveSignedIn} />}
      <main className="site-main">
        <Routes>
          <Route path="/" element={<CatalogPage source={effectiveSource} />} />
          <Route
            path="/spread/:key"
            element={
              <SpreadDetailPage
                source={effectiveSource}
                signedIn={effectiveSignedIn}
                history={history}
                purchase={purchase}
                weekly={weekly}
                favorites={favorites}
                overrides={overrides}
              />
            }
          />
          <Route
            path="/history"
            element={<HistoryListPage history={history} signedIn={effectiveSignedIn} />}
          />
          <Route
            path="/history/:id"
            element={
              <HistoryReadingPage
                history={history}
                signedIn={effectiveSignedIn}
                favorites={favorites}
                overrides={overrides}
              />
            }
          />
          <Route
            path="/favorites"
            element={<FavoritesPage favorites={favorites} signedIn={effectiveSignedIn} />}
          />
          <Route path="/auth" element={<AuthPage auth={auth} redirectTo={loginRedirect} />} />
          <Route
            path="/consultant"
            element={
              consultantOn ? (
                <ConsultantPage
                  history={history}
                  signedIn={effectiveSignedIn}
                  drawFn={drawFn}
                  overrides={overrides}
                />
              ) : (
                <DisabledFeature title={t.consultantTitle} testId="feature-disabled-consultant" />
              )
            }
          />
          <Route
            path="/profile"
            element={
              <ProfilePage
                stars={stars}
                profile={profile}
                auth={auth}
                signedIn={effectiveSignedIn}
                spendEnabled={spendEnabled || starsSpendingOn}
              />
            }
          />
          <Route
            path="/admin/*"
            element={
              <StaffGuard roles={roles}>
                <Suspense fallback={<p data-testid="admin-chunk-loading">{t.adminLoading}</p>}>
                  <AdminSection roles={roles} apis={adminApis} currentUserId={currentUserId} />
                </Suspense>
              </StaffGuard>
            }
          />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </main>
      <ConsultantBubble features={features} />
    </>
    </ThemeProvider>
  )
}

interface AppProps extends AppRoutesProps {
  language?: LanguageApi
}

function App({ language, signedIn = false, ...routeProps }: AppProps = {}) {
  return (
    <LangProvider api={language} signedIn={signedIn}>
      <HashRouter>
        <AppRoutes {...routeProps} signedIn={signedIn} />
      </HashRouter>
    </LangProvider>
  )
}

export default App
