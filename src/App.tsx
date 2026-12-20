import { lazy, Suspense, useMemo } from 'react'
import { HashRouter, Link, Route, Routes } from 'react-router-dom'
import { LangProvider, useLang, type Lang } from './i18n/lang'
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

function Header({ features }: { features?: Partial<FeatureToggles> }) {
  const { lang } = useLang()
  const t = strings[lang]
  const consultantOn = isFeatureEnabled(features, 'consultant')
  const switcherOn = isFeatureEnabled(features, 'language_switcher')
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
        {consultantOn ? (
          <Link to="/consultant">{t.consultantTitle}</Link>
        ) : (
          <span
            data-testid="nav-consultant-disabled"
            aria-disabled="true"
            title={t.adminSoon}
            style={{ opacity: 0.5 }}
          >
            {`${t.consultantTitle} (${t.adminSoon})`}
          </span>
        )}
        <Link to="/profile">{t.profileTitle}</Link>
        <Link to="/favorites">{t.favTitle}</Link>
        <Link to="/history">{t.historyTitle}</Link>
        {switcherOn ? (
          <LangSwitcher />
        ) : (
          <span
            data-testid="lang-switcher-disabled"
            aria-disabled="true"
            title={t.adminSoon}
            style={{ opacity: 0.5 }}
          >
            {`${lang.toUpperCase()} (${t.adminSoon})`}
          </span>
        )}
        <ThemeToggle />
      </nav>
    </header>
  )
}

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
  overrides?: ContentOverrides | null
  inactiveSpreads?: readonly string[]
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
  profile,
  theme,
  roles,
  features,
  overrides,
  inactiveSpreads,
  signedIn = false,
  spendEnabled = false,
  drawFn,
}: AppRoutesProps = {}) {
  const { lang } = useLang()
  const t = strings[lang]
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
    <ThemeProvider api={theme} signedIn={signedIn}>
    <>
      <Header features={features} />
      <main style={{ padding: '1rem', maxWidth: 720, margin: '0 auto' }}>
        <Routes>
          <Route path="/" element={<CatalogPage source={effectiveSource} />} />
          <Route
            path="/spread/:key"
            element={
              <SpreadDetailPage
                source={effectiveSource}
                signedIn={signedIn}
                history={history}
                purchase={purchase}
                weekly={weekly}
                favorites={favorites}
                overrides={overrides}
              />
            }
          />
          <Route path="/history" element={<HistoryListPage history={history} signedIn={signedIn} />} />
          <Route
            path="/history/:id"
            element={
              <HistoryReadingPage
                history={history}
                signedIn={signedIn}
                favorites={favorites}
                overrides={overrides}
              />
            }
          />
          <Route path="/favorites" element={<FavoritesPage favorites={favorites} signedIn={signedIn} />} />
          <Route
            path="/consultant"
            element={
              consultantOn ? (
                <ConsultantPage
                  history={history}
                  signedIn={signedIn}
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
                signedIn={signedIn}
                spendEnabled={spendEnabled || starsSpendingOn}
              />
            }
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

function App({
  language,
  signedIn = false,
}: {
  language?: LanguageApi
  signedIn?: boolean
} = {}) {
  return (
    <LangProvider api={language} signedIn={signedIn}>
      <HashRouter>
        <AppRoutes signedIn={signedIn} />
      </HashRouter>
    </LangProvider>
  )
}

export default App
