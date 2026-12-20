import { describe, it, expect, vi, afterEach } from 'vitest'
import { render, screen, cleanup, fireEvent, waitFor, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { LangProvider } from '../i18n/lang'
import { strings } from '../i18n/strings'
import { AppRoutes } from '../App'
import type { ProfileApi } from '../api/profile'

afterEach(cleanup)

function makeProfile(overrides: Partial<ProfileApi> = {}): ProfileApi {
  return {
    getProfile: vi.fn().mockResolvedValue({ profile: { displayName: 'Ann' } }),
    setDisplayName: vi.fn().mockResolvedValue({}),
    ...overrides,
  }
}

function renderProfile(profile: ProfileApi, signedIn = true) {
  return render(
    <MemoryRouter initialEntries={['/profile']}>
      <LangProvider initialLang="ru">
        <AppRoutes profile={profile} signedIn={signedIn} />
      </LangProvider>
    </MemoryRouter>,
  )
}

describe('profile fields (T-921, FR-2)', () => {
  it('shows display name, language, theme, history and favorites links', async () => {
    renderProfile(makeProfile())
    const name = await screen.findByTestId('profile-display-name')
    await waitFor(() => expect(name.textContent).toContain('Ann'))
    expect(screen.getByTestId('profile-language').textContent).toContain('RU')
    expect(screen.getByTestId('profile-theme').textContent).toMatch(/Светлая|Тёмная/)
    const fields = within(screen.getByTestId('profile-fields'))
    expect(fields.getByRole('link', { name: strings.ru.profileHistoryLink })).toBeTruthy()
    expect(fields.getByRole('link', { name: strings.ru.profileFavoritesLink })).toBeTruthy()
  })

  it('shows a sensible placeholder for an empty profile', async () => {
    const profile = makeProfile({
      getProfile: vi.fn().mockResolvedValue({ profile: { displayName: '' } }),
    })
    renderProfile(profile)
    await waitFor(() =>
      expect(screen.getByTestId('profile-display-name').textContent).toContain(
        strings.ru.profileNamePlaceholder,
      ),
    )
  })

  it('saves a trimmed display name and confirms (AC-2.2)', async () => {
    const profile = makeProfile()
    renderProfile(profile)
    const input = await screen.findByTestId('profile-name-input')
    await waitFor(() => expect((input as HTMLInputElement).value).toBe('Ann'))
    fireEvent.change(input, { target: { value: '  Bob  ' } })
    fireEvent.click(screen.getByTestId('profile-name-save'))
    await waitFor(() => expect(profile.setDisplayName).toHaveBeenCalledWith('Bob'))
    expect(await screen.findByTestId('profile-name-saved')).toBeTruthy()
    expect(screen.getByTestId('profile-display-name').textContent).toContain('Bob')
  })

  it('rejects a too-long name locally and surfaces API errors', async () => {
    const profile = makeProfile()
    renderProfile(profile)
    const input = await screen.findByTestId('profile-name-input')
    await waitFor(() => expect((input as HTMLInputElement).value).toBe('Ann'))
    fireEvent.change(input, { target: { value: 'x'.repeat(81) } })
    fireEvent.click(screen.getByTestId('profile-name-save'))
    expect((await screen.findByTestId('profile-error')).textContent).toContain(
      strings.ru.profileNameTooLong,
    )
    expect(profile.setDisplayName).not.toHaveBeenCalled()

    const failing = makeProfile({
      setDisplayName: vi.fn().mockResolvedValue({ error: 'denied' }),
    })
    cleanup()
    renderProfile(failing)
    const input2 = await screen.findByTestId('profile-name-input')
    await waitFor(() => expect((input2 as HTMLInputElement).value).toBe('Ann'))
    fireEvent.click(screen.getByTestId('profile-name-save'))
    await waitFor(() =>
      expect(screen.getByTestId('profile-error').textContent).toContain('denied'),
    )
  })
})
