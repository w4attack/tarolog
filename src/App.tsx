import { HashRouter, Route, Routes } from 'react-router-dom'
import { LangProvider, useLang, type Lang } from './i18n/lang'
import { strings } from './i18n/strings'
import { CatalogPage } from './pages/CatalogPage'
import { SpreadDetailPage } from './pages/SpreadDetailPage'
import { NotFound } from './ui/NotFound'
import type { CatalogSource } from './catalog/data'

function Header() {
  const { lang, setLang } = useLang()
  const t = strings[lang]
  const next: Lang = lang === 'ru' ? 'en' : 'ru'
  return (
    <header
      style={{
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        padding: '0.75rem 1rem',
        borderBottom: '1px solid #333',
      }}
    >
      <strong>{t.appTitle}</strong>
      <button type="button" aria-label={next.toUpperCase()} onClick={() => setLang(next)}>
        {next.toUpperCase()}
      </button>
    </header>
  )
}

export function AppRoutes({ source }: { source?: CatalogSource } = {}) {
  return (
    <>
      <Header />
      <main style={{ padding: '1rem', maxWidth: 720, margin: '0 auto' }}>
        <Routes>
          <Route path="/" element={<CatalogPage source={source} />} />
          <Route path="/spread/:key" element={<SpreadDetailPage source={source} />} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </main>
    </>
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
