export type ThemeMode = 'system' | 'light' | 'dark'
export type ResolvedTheme = 'light' | 'dark'

export const THEME_STORAGE_KEY = 'tarolog.theme'

export function parseThemeMode(value: unknown): ThemeMode | null {
  return value === 'light' || value === 'dark' || value === 'system' ? value : null
}

/** Stored user choice; a guest with no stored value follows the OS preference. */
export function getStoredTheme(): ThemeMode {
  try {
    return parseThemeMode(window.localStorage.getItem(THEME_STORAGE_KEY)) ?? 'system'
  } catch {
    return 'system'
  }
}

export function storeTheme(mode: ThemeMode): void {
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, mode)
  } catch {
    // storage unavailable: keep the in-memory choice
  }
}

export function getSystemTheme(): ResolvedTheme {
  try {
    if (typeof window.matchMedia !== 'function') return 'light'
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
  } catch {
    return 'light'
  }
}

export function resolveTheme(mode: ThemeMode, system: ResolvedTheme = getSystemTheme()): ResolvedTheme {
  return mode === 'system' ? system : mode
}

export function applyTheme(theme: ResolvedTheme): void {
  document.documentElement.setAttribute('data-theme', theme)
}

/** Apply the initial theme synchronously before React renders (no flash). */
export function applyInitialTheme(): ResolvedTheme {
  const theme = resolveTheme(getStoredTheme(), getSystemTheme())
  applyTheme(theme)
  return theme
}

export function subscribeSystemTheme(listener: (theme: ResolvedTheme) => void): () => void {
  try {
    if (typeof window.matchMedia !== 'function') return () => {}
    const query = window.matchMedia('(prefers-color-scheme: dark)')
    const onChange = () => listener(query.matches ? 'dark' : 'light')
    if (typeof query.addEventListener === 'function') {
      query.addEventListener('change', onChange)
      return () => query.removeEventListener('change', onChange)
    }
    if (typeof query.addListener === 'function') {
      query.addListener(onChange)
      return () => query.removeListener(onChange)
    }
    return () => {}
  } catch {
    return () => {}
  }
}
