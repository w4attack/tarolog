import { describe, it, expect, afterEach, beforeEach } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { LangProvider } from '../../i18n/lang'
import TogglesPage from './TogglesPage'
import { FAVORITES_ICON_MODE_KEY, THEME_CONTROL_MODE_KEY } from '../../ui/displayPrefs'

beforeEach(() => window.localStorage.clear())
afterEach(() => {
  cleanup()
  window.localStorage.clear()
})

function renderPage(currentRole: 'owner' | 'user' = 'owner') {
  return render(
    <MemoryRouter>
      <LangProvider initialLang="ru">
        <TogglesPage currentRole={currentRole} />
      </LangProvider>
    </MemoryRouter>,
  )
}

describe('admin theme control and favorites icon settings', () => {
  it('lets the owner choose the theme control variant and favorites icon', () => {
    renderPage()
    const themeControl = screen.getByTestId('toggles-theme-control') as HTMLSelectElement
    expect(themeControl.value).toBe('icon')
    fireEvent.change(themeControl, { target: { value: 'slider' } })
    expect(themeControl.value).toBe('slider')
    expect(window.localStorage.getItem(THEME_CONTROL_MODE_KEY)).toBe('slider')

    const favoritesIcon = screen.getByTestId('toggles-favorites-icon') as HTMLSelectElement
    expect(favoritesIcon.value).toBe('heart')
    fireEvent.change(favoritesIcon, { target: { value: 'bookmark' } })
    expect(favoritesIcon.value).toBe('bookmark')
    expect(window.localStorage.getItem(FAVORITES_ICON_MODE_KEY)).toBe('bookmark')
  })

  it('disables the new settings for non-managing roles', () => {
    renderPage('user')
    expect((screen.getByTestId('toggles-theme-control') as HTMLSelectElement).disabled).toBe(true)
    expect((screen.getByTestId('toggles-favorites-icon') as HTMLSelectElement).disabled).toBe(true)
  })
})
