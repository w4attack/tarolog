import { describe, it, expect, vi, afterEach, beforeEach } from 'vitest'
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { LangProvider, type Lang } from '../../i18n/lang'
import { strings } from '../../i18n/strings'
import type { Role } from '../../api/roles'
import {
  DEFAULT_PAGE_SIZE,
  type TransactionEntry,
  type TransactionListQuery,
  type TransactionListResult,
  type TransactionsAdminApi,
} from '../../api/admin/transactionsAdmin'
import { csvFileName, downloadCsv } from '../../ui/csv'
import TransactionsPage, {
  buildTransactionsCsv,
  transactionsCsvRows,
} from './TransactionsPage'

vi.mock('../../ui/csv', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../ui/csv')>()
  return {
    ...actual,
    downloadCsv: vi.fn(() => true),
    csvFileName: vi.fn(() => 'transactions-2026-12-19.csv'),
  }
})

const mockedDownloadCsv = vi.mocked(downloadCsv)
const mockedCsvFileName = vi.mocked(csvFileName)

beforeEach(() => {
  mockedDownloadCsv.mockClear()
  mockedDownloadCsv.mockReturnValue(true)
  mockedCsvFileName.mockClear()
  mockedCsvFileName.mockReturnValue('transactions-2026-12-19.csv')
})

afterEach(cleanup)

function entry(overrides: Partial<TransactionEntry> = {}): TransactionEntry {
  return {
    id: 'tx-1',
    userId: 'user-1',
    type: 'purchase',
    item: 'three-card',
    amount: 100,
    currency: 'RUB',
    createdAt: '2026-12-18T10:00:00.000Z',
    meta: {},
    ...overrides,
  }
}

function result(overrides: Partial<TransactionListResult> = {}): TransactionListResult {
  return {
    rows: [entry()],
    total: 1,
    page: 1,
    pageSize: DEFAULT_PAGE_SIZE,
    totalPages: 1,
    ...overrides,
  }
}

function makeApi(handler: (query?: TransactionListQuery) => Promise<TransactionListResult>) {
  const listTransactions = vi.fn(handler)
  const api: TransactionsAdminApi = { listTransactions }
  return { api, listTransactions }
}

function always(overrides: Partial<TransactionListResult> = {}) {
  return () => Promise.resolve(result(overrides))
}

function renderPage(
  options: {
    api?: TransactionsAdminApi
    currentRole?: Role | null
    lang?: Lang
  } = {},
) {
  const { api, currentRole = 'owner', lang = 'ru' } = options
  return render(
    <MemoryRouter>
      <LangProvider initialLang={lang}>
        <TransactionsPage api={api} currentRole={currentRole} />
      </LangProvider>
    </MemoryRouter>,
  )
}

