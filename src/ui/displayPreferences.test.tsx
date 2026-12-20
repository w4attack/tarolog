import { describe, it, expect, afterEach, beforeEach } from 'vitest'
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { LangProvider } from '../i18n/lang'
import { strings } from '../i18n/strings'
import { AppRoutes } from '../App'
import {
  FAVORITES_ICON_MODE_KEY,
  THEME_CONTROL_MODE_KEY,
  getFavoritesIconMode,
  getThemeControlMode,
  setFavoritesIconMode,
  setThemeControlMode,
} from './displayPrefs'

beforeEach(() => window.localStorage.clear())
afterEach(() => {
  cleanup()
  window.localStorage.clear()
})

function renderAt(path = '/') {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <LangProvider initialLang="ru">
        <AppRoutes />
      </LangProvider>
    </MemoryRouter>,
  )
}

describe('theme control and favorites icon preferences', () => {
  it('defaults to icon theme control and heart favorites icon', () => {
    expect(getThemeControlMode()).toBe('icon')
    expect(getFavoritesIconMode()).toBe('heart')
  })

  it('persists valid values and ignores invalid ones', () => {
    setThemeControlMode('slider')
    setFavoritesIconMode('bookmark')
    expect(window.localStorage.getItem(THEME_CONTROL_MODE_KEY)).toBe('slider')
    expect(window.localStorage.getItem(FAVORITES_ICON_MODE_KEY)).toBe('bookmark')

    window.localStorage.setItem(THEME_CONTROL_MODE_KEY, 'unknown')
    window.localStorage.setItem(FAVORITES_ICON_MODE_KEY, 'unknown')
    expect(getThemeControlMode()).toBe('icon')
    expect(getFavoritesIconMode()).toBe('heart')
  })

  it('renders the default theme control as an icon button while keeping its label', () => {
    renderAt()
    const toggle = screen.getByTestId('theme-toggle')
    expect(toggle.querySelector('svg')).toBeTruthy()
    expect(toggle.textContent).toBe(strings.ru.themeDark)
    fireEvent.click(toggle)
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark')
  })

  it('switches the theme control to words and slider variants live', () => {
    renderAt()
    act(() => setThemeControlMode('words'))
    let toggle = screen.getByTestId('theme-toggle')
    expect(toggle.querySelector('svg')).toBeNull()
    expect(toggle.textContent).toBe(strings.ru.themeDark)

    act(() => setThemeControlMode('slider'))
    toggle = screen.getByTestId('theme-toggle')
    expect(toggle.getAttribute('role')).toBe('switch')
    expect(toggle.getAttribute('aria-checked')).toBe('false')
    fireEvent.click(toggle)
    expect(toggle.getAttribute('aria-checked')).toBe('true')
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark')
  })

  it('switches the favorites icon in the header live', () => {
    renderAt()
    const header = screen.getByTestId('site-header')
    const favLink = within(header).getByRole('link', { name: strings.ru.favTitle })
    expect(favLink.querySelector('[data-icon="heart"]')).toBeTruthy()

    act(() => setFavoritesIconMode('bookmark'))
    expect(favLink.querySelector('[data-icon="bookmark"]')).toBeTruthy()
    expect(favLink.querySelector('[data-icon="heart"]')).toBeNull()
  })

  it('shows an auth entry link for guests in the header', () => {
    renderAt()
    const authLink = within(screen.getByTestId('site-header')).getByRole('link', {
      name: strings.ru.authSignIn,
    })
    expect(authLink.getAttribute('href')).toBe('/auth')
  })
})
