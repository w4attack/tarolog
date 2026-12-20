export type HomeLabelMode = 'home' | 'brand'
export type ReadingRevealMode = 'all' | 'step'
export type ThemeControlMode = 'icon' | 'words' | 'slider'
export type FavoritesIconMode = 'heart' | 'bookmark'

export const HOME_LABEL_MODE_KEY = 'tarolog.homeLabelMode'
export const READING_REVEAL_MODE_KEY = 'tarolog.readingRevealMode'
export const THEME_CONTROL_MODE_KEY = 'tarolog.themeControlMode'
export const FAVORITES_ICON_MODE_KEY = 'tarolog.favoritesIconMode'
const HOME_LABEL_EVENT = 'tarolog-home-label-change'
const DISPLAY_PREFS_EVENT = 'tarolog-display-prefs-change'

function read(key: string): string | null {
  try {
    return window.localStorage.getItem(key)
  } catch {
    return null
  }
}

function write(key: string, value: string): void {
  try {
    window.localStorage.setItem(key, value)
  } catch {
    // storage unavailable: keep the current state in memory only
  }
}

function emit(name: string): void {
  try {
    window.dispatchEvent(new Event(name))
  } catch {
    // event dispatch unavailable
  }
}

export function getHomeLabelMode(): HomeLabelMode {
  return read(HOME_LABEL_MODE_KEY) === 'brand' ? 'brand' : 'home'
}

export function setHomeLabelMode(mode: HomeLabelMode): void {
  write(HOME_LABEL_MODE_KEY, mode)
  emit(HOME_LABEL_EVENT)
}

export function getReadingRevealMode(): ReadingRevealMode {
  return read(READING_REVEAL_MODE_KEY) === 'step' ? 'step' : 'all'
}

export function setReadingRevealMode(mode: ReadingRevealMode): void {
  write(READING_REVEAL_MODE_KEY, mode)
}

export function getThemeControlMode(): ThemeControlMode {
  const value = read(THEME_CONTROL_MODE_KEY)
  return value === 'words' || value === 'slider' ? value : 'icon'
}

export function setThemeControlMode(mode: ThemeControlMode): void {
  write(THEME_CONTROL_MODE_KEY, mode)
  emit(DISPLAY_PREFS_EVENT)
}

export function getFavoritesIconMode(): FavoritesIconMode {
  return read(FAVORITES_ICON_MODE_KEY) === 'bookmark' ? 'bookmark' : 'heart'
}

export function setFavoritesIconMode(mode: FavoritesIconMode): void {
  write(FAVORITES_ICON_MODE_KEY, mode)
  emit(DISPLAY_PREFS_EVENT)
}

export function subscribeHomeLabelMode(listener: () => void): () => void {
  window.addEventListener(HOME_LABEL_EVENT, listener)
  window.addEventListener('storage', listener)
  return () => {
    window.removeEventListener(HOME_LABEL_EVENT, listener)
    window.removeEventListener('storage', listener)
  }
}

export function subscribeDisplayPrefs(listener: () => void): () => void {
  window.addEventListener(DISPLAY_PREFS_EVENT, listener)
  window.addEventListener('storage', listener)
  return () => {
    window.removeEventListener(DISPLAY_PREFS_EVENT, listener)
    window.removeEventListener('storage', listener)
  }
}