describe('TransactionsPage (T-057, FR-16)', () => {
  it('shows a loading state and then the list', async () => {
    let resolveFirst!: (value: TransactionListResult) => void
    const pending = new Promise<TransactionListResult>((resolve) => {
      resolveFirst = resolve
    })
    const { api } = makeApi(() => pending)
    renderPage({ api })
    expect(screen.getByTestId('transactions-loading')).toBeTruthy()
    await act(async () => {
      resolveFirst(result())
    })
    expect(await screen.findByTestId('transaction-row-tx-1')).toBeTruthy()
    expect(screen.queryByTestId('transactions-loading')).toBeNull()
  })

  it('forbids guest, user and support roles without calling the api', () => {
    for (const role of [null, 'user', 'support'] as const) {
      const { api, listTransactions } = makeApi(always())
      renderPage({ api, currentRole: role })
      expect(screen.getByTestId('transactions-page')).toBeTruthy()
      expect(screen.getByTestId('transactions-forbidden').textContent).toBe(
        strings.ru.adminForbidden,
      )
      expect(screen.queryByTestId('transactions-table')).toBeNull()
      expect(listTransactions).not.toHaveBeenCalled()
      cleanup()
    }
  })

  it.each<Role>(['owner', 'admin', 'moderator'])(
    'allows %s to load the log with the default query',
    async (role) => {
      const { api, listTransactions } = makeApi(always())
      renderPage({ api, currentRole: role })
      expect(await screen.findByTestId('transaction-row-tx-1')).toBeTruthy()
      expect(listTransactions).toHaveBeenCalledWith({ page: 1, pageSize: DEFAULT_PAGE_SIZE })
    },
  )

  it('shows a localized unavailable state when no api is wired', () => {
    renderPage({ currentRole: 'owner' })
    expect(screen.getByTestId('transactions-unavailable').textContent).toBe(
      strings.ru.adminTransactionsUnavailable,
    )
    expect(screen.queryByTestId('transactions-table')).toBeNull()
  })

  it('renders rows, localized type labels and filter options in RU', async () => {
    const rows = [
      entry({
        id: 'tx-new',
        userId: 'user-1',
        type: 'purchase',
        item: 'three-card',
        amount: 100,
        currency: 'RUB',
        createdAt: '2026-12-18T10:00:00.000Z',
      }),
      entry({
        id: 'tx-old',
        userId: null,
        type: 'stars_issue',
        item: 'bonus',
        amount: undefined,
        currency: undefined,
        createdAt: '2026-12-17T09:30:00.000Z',
      }),
    ]
    const { api } = makeApi(always({ rows, total: 2 }))
    renderPage({ api, lang: 'ru' })
    expect(await screen.findByTestId('transaction-row-tx-new')).toBeTruthy()
    expect(screen.getByText(strings.ru.adminTransactionsTitle)).toBeTruthy()

    const newer = screen.getByTestId('transaction-row-tx-new').textContent ?? ''
    expect(newer).toContain('Покупка')
    expect(newer).toContain('user-1')
    expect(newer).toContain('three-card')
    expect(newer).toContain('100 RUB')
    expect(newer).toContain('2026-12-18 10:00')

    const older = screen.getByTestId('transaction-row-tx-old').textContent ?? ''
    expect(older).toContain('Начисление звёзд')
    expect(older).toContain('bonus')
    expect(older).toContain('—')

    const select = screen.getByTestId('transactions-type') as HTMLSelectElement
    expect(Array.from(select.options).map((option) => option.value)).toEqual([
      '',
      'purchase',
      'grant',
      'stars_issue',
      'stars_adjust',
      'weekly_claim',
    ])
    expect(select.options[0].text).toBe(strings.ru.adminTransactionsTypeAll)
    expect(select.options[1].text).toBe(strings.ru.adminTransactionsTypePurchase)
    expect(screen.getByTestId('transactions-export')).toBeTruthy()
  })

  it('renders EN with no untranslated Cyrillic leakage', async () => {
    const { api } = makeApi(always())
    renderPage({ api, lang: 'en' })
    expect(await screen.findByTestId('transaction-row-tx-1')).toBeTruthy()
    expect(screen.getByText(strings.en.adminTransactionsTitle)).toBeTruthy()
    const text = screen.getByTestId('transactions-page').textContent ?? ''
    expect(text).toContain('Purchase')
    expect(text).toContain('Apply')
    expect(text).not.toMatch(/[А-Яа-яЁё]/)
  })

  it('applies type/user filters resetting to page 1 and resets filters', async () => {
    const { api, listTransactions } = makeApi((query) => {
      const page = query?.page ?? 1
      return Promise.resolve(
        result({
          rows: [entry({ id: `row-p${page}` })],
          page,
          total: 45,
          totalPages: 3,
        }),
      )
    })
    renderPage({ api, currentRole: 'admin' })
    await screen.findByTestId('transaction-row-row-p1')
    fireEvent.click(screen.getByTestId('transactions-next'))
    await screen.findByTestId('transaction-row-row-p2')
    expect(listTransactions).toHaveBeenLastCalledWith({ page: 2, pageSize: DEFAULT_PAGE_SIZE })

    fireEvent.change(screen.getByTestId('transactions-type'), { target: { value: 'grant' } })
    fireEvent.change(screen.getByTestId('transactions-user'), {
      target: { value: '  user-9  ' },
    })
    fireEvent.click(screen.getByTestId('transactions-apply'))
    await waitFor(() =>
      expect(listTransactions).toHaveBeenLastCalledWith({
        type: 'grant',
        userId: 'user-9',
        page: 1,
        pageSize: DEFAULT_PAGE_SIZE,
      }),
    )
    await waitFor(() => expect(screen.queryByTestId('transactions-loading')).toBeNull())

    fireEvent.click(screen.getByTestId('transactions-reset'))
    await waitFor(() => expect(listTransactions).toHaveBeenCalledTimes(4))
    expect(listTransactions).toHaveBeenLastCalledWith({ page: 1, pageSize: DEFAULT_PAGE_SIZE })
    expect((screen.getByTestId('transactions-type') as HTMLSelectElement).value).toBe('')
    expect((screen.getByTestId('transactions-user') as HTMLInputElement).value).toBe('')
  })

  it('paginates with prev/next and shows page info', async () => {
    const { api, listTransactions } = makeApi((query) => {
      const page = query?.page ?? 1
      return Promise.resolve(
        result({
          rows: [entry({ id: `page-${page}` })],
          page,
          total: 45,
          totalPages: 3,
        }),
      )
    })
    renderPage({ api })
    await screen.findByTestId('transaction-row-page-1')
    expect((screen.getByTestId('transactions-prev') as HTMLButtonElement).disabled).toBe(true)
    expect((screen.getByTestId('transactions-next') as HTMLButtonElement).disabled).toBe(false)
    expect(screen.getByTestId('transactions-page-info').textContent).toContain('1')
    expect(screen.getByTestId('transactions-page-info').textContent).toContain('3')
    expect(screen.getByTestId('transactions-total').textContent).toContain('45')

    fireEvent.click(screen.getByTestId('transactions-next'))
    await screen.findByTestId('transaction-row-page-2')
    expect(listTransactions).toHaveBeenLastCalledWith({ page: 2, pageSize: DEFAULT_PAGE_SIZE })
    expect((screen.getByTestId('transactions-prev') as HTMLButtonElement).disabled).toBe(false)

    fireEvent.click(screen.getByTestId('transactions-prev'))
    await screen.findByTestId('transaction-row-page-1')
    expect(listTransactions).toHaveBeenLastCalledWith({ page: 1, pageSize: DEFAULT_PAGE_SIZE })
  })

  it('disables both page buttons on a single-page result', async () => {
    const { api } = makeApi(always())
    renderPage({ api })
    await screen.findByTestId('transaction-row-tx-1')
    expect((screen.getByTestId('transactions-prev') as HTMLButtonElement).disabled).toBe(true)
    expect((screen.getByTestId('transactions-next') as HTMLButtonElement).disabled).toBe(true)
  })

  it('shows the empty state for no events (zeros are not an error)', async () => {
    const { api } = makeApi(always({ rows: [], total: 0, totalPages: 0 }))
    renderPage({ api })
    expect(await screen.findByTestId('transactions-empty')).toBeTruthy()
    expect(screen.getByTestId('transactions-empty').textContent).toBe(
      strings.ru.adminTransactionsEmpty,
    )
    expect(screen.queryByTestId('transactions-error')).toBeNull()
    expect(screen.queryByTestId('transactions-table')).toBeNull()
    expect((screen.getByTestId('transactions-export') as HTMLButtonElement).disabled).toBe(true)
  })

  it('shows a localized error and retries the request', async () => {
    const listTransactions = vi
      .fn()
      .mockResolvedValueOnce(result({ rows: [], total: 0, totalPages: 0, error: 'rls-denied' }))
      .mockResolvedValueOnce(result())
    const api: TransactionsAdminApi = { listTransactions }
    renderPage({ api })
    const alert = await screen.findByTestId('transactions-error')
    expect(alert.textContent).toBe(strings.ru.adminTransactionsError)
    expect(screen.queryByTestId('transactions-table')).toBeNull()
    fireEvent.click(screen.getByTestId('transactions-retry'))
    expect(await screen.findByTestId('transaction-row-tx-1')).toBeTruthy()
    expect(listTransactions).toHaveBeenCalledTimes(2)
    expect(listTransactions).toHaveBeenLastCalledWith({ page: 1, pageSize: DEFAULT_PAGE_SIZE })
  })

  it('maps the stable forbidden error code', async () => {
    const { api } = makeApi(always({ rows: [], total: 0, totalPages: 0, error: 'forbidden' }))
    renderPage({ api })
    expect((await screen.findByTestId('transactions-error')).textContent).toBe(
      strings.ru.adminTransactionsErrForbidden,
    )
  })

  it('shows an error when the api rejects', async () => {
    const listTransactions = vi.fn().mockRejectedValue(new Error('offline'))
    const api: TransactionsAdminApi = { listTransactions }
    renderPage({ api })
    expect((await screen.findByTestId('transactions-error')).textContent).toBe(
      strings.ru.adminTransactionsError,
    )
    expect(screen.getByTestId('transactions-retry')).toBeTruthy()
  })

  it('guards against double-next while a page request is pending', async () => {
    let resolvePage2!: (value: TransactionListResult) => void
    const listTransactions = vi.fn((query?: TransactionListQuery) => {
      if (query?.page === 2) {
        return new Promise<TransactionListResult>((resolve) => {
          resolvePage2 = resolve
        })
      }
      return Promise.resolve(result({ total: 45, totalPages: 3 }))
    })
    const api: TransactionsAdminApi = { listTransactions }
    renderPage({ api })
    await screen.findByTestId('transaction-row-tx-1')
    const next = screen.getByTestId('transactions-next') as HTMLButtonElement
    fireEvent.click(next)
    fireEvent.click(next)
    fireEvent.click(next)
    await waitFor(() =>
      expect(listTransactions).toHaveBeenCalledWith({ page: 2, pageSize: DEFAULT_PAGE_SIZE }),
    )
    expect(listTransactions.mock.calls.filter(([q]) => q?.page === 2)).toHaveLength(1)
    expect(next.disabled).toBe(true)
    await act(async () => {
      resolvePage2(
        result({ rows: [entry({ id: 'tx-2' })], page: 2, total: 45, totalPages: 3 }),
      )
    })
    expect(await screen.findByTestId('transaction-row-tx-2')).toBeTruthy()
    await waitFor(() =>
      expect((screen.getByTestId('transactions-next') as HTMLButtonElement).disabled).toBe(false),
    )
  })

  it('exports the currently listed rows as CSV', async () => {
    const rows = [
      entry({
        id: 'tx-csv',
        userId: 'user-1',
        type: 'purchase',
        item: 'Three-Card, "deluxe"',
        amount: 100,
        currency: 'RUB',
        createdAt: '2026-12-18T10:00:00.000Z',
      }),
    ]
    const { api } = makeApi(always({ rows }))
    renderPage({ api, lang: 'en' })
    await screen.findByTestId('transaction-row-tx-csv')
    fireEvent.click(screen.getByTestId('transactions-export'))
    expect(mockedCsvFileName).toHaveBeenCalledWith('transactions')
    expect(mockedDownloadCsv).toHaveBeenCalledTimes(1)
    expect(mockedDownloadCsv).toHaveBeenCalledWith(
      'transactions-2026-12-19.csv',
      'Type,User,Item,Amount,Currency,Created,ID\r\n' +
        'Purchase,user-1,"Three-Card, ""deluxe""",100,RUB,2026-12-18T10:00:00.000Z,tx-csv\r\n',
    )
  })
})

