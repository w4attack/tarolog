import { describe, it, expect, afterEach, beforeEach, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { LangProvider, type Lang } from '../../i18n/lang'
import { strings } from '../../i18n/strings'
import {
  LANG_SWITCHER_MODE_KEY,
  getLangSwitcherMode,
  setLangSwitcherMode,
} from '../../i18n/switcherMode'
import {
  DEFAULT_FEATURES,
  type FeatureToggles,
  type GetTogglesResult,
  type SaveTogglesResult,
  type TogglesAdminApi,
} from '../../api/admin/togglesAdmin'
import type { Role } from '../../api/roles'
import TogglesPage from './TogglesPage'

beforeEach(() => {
  window.localStorage.clear()
})

afterEach(() => {
  cleanup()
  window.localStorage.clear()
})

function toggles(overrides: Partial<FeatureToggles> = {}): FeatureToggles {
  return { ...DEFAULT_FEATURES, ...overrides }
}

function makeApi(
  overrides: {
    getToggles?: TogglesAdminApi['getToggles']
    saveToggles?: TogglesAdminApi['saveToggles']
  } = {},
) {
  const getToggles =
    overrides.getToggles ?? vi.fn(async (): Promise<GetTogglesResult> => ({ toggles: toggles() }))
  const saveToggles =
    overrides.saveToggles ??
    vi.fn(async (): Promise<SaveTogglesResult> => ({ ok: true as const }))
  const api: TogglesAdminApi = { getToggles, saveToggles }
  return { api, getToggles, saveToggles }
}

function renderPage(
  node: React.ReactNode,
  lang: Lang = 'ru',
) {
  return render(
    <MemoryRouter>
      <LangProvider initialLang={lang}>{node}</LangProvider>
    </MemoryRouter>,
  )
}

describe('TogglesPage states (T-055)', () => {
  it('renders safely without an api and shows a localized unavailable message', () => {
    renderPage(<TogglesPage currentRole="owner" />)
    expect(screen.getByTestId('toggles-page')).toBeTruthy()
    expect(screen.getByTestId('toggles-unavailable').textContent).toBe(
      strings.ru.adminTogglesUnavailable,
    )
    expect(screen.queryByTestId('toggles-save')).toBeNull()
    expect(screen.queryByTestId('toggles-list')).toBeNull()
  })

  it('shows a loading state while toggles are loading', () => {
    const pending = new Promise<GetTogglesResult>(() => {})
    const { api } = makeApi({ getToggles: vi.fn(() => pending) })
    renderPage(<TogglesPage api={api} currentRole="admin" />)
    expect(screen.getByTestId('toggles-page')).toBeTruthy()
    expect(screen.getByTestId('toggles-loading').textContent).toBe(strings.ru.adminTogglesLoading)
    expect(screen.queryByTestId('toggles-list')).toBeNull()
  })

  it('shows an error state when getToggles returns an error', async () => {
    const { api } = makeApi({
      getToggles: vi.fn(async () => ({ error: 'db-down' })),
    })
    renderPage(<TogglesPage api={api} currentRole="admin" />)
    expect(await screen.findByTestId('toggles-error')).toBeTruthy()
    expect(screen.getByTestId('toggles-error').textContent).toBe(strings.ru.adminTogglesError)
    expect(screen.queryByTestId('toggles-save')).toBeNull()
  })

  it('shows an error state when getToggles rejects', async () => {
    const { api } = makeApi({
      getToggles: vi.fn(async () => {
        throw new Error('network')
      }),
    })
    renderPage(<TogglesPage api={api} currentRole="owner" />)
    expect(await screen.findByTestId('toggles-error')).toBeTruthy()
    expect(screen.queryByTestId('toggles-list')).toBeNull()
  })

  it('shows a localized empty state when no known features are returned', async () => {
    const { api } = makeApi({
      getToggles: vi.fn(async () => ({
        toggles: { unknown_feature: true } as unknown as FeatureToggles,
      })),
    })
    renderPage(<TogglesPage api={api} currentRole="owner" />)
    expect(await screen.findByTestId('toggles-empty')).toBeTruthy()
    expect(screen.getByTestId('toggles-empty').textContent).toBe(strings.ru.adminTogglesEmpty)
    expect(screen.queryByTestId('toggles-save')).toBeNull()
  })
})

describe('TogglesPage feature list (T-055, FR-14)', () => {
  it('renders all known toggles with localized names, hints and stored values', async () => {
    const { api } = makeApi({
      getToggles: vi.fn(async () => ({
        toggles: toggles({
          stars_spending: true,
          subscription_charging: false,
          consultant: true,
          language_switcher: false,
        }),
      })),
    })
    renderPage(<TogglesPage api={api} currentRole="admin" />)

    expect(await screen.findByTestId('toggles-list')).toBeTruthy()
    expect(screen.getByText(strings.ru.adminTogglesTitle)).toBeTruthy()

    const cases: Array<[string, string, boolean]> = [
      ['stars_spending', strings.ru.adminTogglesStarsSpending, true],
      ['subscription_charging', strings.ru.adminTogglesSubscriptionCharging, false],
      ['consultant', strings.ru.adminTogglesConsultant, true],
      ['language_switcher', strings.ru.adminTogglesLanguageSwitcher, false],
    ]
    for (const [key, name, checked] of cases) {
      const box = screen.getByLabelText(name) as HTMLInputElement
      expect(box.type).toBe('checkbox')
      expect(box.checked).toBe(checked)
      expect(screen.getByTestId(`toggle-${key}`)).toBe(box)
    }
    expect(screen.getByText(strings.ru.adminTogglesStarsSpendingHint)).toBeTruthy()
    expect(screen.getByText(strings.ru.adminTogglesSubscriptionChargingHint)).toBeTruthy()
    expect(screen.getByText(strings.ru.adminTogglesConsultantHint)).toBeTruthy()
    expect(screen.getByText(strings.ru.adminTogglesLanguageSwitcherHint)).toBeTruthy()
  })

  it('fills missing keys from defaults and accepts booleans', async () => {
    const { api } = makeApi({
      getToggles: vi.fn(async () => ({
        toggles: { stars_spending: true } as Partial<FeatureToggles> as FeatureToggles,
      })),
    })
    renderPage(<TogglesPage api={api} currentRole="owner" />)
    await screen.findByTestId('toggles-list')
    expect((screen.getByTestId('toggle-stars_spending') as HTMLInputElement).checked).toBe(true)
    expect((screen.getByTestId('toggle-consultant') as HTMLInputElement).checked).toBe(true)
    expect(
      (screen.getByTestId('toggle-subscription_charging') as HTMLInputElement).checked,
    ).toBe(false)
    expect((screen.getByTestId('toggle-language_switcher') as HTMLInputElement).checked).toBe(true)
  })

  it('sends only changed keys with the current role on save and confirms', async () => {
    const { api, saveToggles } = makeApi({
      getToggles: vi.fn(async () => ({
        toggles: toggles({
          stars_spending: false,
          subscription_charging: false,
          consultant: true,
          language_switcher: true,
        }),
      })),
    })
    renderPage(<TogglesPage api={api} currentRole="admin" />)
    await screen.findByTestId('toggles-list')

    fireEvent.click(screen.getByTestId('toggle-stars_spending'))
    fireEvent.click(screen.getByTestId('toggle-consultant'))
    fireEvent.click(screen.getByTestId('toggles-save'))

    expect(await screen.findByTestId('toggles-saved')).toBeTruthy()
    expect(screen.getByTestId('toggles-saved').textContent).toBe(strings.ru.adminTogglesSaved)
    expect(saveToggles).toHaveBeenCalledTimes(1)
    expect(saveToggles).toHaveBeenCalledWith(
      { stars_spending: true, consultant: false },
      'admin',
    )

    fireEvent.click(screen.getByTestId('toggle-language_switcher'))
    fireEvent.click(screen.getByTestId('toggles-save'))

    await waitFor(() => expect(saveToggles).toHaveBeenCalledTimes(2))
    expect(saveToggles).toHaveBeenLastCalledWith({ language_switcher: false }, 'admin')
  })

  it('passes the current role through on save (owner)', async () => {
    const { api, saveToggles } = makeApi()
    renderPage(<TogglesPage api={api} currentRole="owner" />)
    await screen.findByTestId('toggles-list')
    fireEvent.click(screen.getByTestId('toggle-stars_spending'))
    fireEvent.click(screen.getByTestId('toggles-save'))
    await screen.findByTestId('toggles-saved')
    expect(saveToggles).toHaveBeenCalledWith({ stars_spending: true }, 'owner')
  })

  it.each([
    ['forbidden', 'adminTogglesForbidden'],
    ['invalid-input', 'adminTogglesInvalid'],
    ['unknown-feature', 'adminTogglesInvalid'],
    ['invalid-value', 'adminTogglesInvalid'],
    ['write denied', 'adminTogglesSaveError'],
    ['save-failed', 'adminTogglesSaveError'],
  ] as const)('maps save error code %s to the localized message', async (code, key) => {
    const { api } = makeApi({
      saveToggles: vi.fn(async () => ({ ok: false as const, error: code })),
    })
    renderPage(<TogglesPage api={api} currentRole="moderator" />)
    await screen.findByTestId('toggles-list')
    fireEvent.click(screen.getByTestId('toggles-save'))
    const alert = await screen.findByTestId('toggles-save-error')
    expect(alert.getAttribute('role')).toBe('alert')
    expect(alert.textContent).toBe(strings.ru[key])
    expect(screen.queryByTestId('toggles-saved')).toBeNull()
  })

  it('shows a generic save error when saveToggles rejects', async () => {
    const { api } = makeApi({
      saveToggles: vi.fn(async () => {
        throw new Error('network')
      }),
    })
    renderPage(<TogglesPage api={api} currentRole="admin" />)
    await screen.findByTestId('toggles-list')
    fireEvent.click(screen.getByTestId('toggles-save'))
    expect((await screen.findByTestId('toggles-save-error')).textContent).toBe(
      strings.ru.adminTogglesSaveError,
    )
  })

  it('guards against double submit while a save is pending', async () => {
    let resolveSave: (value: SaveTogglesResult) => void = () => {}
    const pendingSave = new Promise<SaveTogglesResult>((resolve) => {
      resolveSave = resolve
    })
    const { api, saveToggles } = makeApi({
      saveToggles: vi.fn(() => pendingSave),
    })
    renderPage(<TogglesPage api={api} currentRole="admin" />)
    await screen.findByTestId('toggles-list')

    const button = screen.getByTestId('toggles-save') as HTMLButtonElement
    fireEvent.click(button)
    fireEvent.click(button)

    await waitFor(() => expect(saveToggles).toHaveBeenCalledTimes(1))
    const saving = screen.getByTestId('toggles-save') as HTMLButtonElement
    expect(saving.disabled).toBe(true)
    expect(saving.textContent).toBe(strings.ru.adminTogglesSaving)
    expect((screen.getByTestId('toggle-stars_spending') as HTMLInputElement).disabled).toBe(true)
    fireEvent.click(saving)
    expect(saveToggles).toHaveBeenCalledTimes(1)

    resolveSave({ ok: true })
    expect(await screen.findByTestId('toggles-saved')).toBeTruthy()
    const done = screen.getByTestId('toggles-save') as HTMLButtonElement
    expect(done.disabled).toBe(false)
    expect(done.textContent).toBe(strings.ru.adminTogglesSave)
  })
})

describe('TogglesPage language switcher mode (T-055, FR-19)', () => {
  it('shows the stored mode and persists changes for owner/admin', async () => {
    setLangSwitcherMode('toggle')
    const { api } = makeApi()
    renderPage(<TogglesPage api={api} currentRole="owner" />)
    await screen.findByTestId('toggles-list')

    const select = screen.getByLabelText(
      strings.ru.adminTogglesSwitcherMode,
    ) as HTMLSelectElement
    expect(select.value).toBe('toggle')
    expect(select.disabled).toBe(false)
    expect(screen.getByTestId('toggles-switcher-current').textContent).toContain(
      strings.ru.adminTogglesSwitcherToggle,
    )

    fireEvent.change(select, { target: { value: 'menu' } })
    expect(select.value).toBe('menu')
    expect(getLangSwitcherMode()).toBe('menu')
    expect(window.localStorage.getItem(LANG_SWITCHER_MODE_KEY)).toBe('menu')
    expect(screen.getByTestId('toggles-switcher-current').textContent).toContain(
      strings.ru.adminTogglesSwitcherMenu,
    )

    fireEvent.change(select, { target: { value: 'toggle' } })
    expect(getLangSwitcherMode()).toBe('toggle')
    expect(window.localStorage.getItem(LANG_SWITCHER_MODE_KEY)).toBe('toggle')
    expect(screen.getByTestId('toggles-switcher-current').textContent).toContain(
      strings.ru.adminTogglesSwitcherToggle,
    )
  })

  it('allows admin to change the switcher mode', async () => {
    const { api } = makeApi()
    renderPage(<TogglesPage api={api} currentRole="admin" />)
    await screen.findByTestId('toggles-list')
    const select = screen.getByLabelText(strings.ru.adminTogglesSwitcherMode) as HTMLSelectElement
    expect(select.disabled).toBe(false)
    fireEvent.change(select, { target: { value: 'toggle' } })
    expect(getLangSwitcherMode()).toBe('toggle')
  })

  it.each<[string, Role | null | undefined]>([
    ['moderator', 'moderator'],
    ['support', 'support'],
    ['user', 'user'],
    ['guest', null],
    ['undefined role', undefined],
  ])('disables the switcher mode setting for %s and never persists changes', async (_label, role) => {
    const { api } = makeApi()
    renderPage(<TogglesPage api={api} currentRole={role} />)
    await screen.findByTestId('toggles-list')

    const select = screen.getByLabelText(
      strings.ru.adminTogglesSwitcherMode,
    ) as HTMLSelectElement
    expect(select.disabled).toBe(true)
    expect(select.value).toBe('menu')
    expect(screen.getByTestId('toggles-switcher-forbidden').textContent).toBe(
      strings.ru.adminTogglesSwitcherForbidden,
    )

    fireEvent.change(select, { target: { value: 'toggle' } })
    expect(select.value).toBe('menu')
    expect(getLangSwitcherMode()).toBe('menu')
    expect(window.localStorage.getItem(LANG_SWITCHER_MODE_KEY)).toBeNull()
  })

  it('keeps the local switcher setting available for owner even without an api', () => {
    renderPage(<TogglesPage currentRole="owner" />)
    const select = screen.getByLabelText(
      strings.ru.adminTogglesSwitcherMode,
    ) as HTMLSelectElement
    expect(select.disabled).toBe(false)
    fireEvent.change(select, { target: { value: 'toggle' } })
    expect(getLangSwitcherMode()).toBe('toggle')
  })
})

describe('TogglesPage localization (T-055)', () => {
  it('renders Russian UI without missing strings', async () => {
    const { api } = makeApi()
    renderPage(<TogglesPage api={api} currentRole="admin" />, 'ru')
    await screen.findByTestId('toggles-list')
    expect(screen.getByText(strings.ru.adminTogglesTitle)).toBeTruthy()
    expect(screen.getByTestId('toggles-save').textContent).toBe(strings.ru.adminTogglesSave)
    expect(screen.getByText(strings.ru.adminTogglesStarsSpending)).toBeTruthy()
    expect(screen.getByText(strings.ru.adminTogglesSwitcherSection)).toBeTruthy()
  })

  it('renders English UI without Cyrillic leakage', async () => {
    const { api } = makeApi({
      getToggles: vi.fn(async () => ({
        toggles: toggles({ stars_spending: true, language_switcher: false }),
      })),
    })
    const { container } = renderPage(
      <TogglesPage api={api} currentRole="admin" />,
      'en',
    )
    await screen.findByTestId('toggles-list')
    expect(screen.getByText(strings.en.adminTogglesTitle)).toBeTruthy()
    expect(screen.getByText(strings.en.adminTogglesStarsSpending)).toBeTruthy()
    expect(screen.getByText(strings.en.adminTogglesStarsSpendingHint)).toBeTruthy()
    expect(screen.getByText(strings.en.adminTogglesSubscriptionCharging)).toBeTruthy()
    expect(screen.getByText(strings.en.adminTogglesSubscriptionChargingHint)).toBeTruthy()
    expect(screen.getByText(strings.en.adminTogglesConsultant)).toBeTruthy()
    expect(screen.getByText(strings.en.adminTogglesConsultantHint)).toBeTruthy()
    expect(screen.getByText(strings.en.adminTogglesLanguageSwitcher)).toBeTruthy()
    expect(screen.getByText(strings.en.adminTogglesLanguageSwitcherHint)).toBeTruthy()
    expect(screen.getByRole('button', { name: strings.en.adminTogglesSave })).toBeTruthy()
    expect(screen.getByLabelText(strings.en.adminTogglesSwitcherMode)).toBeTruthy()
    expect(screen.getByTestId('toggles-switcher-current').textContent).toContain(
      strings.en.adminTogglesSwitcherMenu,
    )
    expect(container.textContent ?? '').not.toMatch(/[А-Яа-яЁё]/)
  })

  it('renders English error messages without Cyrillic leakage', async () => {
    const { api } = makeApi({
      saveToggles: vi.fn(async () => ({ ok: false as const, error: 'forbidden' })),
    })
    const { container } = renderPage(
      <TogglesPage api={api} currentRole="moderator" />,
      'en',
    )
    await screen.findByTestId('toggles-list')
    fireEvent.click(screen.getByTestId('toggles-save'))
    expect((await screen.findByTestId('toggles-save-error')).textContent).toBe(
      strings.en.adminTogglesForbidden,
    )
    expect(screen.getByTestId('toggles-switcher-forbidden').textContent).toBe(
      strings.en.adminTogglesSwitcherForbidden,
    )
    expect(container.textContent ?? '').not.toMatch(/[А-Яа-яЁё]/)
  })
})
