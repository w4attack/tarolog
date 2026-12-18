import { createContext, useContext, useState, type ReactNode } from 'react'

export type Lang = 'ru' | 'en'

interface LangValue {
  lang: Lang
  setLang: (lang: Lang) => void
}

const LangContext = createContext<LangValue>({ lang: 'ru', setLang: () => {} })

export function LangProvider({ children, initialLang = 'ru' }: { children: ReactNode; initialLang?: Lang }) {
  const [lang, setLang] = useState<Lang>(initialLang)
  return <LangContext.Provider value={{ lang, setLang }}>{children}</LangContext.Provider>
}

export function useLang(): LangValue {
  return useContext(LangContext)
}

export function pick(lang: Lang, ru: string, en: string): string {
  return lang === 'en' ? en : ru
}
