import { describe, it, expect, afterEach, vi } from 'vitest'
import { render, screen, cleanup, fireEvent, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { LangProvider, type Lang } from '../../i18n/lang'
import SpreadsAdminPage from './SpreadsAdminPage'
import type { SpreadAdminEntry, SpreadsAdminApi } from '../../api/admin/spreadsAdmin'

afterEach(cleanup)

function baseEntries(): SpreadAdminEntry[] {
  return [
    {
      key: 'card-of-the-day',
      titleRu: 'Карта дня',
      titleEn: 'Card of the Day',
      active: true,
      label: 'Цена',
    },
    {
      key: 'single-pull',
      titleRu: 'Одиночный выпад',
      titleEn: 'Single Pull',
      active: true,
      label: 'Разовый',
    },
    {
      key: 'three-card',
      titleRu: 'Три карты',
      titleEn: 'Three-Card',
      active: false,
      label: 'Три карты',
    },
    {
      key: 'horseshoe',
      titleRu: 'Подкова',
      titleEn: 'Horseshoe',
      active: true,
      label: 'Подкова',
    },
    {
      key: 'celtic-cross',
      titleRu: 'Кельтский крест',
      titleEn: 'Celtic Cross',
      active: true,
      label: 'Крест',
    },
  ]
}

function makeApi(overrides: Partial<SpreadsAdminApi> = {}) {
  const getSpreads: SpreadsAdminApi['getSpreads'] =
    overrides.getSpreads ?? vi.fn(async () => ({ spreads: baseEntries() }))
  const setActive: SpreadsAdminApi['setActive'] =
    overrides.setActive ?? vi.fn(async () => ({ ok: true as const }))
  const saveLabels: SpreadsAdminApi['saveLabels'] =
    overrides.saveLabels ?? vi.fn(async () => ({ ok: true as const }))
  const api: SpreadsAdminApi = { getSpreads, setActive, saveLabels }
  return { api, getSpreads, setActive, saveLabels }
}

function renderPage(node: React.ReactNode, lang: Lang = 'ru') {
  return render(
    <MemoryRouter>
      <LangProvider initialLang={lang}>{node}</LangProvider>
    </MemoryRouter>,
  )
}

describe('SpreadsAdminPage states (T-054b)', () => {
  it('renders safely without an api and shows a localized error', () => {
    renderPage(<SpreadsAdminPage />)
    expect(screen.getByTestId('spreads-admin-page')).toBeTruthy()
    expect(screen.getByTestId('spreads-unavailable').textContent).toBe(
      'Сервис управления раскладами недоступен.',
    )
    expect(screen.queryByRole('button', { name: 'Сохранить подписи' })).toBeNull()
  })

  it('shows a loading state while spreads are loading', () => {
    const pending = new Promise<never>(() => {})
    const { api, getSpreads } = makeApi({ getSpreads: vi.fn(() => pending) })
    renderPage(<SpreadsAdminPage api={api} currentRole="admin" />)
    expect(screen.getByTestId('spreads-admin-page')).toBeTruthy()
    expect(screen.getByTestId('spreads-loading').textContent).toBe('Загрузка раскладов…')
    expect(getSpreads).toHaveBeenCalledTimes(1)
  })

  it('shows an error state when getSpreads returns an error', async () => {
    const { api } = makeApi({
      getSpreads: vi.fn(async () => ({ error: 'db-down' })),
    })
    renderPage(<SpreadsAdminPage api={api} currentRole="admin" />)
    expect((await screen.findByTestId('spreads-error')).textContent).toBe(
      'Не удалось загрузить расклады.',
    )
    expect(screen.queryByRole('button', { name: 'Сохранить подписи' })).toBeNull()
  })

  it('shows an error state when getSpreads rejects', async () => {
    const { api } = makeApi({
      getSpreads: vi.fn(async () => {
        throw new Error('network')
      }),
    })
    renderPage(<SpreadsAdminPage api={api} currentRole="admin" />)
    expect((await screen.findByTestId('spreads-error')).textContent).toBe(
      'Не удалось загрузить расклады.',
    )
  })

  it('shows an empty state when there are no spreads', async () => {
    const { api } = makeApi({
      getSpreads: vi.fn(async () => ({ spreads: [] })),
    })
    renderPage(<SpreadsAdminPage api={api} currentRole="admin" />)
    expect((await screen.findByTestId('spreads-empty')).textContent).toBe(
      'Расклады не найдены.',
    )
    expect(screen.queryByRole('button', { name: 'Сохранить подписи' })).toBeNull()
  })

  it('shows a forbidden state for a non-staff role without loading', () => {
    const { api, getSpreads } = makeApi()
    renderPage(<SpreadsAdminPage api={api} currentRole="user" />)
    expect(screen.getByTestId('spreads-admin-page')).toBeTruthy()
    expect(screen.getByTestId('spreads-forbidden').textContent).toBe(
      'Недостаточно прав для управления раскладами.',
    )
    expect(getSpreads).not.toHaveBeenCalled()
    expect(screen.queryByRole('button', { name: 'Сохранить подписи' })).toBeNull()
  })

  it('shows a forbidden state for a guest without loading', () => {
    const { api, getSpreads } = makeApi()
    renderPage(<SpreadsAdminPage api={api} currentRole={null} />)
    expect(screen.getByTestId('spreads-forbidden')).toBeTruthy()
    expect(getSpreads).not.toHaveBeenCalled()
  })
})

describe('SpreadsAdminPage list rendering (T-054b)', () => {
  it('lists all five spreads with localized titles, active badges and labels', async () => {
    const { api } = makeApi()
    renderPage(<SpreadsAdminPage api={api} currentRole="admin" />)

    expect(await screen.findByText('Расклады и подписи цен')).toBeTruthy()

    for (const name of [
      'Карта дня',
      'Одиночный выпад',
      'Три карты',
      'Подкова',
      'Кельтский крест',
    ]) {
      expect(screen.getByText(name)).toBeTruthy()
    }

    expect(screen.getByTestId('spread-status-card-of-the-day').textContent).toBe('Активен')
    expect(screen.getByTestId('spread-status-three-card').textContent).toBe('Скрыт')

    const toggleActive = screen.getByTestId('spread-toggle-three-card') as HTMLButtonElement
    expect(toggleActive.textContent).toBe('Включить')
    const toggleInactive = screen.getByTestId('spread-toggle-horseshoe') as HTMLButtonElement
    expect(toggleInactive.textContent).toBe('Отключить')

    const threeLabel = screen.getByLabelText('Три карты — Подпись цены') as HTMLInputElement
    expect(threeLabel.value).toBe('Три карты')
    const horseLabel = screen.getByLabelText('Подкова — Подпись цены') as HTMLInputElement
    expect(horseLabel.value).toBe('Подкова')

    expect(screen.getByRole('button', { name: 'Сохранить подписи' })).toBeTruthy()
  })
})

describe('SpreadsAdminPage toggle active (T-054b, AC-14.2)', () => {
  it('calls setActive with the next state and role, then updates the UI', async () => {
    const { api, setActive } = makeApi()
    renderPage(<SpreadsAdminPage api={api} currentRole="admin" />)
    await screen.findByText('Расклады и подписи цен')

    const button = screen.getByTestId('spread-toggle-horseshoe') as HTMLButtonElement
    expect(button.textContent).toBe('Отключить')
    fireEvent.click(button)

    await waitFor(() =>
      expect(setActive).toHaveBeenCalledWith('horseshoe', false, 'admin'),
    )
    await waitFor(() =>
      expect(screen.getByTestId('spread-status-horseshoe').textContent).toBe('Скрыт'),
    )
    expect(
      (screen.getByTestId('spread-toggle-horseshoe') as HTMLButtonElement).textContent,
    ).toBe('Включить')
    expect(screen.getByTestId('spreads-success').textContent).toBe(
      'Видимость расклада обновлена.',
    )

    fireEvent.click(screen.getByTestId('spread-toggle-three-card'))
    await waitFor(() =>
      expect(setActive).toHaveBeenLastCalledWith('three-card', true, 'admin'),
    )
    await waitFor(() =>
      expect(screen.getByTestId('spread-status-three-card').textContent).toBe('Активен'),
    )
  })

  it('keeps the previous state and shows a mapped error when toggle fails', async () => {
    const { api } = makeApi({
      setActive: vi.fn(async () => ({ ok: false as const, error: 'forbidden' })),
    })
    renderPage(<SpreadsAdminPage api={api} currentRole="support" />)
    await screen.findByText('Расклады и подписи цен')

    fireEvent.click(screen.getByTestId('spread-toggle-horseshoe'))

    expect((await screen.findByTestId('spreads-action-error')).textContent).toBe(
      'Недостаточно прав: менять расклады могут только владелец и администратор.',
    )
    expect(screen.getByTestId('spread-status-horseshoe').textContent).toBe('Активен')
    expect(
      (screen.getByTestId('spread-toggle-horseshoe') as HTMLButtonElement).textContent,
    ).toBe('Отключить')
  })

  it('maps unknown-spread, invalid-input and db errors for toggle', async () => {
    const cases: Array<[string, string]> = [
      ['unknown-spread', 'Неизвестный расклад.'],
      ['invalid-input', 'Некорректные данные.'],
      ['rls-denied', 'Не удалось сохранить изменения.'],
    ]
    for (const [code, expected] of cases) {
      const { api } = makeApi({
        setActive: vi.fn(async () => ({ ok: false as const, error: code })),
      })
      const { unmount } = renderPage(<SpreadsAdminPage api={api} currentRole="owner" />)
      await screen.findByText('Расклады и подписи цен')
      fireEvent.click(screen.getByTestId('spread-toggle-horseshoe'))
      expect((await screen.findByTestId('spreads-action-error')).textContent).toBe(expected)
      unmount()
    }
  })

  it('guards against double-click while a toggle is pending', async () => {
    let resolveToggle: (value: { ok: true }) => void = () => {}
    const pendingToggle = new Promise<{ ok: true }>((resolve) => {
      resolveToggle = resolve
    })
    const { api, setActive } = makeApi({
      setActive: vi.fn(() => pendingToggle),
    })
    renderPage(<SpreadsAdminPage api={api} currentRole="admin" />)
    await screen.findByText('Расклады и подписи цен')

    const button = screen.getByTestId('spread-toggle-horseshoe') as HTMLButtonElement
    fireEvent.click(button)
    fireEvent.click(button)

    await waitFor(() => expect(setActive).toHaveBeenCalledTimes(1))
    const pending = screen.getByTestId('spread-toggle-horseshoe') as HTMLButtonElement
    expect(pending.disabled).toBe(true)
    expect(pending.textContent).toBe('Отключаем…')
    fireEvent.click(pending)
    expect(setActive).toHaveBeenCalledTimes(1)

    resolveToggle({ ok: true })
    await waitFor(() =>
      expect(screen.getByTestId('spread-status-horseshoe').textContent).toBe('Скрыт'),
    )
    const done = screen.getByTestId('spread-toggle-horseshoe') as HTMLButtonElement
    expect(done.disabled).toBe(false)
  })
})

describe('SpreadsAdminPage labels (T-054b, FR-15)', () => {
  it('saves trimmed labels via saveLabels with role and shows success', async () => {
    const { api, saveLabels } = makeApi()
    renderPage(<SpreadsAdminPage api={api} currentRole="owner" />)
    await screen.findByText('Расклады и подписи цен')

    fireEvent.change(screen.getByLabelText('Три карты — Подпись цены'), {
      target: { value: '  Акция  ' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Сохранить подписи' }))

    await waitFor(() =>
      expect(saveLabels).toHaveBeenCalledWith(
        {
          'card-of-the-day': 'Цена',
          'single-pull': 'Разовый',
          'three-card': 'Акция',
          horseshoe: 'Подкова',
          'celtic-cross': 'Крест',
        },
        'owner',
      ),
    )
    expect((await screen.findByTestId('spreads-success')).textContent).toBe(
      'Подписи сохранены.',
    )
    expect(
      (screen.getByLabelText('Три карты — Подпись цены') as HTMLInputElement).value,
    ).toBe('Акция')
  })

  it.each([
    ['invalid-label', 'Подпись не может быть пустой (не более 60 символов).'],
    ['label-too-long', 'Подпись слишком длинная (максимум 60 символов).'],
    ['invalid-input', 'Некорректные данные.'],
    ['unknown-spread', 'Неизвестный расклад.'],
    ['forbidden', 'Недостаточно прав: менять расклады могут только владелец и администратор.'],
    ['config-denied', 'Не удалось сохранить изменения.'],
  ])('maps label save error %s', async (code, expected) => {
    const { api } = makeApi({
      saveLabels: vi.fn(async () => ({ ok: false as const, error: code })),
    })
    renderPage(<SpreadsAdminPage api={api} currentRole="admin" />)
    await screen.findByText('Расклады и подписи цен')

    fireEvent.click(screen.getByRole('button', { name: 'Сохранить подписи' }))
    expect((await screen.findByTestId('spreads-action-error')).textContent).toBe(expected)
    expect(screen.queryByTestId('spreads-success')).toBeNull()
  })

  it('shows a generic error when saveLabels rejects', async () => {
    const { api } = makeApi({
      saveLabels: vi.fn(async () => {
        throw new Error('network')
      }),
    })
    renderPage(<SpreadsAdminPage api={api} currentRole="admin" />)
    await screen.findByText('Расклады и подписи цен')

    fireEvent.click(screen.getByRole('button', { name: 'Сохранить подписи' }))
    expect((await screen.findByTestId('spreads-action-error')).textContent).toBe(
      'Не удалось сохранить изменения.',
    )
  })

  it('guards against double-click while labels are saving', async () => {
    let resolveSave: (value: { ok: true }) => void = () => {}
    const pendingSave = new Promise<{ ok: true }>((resolve) => {
      resolveSave = resolve
    })
    const { api, saveLabels } = makeApi({
      saveLabels: vi.fn(() => pendingSave),
    })
    renderPage(<SpreadsAdminPage api={api} currentRole="admin" />)
    await screen.findByText('Расклады и подписи цен')

    const button = screen.getByRole('button', { name: 'Сохранить подписи' }) as HTMLButtonElement
    fireEvent.click(button)
    fireEvent.click(button)

    await waitFor(() => expect(saveLabels).toHaveBeenCalledTimes(1))
    const saving = screen.getByRole('button', { name: 'Сохраняем…' }) as HTMLButtonElement
    expect(saving.disabled).toBe(true)
    fireEvent.click(saving)
    expect(saveLabels).toHaveBeenCalledTimes(1)

    resolveSave({ ok: true })
    expect((await screen.findByTestId('spreads-success')).textContent).toBe(
      'Подписи сохранены.',
    )
    const done = screen.getByRole('button', { name: 'Сохранить подписи' }) as HTMLButtonElement
    expect(done.disabled).toBe(false)
  })
})

describe('SpreadsAdminPage English rendering (T-054b, FR-19)', () => {
  it('renders English UI strings and spread names without untranslated leakage', async () => {
    const entries: SpreadAdminEntry[] = baseEntries().map((entry) => ({
      ...entry,
      label: 'Price',
    }))
    const { api } = makeApi({
      getSpreads: vi.fn(async () => ({ spreads: entries })),
    })
    renderPage(<SpreadsAdminPage api={api} currentRole="admin" />, 'en')

    expect(await screen.findByText('Spreads & price labels')).toBeTruthy()
    expect(screen.getByText('Card of the Day')).toBeTruthy()
    expect(screen.getByText('Three-Card')).toBeTruthy()
    expect(screen.getByText('Celtic Cross')).toBeTruthy()
    expect(screen.getByTestId('spread-status-horseshoe').textContent).toBe('Active')
    expect(screen.getByTestId('spread-status-three-card').textContent).toBe('Hidden')
    expect(
      (screen.getByTestId('spread-toggle-three-card') as HTMLButtonElement).textContent,
    ).toBe('Activate')
    expect(
      (screen.getByTestId('spread-toggle-horseshoe') as HTMLButtonElement).textContent,
    ).toBe('Deactivate')
    expect(screen.getByLabelText('Three-Card — Price label')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Save labels' })).toBeTruthy()

    const text = screen.getByTestId('spreads-admin-page').textContent ?? ''
    expect(text).not.toMatch(/[А-Яа-яЁё]/)
  })

  it('renders English error and state strings', async () => {
    const noApi = renderPage(<SpreadsAdminPage />, 'en')
    expect(screen.getByTestId('spreads-unavailable').textContent).toBe(
      'Spread management service is unavailable.',
    )
    noApi.unmount()

    const { api } = makeApi({
      getSpreads: vi.fn(async () => ({ error: 'db-down' })),
    })
    renderPage(<SpreadsAdminPage api={api} currentRole="admin" />, 'en')
    expect((await screen.findByTestId('spreads-error')).textContent).toBe(
      'Could not load spreads.',
    )
  })
})
