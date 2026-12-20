import { useEffect, useState } from 'react'
import { useLang } from '../i18n/lang'
import { strings } from '../i18n/strings'
import { useTheme } from '../theme/ThemeProvider'
import { MoonIcon, SunIcon } from './icons'
import {
  getThemeControlMode,
  subscribeDisplayPrefs,
  type ThemeControlMode,
} from './displayPrefs'

export function ThemeToggle() {
  const { lang } = useLang()
  const { theme, toggleTheme } = useTheme()
  const t = strings[lang]
  const [mode, setMode] = useState<ThemeControlMode>(() => getThemeControlMode())
  const target = theme === 'dark' ? t.themeLight : t.themeDark
  const TargetIcon = theme === 'dark' ? SunIcon : MoonIcon

  useEffect(() => subscribeDisplayPrefs(() => setMode(getThemeControlMode())), [])

  if (mode === 'words') {
    return (
      <button
        type="button"
        data-testid="theme-toggle"
        className="theme-toggle theme-toggle--words"
        aria-label={t.themeSwitchAria}
        title={t.themeSwitchAria}
        onClick={toggleTheme}
      >
        {target}
      </button>
    )
  }

  if (mode === 'slider') {
    const dark = theme === 'dark'
    return (
      <label className="theme-slider" title={t.themeSwitchAria}>
        <SunIcon size={16} className="theme-slider__icon" />
        <span className="sr-only">{t.themeSwitchAria}</span>
        <input
          type="checkbox"
          role="switch"
          data-testid="theme-toggle"
          className="theme-slider__input"
          aria-label={t.themeSwitchAria}
          aria-checked={dark}
          checked={dark}
          onChange={toggleTheme}
        />
        <span className="theme-slider__track" aria-hidden="true">
          <span className="theme-slider__thumb" />
        </span>
        <MoonIcon size={16} className="theme-slider__icon" />
      </label>
    )
  }

  return (
    <button
      type="button"
      data-testid="theme-toggle"
      className="theme-toggle theme-toggle--icon"
      aria-label={t.themeSwitchAria}
      title={t.themeSwitchAria}
      onClick={toggleTheme}
    >
      <TargetIcon size={18} />
      <span className="sr-only">{target}</span>
    </button>
  )
}
