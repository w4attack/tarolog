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
import type { LanguageApi } from '../api/language'

export type Lang = 'ru' | 'en'

export const LANG_STORAGE_KEY = 'tarolog.lang'
export const DEFAULT_LANG: Lang = 'ru'

export function parseLang(value: unknown): Lang | null {
  return value === 'ru' || value === 'en' ? value : null
}

/** Stored guest/device choice; default RU for first-time visitors (AC-19.3). */
export function getStoredLang(): Lang {
  try {
    return parseLang(window.localStorage.getItem(LANG_STORAGE_KEY)) ?? DEFAULT_LANG
  } catch {
    return DEFAULT_LANG
  }
}

export function storeLang(lang: Lang): void {
  try {
    window.localStorage.setItem(LANG_STORAGE_KEY, lang)
  } catch {
    // storage unavailable: keep the in-memory choice
  }
}

interface LangValue {
  lang: Lang
  setLang: (lang: Lang) => void
}

const LangContext = createContext<LangValue>({ lang: DEFAULT_LANG, setLang: () => {} })

export function LangProvider({
  children,
  initialLang,
  api,
  signedIn = false,
}: {
  children: ReactNode
  initialLang?: Lang
  api?: LanguageApi
  signedIn?: boolean
}) {
  const [lang, setLangState] = useState<Lang>(() => initialLang ?? getStoredLang())
  const touchedRef = useRef(false)

  useLayoutEffect(() => {
    document.documentElement.lang = lang
  }, [lang])

  useEffect(() => {
    if (!signedIn || !api) return
    let cancelled = false
    api
      .getLanguage()
      .then((result) => {
        if (cancelled || touchedRef.current || result.error) return
        const loaded = parseLang(result.language)
        if (!loaded) return
        setLangState(loaded)
        storeLang(loaded)
      })
      .catch(() => {
        // account read failed: keep the local choice
      })
    return () => {
      cancelled = true
    }
  }, [api, signedIn])

  const setLang = useCallback(
    (next: Lang) => {
      touchedRef.current = true
      setLangState(next)
      storeLang(next)
      if (signedIn && api) {
        api.setLanguage(next).catch(() => {
          // account write failed: local choice still applies
        })
      }
    },
    [api, signedIn],
  )

  return <LangContext.Provider value={{ lang, setLang }}>{children}</LangContext.Provider>
}

export function useLang(): LangValue {
  return useContext(LangContext)
}

export function pick(lang: Lang, ru: string, en: string): string {
  return lang === 'en' ? en : ru
}
