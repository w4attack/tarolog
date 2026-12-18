import { describe, it, expect, afterEach, beforeEach } from 'vitest'
import { render, screen, fireEvent, cleanup } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { LangProvider } from '../i18n/lang'
import { AppRoutes } from '../App'
import { LANG_SWITCHER_MODE_KEY } from '../i18n/switcherMode'

afterEach(() => {
  cleanup()
  window.localStorage.clear()
})

beforeEach(() => {
  window.localStorage.clear()
})

function renderApp() {
  return render(
    <MemoryRouter initialEntries={['/']}>
      <LangProvider initialLang="ru">
        <AppRoutes />
      </LangProvider>
    </MemoryRouter>,
  )
}

describe('language switcher (T-037)', () => {
  it('menu mode (default): clicking the button opens RU and EN options', async () => {
    renderApp()
    fireEvent.click(await screen.findByTestId('lang-switcher'))
    expect(screen.getByTestId('lang-menu')).toBeTruthy()
    expect(screen.getByTestId('lang-option-ru')).toBeTruthy()
    expect(screen.getByTestId('lang-option-en')).toBeTruthy()
  })

  it('menu mode: picking EN switches the language and closes the menu', async () => {
    renderApp()
    fireEvent.click(await screen.findByTestId('lang-switcher'))
    fireEvent.click(screen.getByTestId('lang-option-en'))
    expect(screen.queryByTestId('lang-menu')).toBeNull()
    expect(screen.getByRole('link', { name: 'History' })).toBeTruthy()
  })

  it('menu mode: clicking outside closes the menu', async () => {
    renderApp()
    fireEvent.click(await screen.findByTestId('lang-switcher'))
    expect(screen.getByTestId('lang-menu')).toBeTruthy()
    fireEvent.mouseDown(document.body)
    expect(screen.queryByTestId('lang-menu')).toBeNull()
  })

  it('menu mode: choosing the current language keeps the UI and closes the menu', async () => {
    renderApp()
    fireEvent.click(await screen.findByTestId('lang-switcher'))
    fireEvent.click(screen.getByTestId('lang-option-ru'))
    expect(screen.queryByTestId('lang-menu')).toBeNull()
    expect(screen.getByRole('link', { name: 'История' })).toBeTruthy()
  })

  it('toggle mode (stored): one click switches the language without a menu', async () => {
    window.localStorage.setItem(LANG_SWITCHER_MODE_KEY, 'toggle')
    renderApp()
    fireEvent.click(await screen.findByRole('button', { name: 'EN' }))
    expect(screen.queryByTestId('lang-menu')).toBeNull()
    expect(screen.getByRole('link', { name: 'History' })).toBeTruthy()
  })

  it('toggle mode: the button shows the language it switches to', async () => {
    window.localStorage.setItem(LANG_SWITCHER_MODE_KEY, 'toggle')
    renderApp()
    expect(await screen.findByRole('button', { name: 'EN' })).toBeTruthy()
  })
})
