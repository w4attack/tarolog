import { describe, it, expect, afterEach, beforeEach } from 'vitest'
import { act, cleanup, render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { LangProvider } from '../i18n/lang'
import { AppRoutes } from '../App'
import { setHomeLabelMode } from './displayPrefs'

beforeEach(() => window.localStorage.clear())
afterEach(() => {
  cleanup()
  window.localStorage.clear()
})

function renderAt(path = '/', signedIn = false) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <LangProvider initialLang="ru">
        <AppRoutes signedIn={signedIn} />
      </LangProvider>
    </MemoryRouter>,
  )
}

describe('site header and navigation (T-950)', () => {
  it('shows the Home label, language, favorites and profile links in the sticky header', () => {
    renderAt()
    const header = screen.getByTestId('site-header')
    expect(header.className).toContain('site-header')
    const home = within(header).getByTestId('home-link')
    expect(home.textContent).toBe('Главная')
    expect(home.getAttribute('href')).toBe('/')
    expect(within(header).getByRole('link', { name: 'Избранное' }).getAttribute('href')).toBe(
      '/favorites',
    )
    expect(within(header).getByRole('link', { name: 'Профиль' }).getAttribute('href')).toBe(
      '/profile',
    )
    expect(within(header).getByTestId('lang-switcher')).toBeTruthy()
  })

  it('marks History as in development while keeping the route reachable', () => {
    renderAt()
    const history = screen.getByTestId('nav-history')
    expect(history.getAttribute('href')).toBe('/history')
    expect(history.textContent).toContain('в разработке')
    expect(screen.getByRole('link', { name: 'История' })).toBeTruthy()
  })

  it('switches the Home button label to the brand name from admin settings', () => {
    renderAt()
    expect(screen.getByTestId('home-link').textContent).toBe('Главная')
    act(() => setHomeLabelMode('brand'))
    expect(screen.getByTestId('home-link').textContent).toBe('Таролог')
  })

  it('renders the Consultant as a floating bubble outside the header', () => {
    renderAt()
    const bubble = screen.getByTestId('consultant-bubble')
    expect(bubble.getAttribute('href')).toBe('/consultant')
    expect(within(screen.getByTestId('site-header')).queryByTestId('consultant-bubble')).toBeNull()
  })

  it('shows a clear back-home link for guests on History and Favorites', () => {
    renderAt('/history')
    expect(screen.getByRole('link', { name: 'На главную' }).getAttribute('href')).toBe('/')
    cleanup()
    renderAt('/favorites')
    expect(screen.getByRole('link', { name: 'На главную' }).getAttribute('href')).toBe('/')
  })
})
