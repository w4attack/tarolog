import { describe, it, expect, afterEach, vi } from 'vitest'
import type { ReactNode } from 'react'
import { render, screen, cleanup, fireEvent, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { LangProvider, type Lang } from '../../i18n/lang'
import type { Role } from '../../api/roles'
import ContentPage from './ContentPage'
import {
  MAX_MEANING_LENGTH,
  type ContentAdminApi,
  type ContentCard,
  type SaveContentOverrideInput,
  type SaveContentOverrideResult,
} from '../../api/admin/contentAdmin'

afterEach(cleanup)

function makeCard(
  key: string,
  nameRu: string,
  nameEn: string,
  number: number,
): ContentCard {
  const meaning = {
    keywordRu: `Ключ ${number}`,
    keywordEn: `Key ${number}`,
    uprightRu: `Прямое значение ${number}`,
    uprightEn: `Upright meaning ${number}`,
    reversedRu: `Перевёрнутое значение ${number}`,
    reversedEn: `Reversed meaning ${number}`,
  }
  return {
    key,
    nameRu,
    nameEn,
    arcana: 'major',
    suit: null,
    number,
    baseMeaning: { ...meaning },
    effectiveMeaning: { ...meaning },
    overrides: {},
  }
}

const FOOL = makeCard('major-00-fool', 'Шут', 'The Fool', 0)
const MAGICIAN = makeCard('major-01-magician', 'Маг', 'The Magician', 1)
const DEFAULT_CARDS = [FOOL, MAGICIAN]

interface FakeApiOptions {
  listCards?: ContentAdminApi['listCards']
  getOverride?: ContentAdminApi['getOverride']
  saveOverride?: ContentAdminApi['saveOverride']
}

function makeApi(options: FakeApiOptions = {}) {
  const listCards =
    options.listCards ?? vi.fn(async () => ({ cards: DEFAULT_CARDS }))
  const getOverride =
    options.getOverride ?? vi.fn(async () => ({ override: null }))
  const saveOverride =
    options.saveOverride ?? vi.fn(async () => ({ ok: true as const }))
  const api: ContentAdminApi = { listCards, getOverride, saveOverride }
  return { api, listCards, getOverride, saveOverride }
}

function renderPage(node: ReactNode, lang: Lang = 'ru') {
  return render(
    <MemoryRouter>
      <LangProvider initialLang={lang}>{node}</LangProvider>
    </MemoryRouter>,
  )
}

async function waitReady() {
  await screen.findByText('Базовое значение')
}

describe('ContentPage states (T-054a)', () => {
  it('renders safely without an api and shows a localized error', () => {
    renderPage(<ContentPage currentRole="admin" />)
    expect(screen.getByTestId('content-page')).toBeTruthy()
    expect(
      screen.getByText('Сервис управления контентом недоступен: нет подключения к базе.'),
    ).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Сохранить' })).toBeNull()
  })

  it('shows a loading state while cards are loading', () => {
    const pending = new Promise<never>(() => {})
    const { api } = makeApi({ listCards: vi.fn(() => pending) })
    renderPage(<ContentPage api={api} currentRole="admin" />)
    expect(screen.getByTestId('content-page')).toBeTruthy()
    expect(screen.getByText('Загрузка карт…')).toBeTruthy()
  })

  it('shows an error state when listCards returns an error', async () => {
    const { api } = makeApi({
      listCards: vi.fn(async () => ({ cards: [], error: 'db-down' })),
    })
    renderPage(<ContentPage api={api} currentRole="admin" />)
    expect(await screen.findByText('Не удалось загрузить карты.')).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Сохранить' })).toBeNull()
  })

  it('shows an error state when listCards rejects', async () => {
    const { api } = makeApi({
      listCards: vi.fn(async () => {
        throw new Error('network')
      }),
    })
    renderPage(<ContentPage api={api} currentRole="admin" />)
    expect(await screen.findByText('Не удалось загрузить карты.')).toBeTruthy()
  })

  it('shows an empty state when there are no cards', async () => {
    const { api } = makeApi({ listCards: vi.fn(async () => ({ cards: [] })) })
    renderPage(<ContentPage api={api} currentRole="admin" />)
    expect(await screen.findByText('Карты не найдены.')).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Сохранить' })).toBeNull()
  })

  it.each([
    ['user', 'user' as Role],
    ['guest', null],
  ])('blocks %s with a forbidden message and does not touch the api', async (_name, role) => {
    const { api, listCards } = makeApi()
    renderPage(<ContentPage api={api} currentRole={role} />)
    expect(
      screen.getByText(
        'Недостаточно прав: редактировать значения могут только владелец и администратор.',
      ),
    ).toBeTruthy()
    expect(screen.getByTestId('content-page')).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Сохранить' })).toBeNull()
    expect(listCards).not.toHaveBeenCalled()
  })
})

describe('ContentPage card selection and override loading (T-054a)', () => {
  it('loads the card list, shows the base meaning and prefills the saved override', async () => {
    const { api, getOverride } = makeApi({
      getOverride: vi.fn(async () => ({ override: 'Сохранённое значение' })),
    })
    renderPage(<ContentPage api={api} currentRole="admin" />)
    await waitReady()

    expect(screen.getByTestId('content-base-meaning').textContent).toBe('Прямое значение 0')
    expect(getOverride).toHaveBeenCalledWith('major-00-fool', 'upright', 'ru')
    await waitFor(() => {
      const textarea = screen.getByLabelText('Новое значение') as HTMLTextAreaElement
      expect(textarea.value).toBe('Сохранённое значение')
    })

    const cardSelect = screen.getByLabelText('Карта') as HTMLSelectElement
    expect(cardSelect.value).toBe('major-00-fool')
    expect(screen.getByText('Шут — major-00-fool')).toBeTruthy()
    expect(screen.getByText('Маг — major-01-magician')).toBeTruthy()
  })

  it('switches the override and base meaning when card, orientation or language changes', async () => {
    const getOverride = vi.fn(async (cardKey: string, orientation: string, lang: string) => ({
      override: `${cardKey}:${orientation}:${lang}`,
    }))
    const { api } = makeApi({ getOverride })
    renderPage(<ContentPage api={api} currentRole="admin" />)
    await waitReady()

    await waitFor(() => {
      expect((screen.getByLabelText('Новое значение') as HTMLTextAreaElement).value).toBe(
        'major-00-fool:upright:ru',
      )
    })

    fireEvent.change(screen.getByLabelText('Карта'), {
      target: { value: 'major-01-magician' },
    })
    expect(screen.getByTestId('content-base-meaning').textContent).toBe('Прямое значение 1')
    await waitFor(() => {
      expect(getOverride).toHaveBeenCalledWith('major-01-magician', 'upright', 'ru')
      expect((screen.getByLabelText('Новое значение') as HTMLTextAreaElement).value).toBe(
        'major-01-magician:upright:ru',
      )
    })

    fireEvent.change(screen.getByLabelText('Позиция'), { target: { value: 'reversed' } })
    expect(screen.getByTestId('content-base-meaning').textContent).toBe('Перевёрнутое значение 1')
    await waitFor(() => {
      expect(getOverride).toHaveBeenCalledWith('major-01-magician', 'reversed', 'ru')
      expect((screen.getByLabelText('Новое значение') as HTMLTextAreaElement).value).toBe(
        'major-01-magician:reversed:ru',
      )
    })

    fireEvent.change(screen.getByLabelText('Язык'), { target: { value: 'en' } })
    expect(screen.getByTestId('content-base-meaning').textContent).toBe('Reversed meaning 1')
    await waitFor(() => {
      expect(getOverride).toHaveBeenCalledWith('major-01-magician', 'reversed', 'en')
      expect((screen.getByLabelText('Новое значение') as HTMLTextAreaElement).value).toBe(
        'major-01-magician:reversed:en',
      )
    })
  })

  it('filters the card list by key and by RU/EN title', async () => {
    const { api } = makeApi()
    renderPage(<ContentPage api={api} currentRole="admin" />)
    await waitReady()

    const search = screen.getByLabelText('Поиск карт')
    fireEvent.change(search, { target: { value: 'magician' } })
    expect(screen.getByText('Маг — major-01-magician')).toBeTruthy()
    expect(screen.queryByText('Шут — major-00-fool')).toBeNull()

    fireEvent.change(search, { target: { value: 'шут' } })
    expect(screen.getByText('Шут — major-00-fool')).toBeTruthy()
    expect(screen.queryByText('Маг — major-01-magician')).toBeNull()

    fireEvent.change(search, { target: { value: 'nothing-matches' } })
    expect(screen.getByText('Ничего не найдено.')).toBeTruthy()
  })

  it('maps an override load error to a localized message', async () => {
    const { api } = makeApi({
      getOverride: vi.fn(async () => ({ override: null, error: 'malformed-config' })),
    })
    renderPage(<ContentPage api={api} currentRole="owner" />)
    expect(await screen.findByText('Повреждённые данные настроек контента.')).toBeTruthy()
  })
})

describe('ContentPage save flow (T-054a)', () => {
  it('saves the trimmed override with the selected card/orientation/language and role', async () => {
    const { api, saveOverride } = makeApi()
    renderPage(<ContentPage api={api} currentRole="admin" />)
    await waitReady()

    const textarea = screen.getByLabelText('Новое значение') as HTMLTextAreaElement
    fireEvent.change(textarea, { target: { value: '  Новое значение  ' } })
    fireEvent.click(screen.getByRole('button', { name: 'Сохранить' }))

    expect(await screen.findByText('Значение сохранено.')).toBeTruthy()
    expect(saveOverride).toHaveBeenCalledTimes(1)
    const expected: SaveContentOverrideInput = {
      cardKey: 'major-00-fool',
      orientation: 'upright',
      lang: 'ru',
      text: 'Новое значение',
    }
    expect(saveOverride).toHaveBeenCalledWith(expected, 'admin')
  })

  it('saves reversed / EN selection and accepts text at the max length', async () => {
    const { api, saveOverride } = makeApi()
    renderPage(<ContentPage api={api} currentRole="owner" />)
    await waitReady()
    await waitFor(() =>
      expect((screen.getByLabelText('Новое значение') as HTMLTextAreaElement).value).toBe(''),
    )

    fireEvent.change(screen.getByLabelText('Позиция'), { target: { value: 'reversed' } })
    fireEvent.change(screen.getByLabelText('Язык'), { target: { value: 'en' } })
    await waitFor(() =>
      expect((screen.getByLabelText('Новое значение') as HTMLTextAreaElement).disabled).toBe(false),
    )

    const text = 'x'.repeat(MAX_MEANING_LENGTH)
    fireEvent.change(screen.getByLabelText('Новое значение'), { target: { value: text } })
    fireEvent.click(screen.getByRole('button', { name: 'Сохранить' }))

    expect(await screen.findByText('Значение сохранено.')).toBeTruthy()
    expect(saveOverride).toHaveBeenCalledWith(
      { cardKey: 'major-00-fool', orientation: 'reversed', lang: 'en', text },
      'owner',
    )
  })

  it('rejects empty / whitespace override locally and does not call saveOverride', async () => {
    const { api, saveOverride } = makeApi()
    renderPage(<ContentPage api={api} currentRole="admin" />)
    await waitReady()
    await waitFor(() =>
      expect((screen.getByLabelText('Новое значение') as HTMLTextAreaElement).value).toBe(''),
    )

    fireEvent.change(screen.getByLabelText('Новое значение'), { target: { value: '   \n ' } })
    fireEvent.click(screen.getByRole('button', { name: 'Сохранить' }))

    expect(await screen.findByText('Значение не может быть пустым.')).toBeTruthy()
    expect(saveOverride).not.toHaveBeenCalled()
  })

  it('rejects a too-long override locally and does not call saveOverride', async () => {
    const { api, saveOverride } = makeApi()
    renderPage(<ContentPage api={api} currentRole="admin" />)
    await waitReady()
    await waitFor(() =>
      expect((screen.getByLabelText('Новое значение') as HTMLTextAreaElement).value).toBe(''),
    )

    fireEvent.change(screen.getByLabelText('Новое значение'), {
      target: { value: `  ${'x'.repeat(MAX_MEANING_LENGTH + 1)}  ` },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Сохранить' }))

    expect(
      await screen.findByText('Слишком длинный текст: максимум 1000 символов.'),
    ).toBeTruthy()
    expect(saveOverride).not.toHaveBeenCalled()
  })

  it.each([
    ['forbidden', 'Недостаточно прав: редактировать значения могут только владелец и администратор.'],
    ['invalid-input', 'Некорректные данные: проверьте карту, позицию и язык.'],
    ['invalid-card', 'Некорректные данные: проверьте карту, позицию и язык.'],
    ['invalid-orientation', 'Некорректные данные: проверьте карту, позицию и язык.'],
    ['invalid-language', 'Некорректные данные: проверьте карту, позицию и язык.'],
    ['invalid-meaning', 'Некорректные данные: проверьте карту, позицию и язык.'],
    ['empty-meaning', 'Значение не может быть пустым.'],
    ['meaning-too-long', 'Слишком длинный текст: максимум 1000 символов.'],
    ['malformed-config', 'Повреждённые данные настроек контента.'],
    ['db-down', 'Не удалось сохранить значение.'],
    ['rls-denied', 'Не удалось сохранить значение.'],
  ])('maps API error %s to a localized message', async (code, expected) => {
    const { api } = makeApi({
      saveOverride: vi.fn(async () => ({ ok: false as const, error: code })),
    })
    renderPage(<ContentPage api={api} currentRole="owner" />)
    await waitReady()
    await waitFor(() =>
      expect((screen.getByLabelText('Новое значение') as HTMLTextAreaElement).value).toBe(''),
    )

    fireEvent.change(screen.getByLabelText('Новое значение'), { target: { value: 'Текст' } })
    fireEvent.click(screen.getByRole('button', { name: 'Сохранить' }))

    expect(await screen.findByText(expected)).toBeTruthy()
    expect(screen.queryByText('Значение сохранено.')).toBeNull()
  })

  it('shows the forbidden message when the API forbids the role on save', async () => {
    const { api, saveOverride } = makeApi({
      saveOverride: vi.fn(async () => ({ ok: false as const, error: 'forbidden' })),
    })
    renderPage(<ContentPage api={api} currentRole="moderator" />)
    await waitReady()
    await waitFor(() =>
      expect((screen.getByLabelText('Новое значение') as HTMLTextAreaElement).value).toBe(''),
    )

    fireEvent.change(screen.getByLabelText('Новое значение'), { target: { value: 'Текст' } })
    fireEvent.click(screen.getByRole('button', { name: 'Сохранить' }))

    expect(
      await screen.findByText(
        'Недостаточно прав: редактировать значения могут только владелец и администратор.',
      ),
    ).toBeTruthy()
    expect(saveOverride).toHaveBeenCalledWith(expect.anything(), 'moderator')
  })

  it('shows a generic save error when saveOverride rejects', async () => {
    const { api } = makeApi({
      saveOverride: vi.fn(async () => {
        throw new Error('network')
      }),
    })
    renderPage(<ContentPage api={api} currentRole="admin" />)
    await waitReady()
    await waitFor(() =>
      expect((screen.getByLabelText('Новое значение') as HTMLTextAreaElement).value).toBe(''),
    )

    fireEvent.change(screen.getByLabelText('Новое значение'), { target: { value: 'Текст' } })
    fireEvent.click(screen.getByRole('button', { name: 'Сохранить' }))

    expect(await screen.findByText('Не удалось сохранить значение.')).toBeTruthy()
  })

  it('guards against double submit while a save is pending', async () => {
    let resolveSave: (value: SaveContentOverrideResult) => void = () => {}
    const pendingSave = new Promise<SaveContentOverrideResult>((resolve) => {
      resolveSave = resolve
    })
    const { api, saveOverride } = makeApi({
      saveOverride: vi.fn(() => pendingSave),
    })
    renderPage(<ContentPage api={api} currentRole="admin" />)
    await waitReady()
    await waitFor(() =>
      expect((screen.getByLabelText('Новое значение') as HTMLTextAreaElement).value).toBe(''),
    )

    fireEvent.change(screen.getByLabelText('Новое значение'), { target: { value: 'Текст' } })
    const button = screen.getByRole('button', { name: 'Сохранить' }) as HTMLButtonElement
    fireEvent.click(button)
    fireEvent.click(button)

    await waitFor(() => expect(saveOverride).toHaveBeenCalledTimes(1))
    const saving = screen.getByRole('button', { name: 'Сохраняем…' }) as HTMLButtonElement
    expect(saving.disabled).toBe(true)
    fireEvent.click(saving)
    expect(saveOverride).toHaveBeenCalledTimes(1)

    resolveSave({ ok: true })
    expect(await screen.findByText('Значение сохранено.')).toBeTruthy()
    const done = screen.getByRole('button', { name: 'Сохранить' }) as HTMLButtonElement
    expect(done.disabled).toBe(false)
    expect(saveOverride).toHaveBeenCalledTimes(1)
  })
})

describe('ContentPage localization (T-054a)', () => {
  it('renders all controls in EN without untranslated leakage', async () => {
    const { api, getOverride } = makeApi()
    const { container } = renderPage(
      <ContentPage api={api} currentRole="admin" />,
      'en',
    )
    await screen.findByText('Base meaning')

    expect(screen.getByText('Content management')).toBeTruthy()
    expect(screen.getByLabelText('Search cards')).toBeTruthy()
    expect(screen.getByLabelText('Card')).toBeTruthy()
    expect(screen.getByLabelText('Orientation')).toBeTruthy()
    expect(screen.getByLabelText('Language')).toBeTruthy()
    expect(screen.getByLabelText('Override meaning')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Save' })).toBeTruthy()
    expect(screen.getByText('The Fool — major-00-fool')).toBeTruthy()
    expect(screen.getByText('The Magician — major-01-magician')).toBeTruthy()
    expect(screen.getByTestId('content-base-meaning').textContent).toBe('Upright meaning 0')
    expect(getOverride).toHaveBeenCalledWith('major-00-fool', 'upright', 'en')
    expect(container.textContent).not.toMatch(/[А-Яа-яЁё]/)
  })

  it('renders RU controls and card titles in RU', async () => {
    const { api } = makeApi()
    renderPage(<ContentPage api={api} currentRole="admin" />)
    await waitReady()
    expect(screen.getByText('Управление контентом')).toBeTruthy()
    expect(screen.getByLabelText('Поиск карт')).toBeTruthy()
    expect(screen.getByLabelText('Карта')).toBeTruthy()
    expect(screen.getByLabelText('Позиция')).toBeTruthy()
    expect(screen.getByLabelText('Язык')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Сохранить' })).toBeTruthy()
    expect(screen.getByText('Шут — major-00-fool')).toBeTruthy()
  })
})