describe('transactions CSV builder (T-059)', () => {
  it('builds localized headers and maps rows including optional fields', () => {
    const rows = [
      entry({
        id: 'tx-1',
        userId: 'user-1',
        type: 'purchase',
        item: 'three-card',
        amount: 100,
        currency: 'RUB',
        createdAt: '2026-12-18T10:00:00.000Z',
      }),
      entry({
        id: 'tx-2',
        userId: null,
        type: 'stars_adjust',
        item: '',
        amount: undefined,
        currency: undefined,
        createdAt: '2026-12-17T09:00:00.000Z',
      }),
    ]
    expect(transactionsCsvRows(rows, 'en')).toEqual([
      ['Type', 'User', 'Item', 'Amount', 'Currency', 'Created', 'ID'],
      ['Purchase', 'user-1', 'three-card', 100, 'RUB', '2026-12-18T10:00:00.000Z', 'tx-1'],
      ['Stars adjust', '', '', '', '', '2026-12-17T09:00:00.000Z', 'tx-2'],
    ])
    expect(transactionsCsvRows(rows, 'ru')[0]).toEqual([
      'Тип',
      'Пользователь',
      'Объект',
      'Сумма',
      'Валюта',
      'Дата',
      'ID',
    ])
  })

  it('escapes CSV values via toCsv', () => {
    const rows = [entry({ id: 'tx-esc', item: 'a,b "c"\nline', amount: 5, currency: undefined })]
    const csv = buildTransactionsCsv(rows, 'en')
    expect(csv).toBe(
      'Type,User,Item,Amount,Currency,Created,ID\r\n' +
        'Purchase,user-1,"a,b ""c""\nline",5,,2026-12-18T10:00:00.000Z,tx-esc\r\n',
    )
  })
})
