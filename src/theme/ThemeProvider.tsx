import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import type { ThemeApi } from '../api/theme'
import {
  applyTheme,
  getStoredTheme,
  getSystemTheme,
  parseThemeMode,
  resolveTheme,
  storeTheme,
  subscribeSystemTheme,
  type ResolvedTheme,
  type ThemeMode,
} from './theme'

interface ThemeValue {
  mode: ThemeMode
  theme: ResolvedTheme
  setMode: (mode: ThemeMode) => void
  toggleTheme: () => void
}

const ThemeContext = createContext<ThemeValue>({
  mode: 'system',
  theme: 'light',
  setMode: () => {},
  toggleTheme: () => {},
})

export function ThemeProvider({
  children,
  api,
  signedIn = false,
  initialMode,
}: {
  children: ReactNode
  api?: ThemeApi
  signedIn?: boolean
  initialMode?: ThemeMode
}) {
  const [mode, setModeState] = useState<ThemeMode>(() => initialMode ?? getStoredTheme())
  const [system, setSystem] = useState<ResolvedTheme>(() => getSystemTheme())
  const touchedRef = useRef(false)
  const theme = resolveTheme(mode, system)

  useLayoutEffect(() => {
    applyTheme(theme)
  }, [theme])

  useEffect(() => subscribeSystemTheme(setSystem), [])

  useEffect(() => {
    if (!signedIn || !api) return
    let cancelled = false
    api
      .getTheme()
      .then((result) => {
        if (cancelled || touchedRef.current || result.error) return
        const loaded = parseThemeMode(result.theme)
        if (!loaded) return
        setModeState(loaded)
        storeTheme(loaded)
      })
      .catch(() => {
        // account read failed: keep the local/system choice
      })
    return () => {
      cancelled = true
    }
  }, [api, signedIn])

  const setMode = useCallback(
    (next: ThemeMode) => {
      touchedRef.current = true
      setModeState(next)
      storeTheme(next)
      if (signedIn && api) {
        api.setTheme(next).catch(() => {
          // account write failed: local choice still applies
        })
      }
    },
    [api, signedIn],
  )

  const toggleTheme = useCallback(() => {
    setMode(theme === 'dark' ? 'light' : 'dark')
  }, [setMode, theme])

  return (
    <ThemeContext.Provider value={{ mode, theme, setMode, toggleTheme }}>
      {children}
    </ThemeContext.Provider>
  )
}

export function useTheme(): ThemeValue {
  return useContext(ThemeContext)
}
