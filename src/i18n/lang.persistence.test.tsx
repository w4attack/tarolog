import { describe, it, expect, vi, afterEach } from 'vitest'
import { render, screen, fireEvent, waitFor, cleanup } from '@testing-library/react'
import {
  LangProvider,
  LANG_STORAGE_KEY,
  getStoredLang,
  storeLang,
  parseLang,
  useLang,
} from './lang'
import type { LanguageApi } from '../api/language'

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
  window.localStorage.clear()
  document.documentElement.lang = 'ru'
})

function Probe() {
  const { lang, setLang } = useLang()
  return (
    <>
      <span data-testid="lang">{lang}</span>
      <button type="button" onClick={() => setLang('en')}>
        en
      </button>
    </>
  )
}

describe('language persistence (T-061, AC-19.2/19.3)', () => {
  it('defaults to RU for a guest with no stored choice', () => {
    expect(getStoredLang()).toBe('ru')
    render(
      <LangProvider>
        <Probe />
      </LangProvider>,
    )
    expect(screen.getByTestId('lang').textContent).toBe('ru')
  })

  it('reads and parses a stored choice, ignoring unknown values', () => {
    expect(parseLang('en')).toBe('en')
    expect(parseLang('de')).toBeNull()
    window.localStorage.setItem(LANG_STORAGE_KEY, 'en')
    expect(getStoredLang()).toBe('en')
    window.localStorage.setItem(LANG_STORAGE_KEY, 'de')
    expect(getStoredLang()).toBe('ru')
  })

  it('persists a switch and updates the document language instantly', () => {
    render(
      <LangProvider>
        <Probe />
      </LangProvider>,
    )
    fireEvent.click(screen.getByRole('button', { name: 'en' }))
    expect(screen.getByTestId('lang').textContent).toBe('en')
    expect(window.localStorage.getItem(LANG_STORAGE_KEY)).toBe('en')
    expect(document.documentElement.lang).toBe('en')
  })

  it('keeps the in-memory choice when storage access throws', () => {
    vi.spyOn(window.localStorage, 'getItem').mockImplementation(() => {
      throw new Error('storage unavailable')
    })
    expect(getStoredLang()).toBe('ru')
    vi.restoreAllMocks()

    vi.spyOn(window.localStorage, 'setItem').mockImplementation(() => {
      throw new Error('quota exceeded')
    })
    expect(() => storeLang('en')).not.toThrow()
  })

  it('loads the saved account language for a signed-in user', async () => {
    const api: LanguageApi = {
      getLanguage: vi.fn().mockResolvedValue({ language: 'en' }),
      setLanguage: vi.fn().mockResolvedValue({}),
    }
    render(
      <LangProvider api={api} signedIn>
        <Probe />
      </LangProvider>,
    )
    await waitFor(() => expect(screen.getByTestId('lang').textContent).toBe('en'))
    expect(window.localStorage.getItem(LANG_STORAGE_KEY)).toBe('en')
  })

  it('ignores an account read error or an unknown stored language', async () => {
    const failing: LanguageApi = {
      getLanguage: vi.fn().mockResolvedValue({ error: 'rls denied' }),
      setLanguage: vi.fn().mockResolvedValue({}),
    }
    render(
      <LangProvider api={failing} signedIn initialLang="ru">
        <Probe />
      </LangProvider>,
    )
    await waitFor(() => expect(failing.getLanguage).toHaveBeenCalled())
    expect(screen.getByTestId('lang').textContent).toBe('ru')

    const unknown: LanguageApi = {
      getLanguage: vi.fn().mockResolvedValue({ language: 'de' as never }),
      setLanguage: vi.fn().mockResolvedValue({}),
    }
    cleanup()
    render(
      <LangProvider api={unknown} signedIn initialLang="ru">
        <Probe />
      </LangProvider>,
    )
    await waitFor(() => expect(unknown.getLanguage).toHaveBeenCalled())
    expect(screen.getByTestId('lang').textContent).toBe('ru')
  })

  it('saves a switch to the account and survives a rejected write', async () => {
    const api: LanguageApi = {
      getLanguage: vi.fn().mockResolvedValue({}),
      setLanguage: vi.fn().mockRejectedValue(new Error('offline')),
    }
    render(
      <LangProvider api={api} signedIn>
        <Probe />
      </LangProvider>,
    )
    fireEvent.click(screen.getByRole('button', { name: 'en' }))
    expect(api.setLanguage).toHaveBeenCalledWith('en')
    await waitFor(() => expect(screen.getByTestId('lang').textContent).toBe('en'))
  })

  it('does not let a late account read overwrite a user switch', async () => {
    let resolveRead: (value: { language: 'ru' }) => void = () => {}
    const pending = new Promise<{ language: 'ru' }>((resolve) => {
      resolveRead = resolve
    })
    const api: LanguageApi = {
      getLanguage: vi.fn().mockReturnValue(pending),
      setLanguage: vi.fn().mockResolvedValue({}),
    }
    render(
      <LangProvider api={api} signedIn initialLang="ru">
        <Probe />
      </LangProvider>,
    )
    fireEvent.click(screen.getByRole('button', { name: 'en' }))
    resolveRead({ language: 'ru' })
    await waitFor(() => expect(api.getLanguage).toHaveBeenCalled())
    await Promise.resolve()
    expect(screen.getByTestId('lang').textContent).toBe('en')
  })
})
