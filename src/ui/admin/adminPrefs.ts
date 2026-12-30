import type { ThemeMode } from '../../theme/theme'

export type AdminInterface = 'v1' | 'v2'
export type AdminDensity = 'comfortable' | 'compact' | 'focus'

export interface AdminPrefs {
  interfaceVersion: AdminInterface
  density: AdminDensity
  redirectMode: boolean
  themeAdmin: ThemeMode
  syncTheme: boolean
}

export const ADMIN_INTERFACE_KEY = 'tarolog.admin.interface'
export const ADMIN_DENSITY_KEY = 'tarolog.admin.density'
export const ADMIN_REDIRECT_KEY = 'tarolog.admin.redirect'
export const ADMIN_THEME_KEY = 'tarolog.admin.theme'
export const ADMIN_SYNC_THEME_KEY = 'tarolog.admin.syncTheme'
const ADMIN_PREFS_EVENT = 'tarolog-admin-prefs-change'

export const DEFAULT_ADMIN_PREFS: AdminPrefs = {
  interfaceVersion: 'v1',
  density: 'comfortable',
  redirectMode: false,
  themeAdmin: 'dark',
  syncTheme: false,
}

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

function emit(): void {
  try {
    window.dispatchEvent(new Event(ADMIN_PREFS_EVENT))
  } catch {
    // event dispatch unavailable
  }
}

export function parseAdminInterface(value: unknown): AdminInterface | null {
  return value === 'v1' || value === 'v2' ? value : null
}

export function parseAdminDensity(value: unknown): AdminDensity | null {
  return value === 'comfortable' || value === 'compact' || value === 'focus' ? value : null
}

export function getAdminInterface(): AdminInterface {
  return parseAdminInterface(read(ADMIN_INTERFACE_KEY)) ?? DEFAULT_ADMIN_PREFS.interfaceVersion
}

export function setAdminInterface(value: AdminInterface): void {
  write(ADMIN_INTERFACE_KEY, value)
  emit()
}

export function getAdminDensity(): AdminDensity {
  return parseAdminDensity(read(ADMIN_DENSITY_KEY)) ?? DEFAULT_ADMIN_PREFS.density
}

export function setAdminDensity(value: AdminDensity): void {
  write(ADMIN_DENSITY_KEY, value)
  emit()
}

export function getAdminRedirectMode(): boolean {
  return read(ADMIN_REDIRECT_KEY) === '1'
}

export function setAdminRedirectMode(value: boolean): void {
  write(ADMIN_REDIRECT_KEY, value ? '1' : '0')
  emit()
}

export function getAdminTheme(): ThemeMode {
  const value = read(ADMIN_THEME_KEY)
  return value === 'light' || value === 'dark' || value === 'system'
    ? value
    : DEFAULT_ADMIN_PREFS.themeAdmin
}

export function setAdminTheme(value: ThemeMode): void {
  write(ADMIN_THEME_KEY, value)
  emit()
}

export function getAdminSyncTheme(): boolean {
  return read(ADMIN_SYNC_THEME_KEY) === '1'
}

export function setAdminSyncTheme(value: boolean): void {
  write(ADMIN_SYNC_THEME_KEY, value ? '1' : '0')
  emit()
}

/** Reads every admin preference at once (used on mount and on restore defaults). */
export function getAdminPrefs(): AdminPrefs {
  return {
    interfaceVersion: getAdminInterface(),
    density: getAdminDensity(),
    redirectMode: getAdminRedirectMode(),
    themeAdmin: getAdminTheme(),
    syncTheme: getAdminSyncTheme(),
  }
}

export function restoreDefaultAdminPrefs(): AdminPrefs {
  const d = DEFAULT_ADMIN_PREFS
  write(ADMIN_INTERFACE_KEY, d.interfaceVersion)
  write(ADMIN_DENSITY_KEY, d.density)
  write(ADMIN_REDIRECT_KEY, d.redirectMode ? '1' : '0')
  write(ADMIN_THEME_KEY, d.themeAdmin)
  write(ADMIN_SYNC_THEME_KEY, d.syncTheme ? '1' : '0')
  emit()
  return { ...d }
}

export function subscribeAdminPrefs(listener: () => void): () => void {
  window.addEventListener(ADMIN_PREFS_EVENT, listener)
  window.addEventListener('storage', listener)
  return () => {
    window.removeEventListener(ADMIN_PREFS_EVENT, listener)
    window.removeEventListener('storage', listener)
  }
}
