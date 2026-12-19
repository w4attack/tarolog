import { describe, it, expect, vi, afterEach } from 'vitest'
import { render, screen, cleanup } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { LangProvider, type Lang } from '../i18n/lang'
import { AppRoutes } from '../App'
import type { FeatureToggles } from '../api/admin/togglesAdmin'
import type { StarsApi } from '../api/stars'

afterEach(cleanup)

function makeStars(): StarsApi {
  return {
    getBalance: vi.fn(async () => ({ balance: 5 })),
    getLedger: vi.fn(async () => ({ rows: [] })),
    issue: vi.fn(async () => ({ balance: 5 })),
    adjust: vi.fn(async () => ({ balance: 5 })),
  }
}

function renderAt(
  path: string,
  options: {
    features?: Partial<FeatureToggles>
    lang?: Lang
    stars?: StarsApi
    signedIn?: boolean
  } = {},
) {
  const { features, lang = 'ru', stars, signedIn = false } = options
  return render(
    <MemoryRouter initialEntries={[path]}>
      <LangProvider initialLang={lang}>
        <AppRoutes features={features} stars={stars} signedIn={signedIn} />
      </LangProvider>
    </MemoryRouter>,
  )
}

describe('feature toggles in the user app (T-055, AC-14.3)', () => {
  it('keeps consultant and language switcher active by default', () => {
    renderAt('/')
    expect(screen.getByRole('link', { name: 'Консультант' }).getAttribute('href')).toBe(
      '/consultant',
    )
    expect(screen.getByTestId('lang-switcher')).toBeTruthy()
    expect(screen.queryByTestId('nav-consultant-disabled')).toBeNull()
    expect(screen.queryByTestId('lang-switcher-disabled')).toBeNull()
  })

  it('greys the consultant tab with an in-development hint when disabled', () => {
    renderAt('/', { features: { consultant: false } })
    const disabled = screen.getByTestId('nav-consultant-disabled')
    expect(disabled.getAttribute('aria-disabled')).toBe('true')
    expect(disabled.textContent).toContain('Консультант')
    expect(disabled.textContent).toContain('в разработке')
    expect(screen.queryByRole('link', { name: 'Консультант' })).toBeNull()
  })

  it('blocks the /consultant route with a greyed in-development state when disabled', () => {
    renderAt('/consultant', { features: { consultant: false } })
    expect(screen.getByTestId('feature-disabled-consultant')).toBeTruthy()
    expect(screen.getByTestId('feature-disabled-consultant-hint').textContent).toBe(
      'в разработке',
    )
    expect(screen.queryByTestId('consultant')).toBeNull()
  })

  it('renders the consultant route normally when enabled', () => {
    renderAt('/consultant', { features: { consultant: true } })
    expect(screen.getByTestId('consultant')).toBeTruthy()
    expect(screen.queryByTestId('feature-disabled-consultant')).toBeNull()
  })

  it('greys the language switcher when disabled', () => {
    renderAt('/', { features: { language_switcher: false } })
    const disabled = screen.getByTestId('lang-switcher-disabled')
    expect(disabled.getAttribute('aria-disabled')).toBe('true')
    expect(disabled.textContent).toContain('RU')
    expect(disabled.textContent).toContain('в разработке')
    expect(screen.queryByTestId('lang-switcher')).toBeNull()
  })

  it('localizes the disabled hint in EN', () => {
    renderAt('/consultant', { features: { consultant: false }, lang: 'en' })
    expect(screen.getByTestId('feature-disabled-consultant-hint').textContent).toBe(
      'in development',
    )
  })

  it('enables stars spending only when the feature toggle is on (AC-17.3)', async () => {
    renderAt('/profile', {
      features: { stars_spending: false },
      stars: makeStars(),
      signedIn: true,
    })
    const first = screen.getByTestId('stars-spend') as HTMLButtonElement
    expect(first.disabled).toBe(true)
    expect(screen.getByTestId('stars-soon').textContent).toContain('в разработке')
    cleanup()

    renderAt('/profile', {
      features: { stars_spending: true },
      stars: makeStars(),
      signedIn: true,
    })
    const second = screen.getByTestId('stars-spend') as HTMLButtonElement
    expect(second.disabled).toBe(false)
    expect(screen.queryByTestId('stars-soon')).toBeNull()
  })
})
