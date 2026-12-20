import { useEffect, useRef, useState } from 'react'
import { useLang, type Lang } from '../i18n/lang'
import { strings } from '../i18n/strings'
import { getLangSwitcherMode } from '../i18n/switcherMode'

export function LangSwitcher() {
  const { lang, setLang } = useLang()
  const t = strings[lang]
  const [mode] = useState(() => getLangSwitcherMode())
  const [open, setOpen] = useState(false)
  const rootRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const onPointerDown = (event: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) setOpen(false)
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false)
    }
    document.addEventListener('mousedown', onPointerDown)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('mousedown', onPointerDown)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [open])

  const next: Lang = lang === 'ru' ? 'en' : 'ru'

  if (mode === 'toggle') {
    return (
      <button
        type="button"
        className="lang-toggle"
        aria-label={next.toUpperCase()}
        onClick={() => setLang(next)}
      >
        {next.toUpperCase()}
      </button>
    )
  }

  return (
    <div ref={rootRef} className="lang-switcher">
      <button
        type="button"
        data-testid="lang-switcher"
        aria-label={t.langSwitchAria}
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
      >
        {lang.toUpperCase()} ▾
      </button>
      {open && (
        <div data-testid="lang-menu" role="menu" className="lang-menu">
          <button
            type="button"
            role="menuitem"
            data-testid="lang-option-ru"
            onClick={() => {
              setLang('ru')
              setOpen(false)
            }}
          >
            RU
          </button>
          <button
            type="button"
            role="menuitem"
            data-testid="lang-option-en"
            onClick={() => {
              setLang('en')
              setOpen(false)
            }}
          >
            EN
          </button>
        </div>
      )}
    </div>
  )
}
