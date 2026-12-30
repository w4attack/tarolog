import { describe, it, expect, afterEach, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { LangProvider } from '../i18n/lang'
import { strings } from '../i18n/strings'
import { AuthService, type AuthClient } from '../api/auth'
import { AuthPage } from '../pages/AuthPage'

afterEach(cleanup)

function blockedAuth(): AuthService {
  const client: AuthClient = {
    signUp: vi.fn(),
    signInWithPassword: vi.fn().mockResolvedValue({
      data: { user: { id: 'u1' }, session: { user: { id: 'u1' } } },
      error: null,
    }),
    signOut: vi.fn().mockResolvedValue({ error: null }),
    getSession: vi.fn().mockResolvedValue({ data: { session: null }, error: null }),
  }
  return new AuthService(client, vi.fn().mockResolvedValue(true))
}

describe('auth page blocked account message (AC-11.2)', () => {
  it('shows a readable blocked message and stays on the auth page', async () => {
    const auth = blockedAuth()
    render(
      <MemoryRouter initialEntries={['/auth']}>
        <LangProvider initialLang="ru">
          <Routes>
            <Route path="/auth" element={<AuthPage auth={auth} />} />
            <Route path="/profile" element={<p data-testid="profile-arrived">Profile</p>} />
          </Routes>
        </LangProvider>
      </MemoryRouter>,
    )
    fireEvent.change(screen.getByTestId('auth-username'), { target: { value: 'blocked_user' } })
    fireEvent.change(screen.getByTestId('auth-password'), { target: { value: 'secret123' } })
    fireEvent.click(screen.getByTestId('auth-submit'))

    const alert = await screen.findByTestId('auth-error')
    expect(alert.textContent).toBe(strings.ru.authBlocked)
    expect(screen.queryByTestId('profile-arrived')).toBeNull()
    expect(auth.getStatus()).toBe('signedOut')
  })
})
