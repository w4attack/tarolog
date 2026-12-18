import { useLang } from '../i18n/lang'
import { strings } from '../i18n/strings'
import { useTheme } from '../theme/ThemeProvider'

export function ThemeToggle() {
  const { lang } = useLang()
  const { theme, toggleTheme } = useTheme()
  const t = strings[lang]
  const target = theme === 'dark' ? t.themeLight : t.themeDark

  return (
    <button
      type="button"
      data-testid="theme-toggle"
      aria-label={t.themeSwitchAria}
      title={t.themeSwitchAria}
      onClick={toggleTheme}
    >
      {target}
    </button>
  )
}
