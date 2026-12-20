import { describe, it, expect, afterEach, beforeEach } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { LangProvider } from '../../i18n/lang'
import { strings } from '../../i18n/strings'
import TogglesPage from './TogglesPage'
import {
  HOME_LABEL_MODE_KEY,
  READING_REVEAL_MODE_KEY,
} from '../../ui/displayPrefs'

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

describe('admin display settings (T-951)', () => {
  it('lets the owner change the Home button label', () => {
    renderPage()
    const select = screen.getByTestId('toggles-home-label') as HTMLSelectElement
    expect(select.value).toBe('home')
    fireEvent.change(select, { target: { value: 'brand' } })
    expect(select.value).toBe('brand')
    expect(window.localStorage.getItem(HOME_LABEL_MODE_KEY)).toBe('brand')
  })

  it('lets the owner choose all-at-once or one-by-one card reveal', () => {
    renderPage()
    const select = screen.getByTestId('toggles-reveal-mode') as HTMLSelectElement
    expect(select.value).toBe('all')
    fireEvent.change(select, { target: { value: 'step' } })
    expect(select.value).toBe('step')
    expect(window.localStorage.getItem(READING_REVEAL_MODE_KEY)).toBe('step')
  })

  it('disables display settings for non-managing roles and explains why', () => {
    renderPage('user')
    expect((screen.getByTestId('toggles-home-label') as HTMLSelectElement).disabled).toBe(true)
    expect((screen.getByTestId('toggles-reveal-mode') as HTMLSelectElement).disabled).toBe(true)
    expect(screen.getByTestId('toggles-display-forbidden').textContent).toBe(
      strings.ru.adminDisplayForbidden,
    )
  })
})
