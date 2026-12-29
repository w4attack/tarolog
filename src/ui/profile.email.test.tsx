import { describe, it, expect, afterEach } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { LangProvider } from '../i18n/lang'
import { AppRoutes } from '../App'

afterEach(cleanup)

function renderProfile(lang: 'ru' | 'en') {
  return render(
    <MemoryRouter initialEntries={['/profile']}>
      <LangProvider initialLang={lang}>
        <AppRoutes signedIn />
      </LangProvider>
    </MemoryRouter>,
  )
}

describe('profile email linking placeholder', () => {
  it('shows email linking as in development in Russian', () => {
    renderProfile('ru')
    expect(screen.getByText('Email')).toBeTruthy()
    expect(screen.getByTestId('profile-email').textContent).toContain('в разработке')
  })

  it('shows email linking as in development in English', () => {
    renderProfile('en')
    expect(screen.getByText('Email')).toBeTruthy()
    expect(screen.getByTestId('profile-email').textContent).toContain('in development')
  })
})
