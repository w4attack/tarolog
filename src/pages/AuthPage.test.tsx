import { describe, it, expect, afterEach, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { LangProvider } from '../i18n/lang'
import { strings } from '../i18n/strings'
import { AuthService, type AuthClient } from '../api/auth'
import { AuthPage } from './AuthPage'

afterEach(cleanup)

function makeClient(overrides: Partial<AuthClient> = {}): AuthClient {
  return {
    signUp: vi.fn().mockResolvedValue({
      data: { user: { id: 'u1' }, session: { user: { id: 'u1' } } },
      error: null,
    }),
    signInWithPassword: vi.fn().mockResolvedValue({
      data: { user: { id: 'u1' }, session: { user: { id: 'u1' } } },
      error: null,
    }),
    signOut: vi.fn().mockResolvedValue({ error: null }),
    getSession: vi.fn().mockResolvedValue({ data: { session: null }, error: null }),
    ...overrides,
  }
}

function renderAuth(auth?: AuthService, redirectTo?: string) {
  return render(
    <MemoryRouter initialEntries={['/auth']}>
      <LangProvider initialLang="ru">
        <Routes>
          <Route path="/" element={<p data-testid="home-arrived">Home</p>} />
          <Route path="/auth" element={<AuthPage auth={auth} redirectTo={redirectTo} />} />
          <Route path="/profile" element={<p data-testid="profile-arrived">Profile</p>} />
        </Routes>
      </LangProvider>
    </MemoryRouter>,
  )
}

describe('auth page (T-952, username login T-962)', () => {
  it('explains that auth is unavailable without a Supabase connection', () => {
    renderAuth()
    expect(screen.getByTestId('auth-unavailable').textContent).toBe(strings.ru.authUnavailable)
    expect((screen.getByTestId('auth-username') as HTMLInputElement).disabled).toBe(true)
    expect((screen.getByTestId('auth-password') as HTMLInputElement).disabled).toBe(true)
    expect((screen.getByTestId('auth-submit') as HTMLButtonElement).disabled).toBe(true)
  })

  it('signs in with username and password and goes to the home page by default', async () => {
    const client = makeClient()
    const auth = new AuthService(client)
    renderAuth(auth)
    fireEvent.change(screen.getByTestId('auth-username'), {
      target: { value: ' tarot_user ' },
    })
    fireEvent.change(screen.getByTestId('auth-password'), {
      target: { value: 'secret123' },
    })
    fireEvent.click(screen.getByTestId('auth-submit'))

    await waitFor(() =>
      expect(client.signInWithPassword).toHaveBeenCalledWith({
        email: 'tarot_user@tarolog.local',
        password: 'secret123',
      }),
    )
    expect(auth.getStatus()).toBe('signedIn')
    expect(await screen.findByTestId('home-arrived')).toBeTruthy()
    expect(screen.queryByTestId('profile-arrived')).toBeNull()
  })

  it('follows the configured redirect target after sign-in', async () => {
    const client = makeClient()
    const auth = new AuthService(client)
    renderAuth(auth, '/profile')
    fireEvent.change(screen.getByTestId('auth-username'), {
      target: { value: 'tarot_user' },
    })
    fireEvent.change(screen.getByTestId('auth-password'), {
      target: { value: 'secret123' },
    })
    fireEvent.click(screen.getByTestId('auth-submit'))
    expect(await screen.findByTestId('profile-arrived')).toBeTruthy()
  })

  it('switches to registration and signs up with the mapped username email', async () => {
    const client = makeClient({
      signUp: vi.fn().mockResolvedValue({ data: { user: { id: 'u1' }, session: null }, error: null }),
    })
    const auth = new AuthService(client)
    renderAuth(auth)
    fireEvent.click(screen.getByTestId('auth-mode-toggle'))
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe(strings.ru.authSignUp)

    fireEvent.change(screen.getByTestId('auth-username'), {
      target: { value: 'new_user' },
    })
    fireEvent.change(screen.getByTestId('auth-password'), {
      target: { value: 'secret123' },
    })
    fireEvent.click(screen.getByTestId('auth-submit'))

    await waitFor(() =>
      expect(client.signUp).toHaveBeenCalledWith({
        email: 'new_user@tarolog.local',
        password: 'secret123',
      }),
    )
    expect(await screen.findByTestId('auth-confirmation')).toBeTruthy()
    expect(screen.queryByTestId('home-arrived')).toBeNull()
  })

  it('rejects an invalid username before calling the client', async () => {
    const client = makeClient()
    const auth = new AuthService(client)
    renderAuth(auth)
    fireEvent.change(screen.getByTestId('auth-username'), {
      target: { value: 'no spaces!' },
    })
    fireEvent.change(screen.getByTestId('auth-password'), {
      target: { value: 'secret123' },
    })
    fireEvent.click(screen.getByTestId('auth-submit'))

    const alert = await screen.findByTestId('auth-error')
    expect(alert.textContent).toBeTruthy()
    expect(client.signInWithPassword).not.toHaveBeenCalled()
  })

  it('shows validation and API errors', async () => {
    const client = makeClient({
      signInWithPassword: vi.fn().mockResolvedValue({
        data: { user: null, session: null },
        error: { message: 'Invalid login credentials' },
      }),
    })
    const auth = new AuthService(client)
    renderAuth(auth)
    fireEvent.change(screen.getByTestId('auth-username'), {
      target: { value: 'user_name' },
    })
    fireEvent.change(screen.getByTestId('auth-password'), {
      target: { value: 'wrongpass' },
    })
    fireEvent.click(screen.getByTestId('auth-submit'))

    const alert = await screen.findByTestId('auth-error')
    expect(alert.textContent).toContain('Invalid login credentials')
  })
})
