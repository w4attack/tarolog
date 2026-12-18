export type LangSwitcherMode = 'menu' | 'toggle'

export const LANG_SWITCHER_MODE_KEY = 'tarolog.langSwitcherMode'

/** Read the language-switcher mode; unknown/missing values mean the default menu. */
export function getLangSwitcherMode(): LangSwitcherMode {
  try {
    return window.localStorage.getItem(LANG_SWITCHER_MODE_KEY) === 'toggle' ? 'toggle' : 'menu'
  } catch {
    return 'menu'
  }
}

export function setLangSwitcherMode(mode: LangSwitcherMode): void {
  try {
    window.localStorage.setItem(LANG_SWITCHER_MODE_KEY, mode)
  } catch {
    // storage unavailable: keep the default mode
  }
}
