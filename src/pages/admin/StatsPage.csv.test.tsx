import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { LangProvider, type Lang } from '../../i18n/lang'
import { strings } from '../../i18n/strings'
import type { StatsAdminApi, StatsResult } from '../../api/admin/statsAdmin'
import { csvFileName, downloadCsv } from '../../ui/csv'
import StatsPage, { buildStatsCsv, statsCsvRows } from './StatsPage'

vi.mock('../../ui/csv', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../ui/csv')>()
  return {
    ...actual,
    downloadCsv: vi.fn(() => true),
    csvFileName: vi.fn(() => 'stats-2026-12-19.csv'),
  }
})

const mockedDownloadCsv = vi.mocked(downloadCsv)
const mockedCsvFileName = vi.mocked(csvFileName)

beforeEach(() => {
  mockedDownloadCsv.mockClear()
  mockedDownloadCsv.mockReturnValue(true)
  mockedCsvFileName.mockClear()
  mockedCsvFileName.mockReturnValue('stats-2026-12-19.csv')
})

afterEach(cleanup)

function sample(overrides: Partial<StatsResult> = {}): StatsResult {
  return {
    period: '7d',
    isDemo: true,
    from: '2026-12-13T00:00:00.000Z',
    to: '2026-12-19T12:00:00.000Z',
    currencyTotals: [{ currency: 'RUB', amount: 150 }],
    activeUsers: 2,
    totalDraws: 4,
    popularSpreads: [
      { key: 'three-card', nameRu: 'Три карты', nameEn: 'Three-Card', count: 3 },
      { key: 'horseshoe', nameRu: 'Подкова', nameEn: 'Horseshoe', count: 1 },
    ],
    totalUsers: 5,
    ...overrides,
  }
}

function renderPage(api: StatsAdminApi, lang: Lang = 'en') {
  return render(
    <MemoryRouter>
      <LangProvider initialLang={lang}>
        <StatsPage api={api} currentRole="owner" />
      </LangProvider>
    </MemoryRouter>,
  )
}

describe('StatsPage CSV export (T-059)', () => {
  it('builds localized EN rows with summary repeated per popular spread', () => {
    const rows = statsCsvRows(sample(), 'en')
    expect(rows).toEqual([
      ['Period', 'From', 'To', 'Active users', 'Draws', 'Revenue (demo)', 'Spread', 'Count'],
      [
        '7 days',
        '2026-12-13T00:00:00.000Z',
        '2026-12-19T12:00:00.000Z',
        2,
        4,
        '150 RUB',
        'Three-Card',
        3,
      ],
      [
        '7 days',
        '2026-12-13T00:00:00.000Z',
        '2026-12-19T12:00:00.000Z',
        2,
        4,
        '150 RUB',
        'Horseshoe',
        1,
      ],
    ])
  })

  it('emits RU headers and a single summary row when there are no popular spreads', () => {
    const rows = statsCsvRows(
      sample({ period: 'all', from: null, currencyTotals: [], popularSpreads: [] }),
      'ru',
    )
    expect(rows[0]).toEqual([
      'Период',
      'С',
      'По',
      'Активные пользователи',
      'Расклады',
      'Выручка (демо)',
      'Расклад',
      'Количество',
    ])
    expect(rows).toHaveLength(2)
    expect(rows[1]).toEqual([
      'Всё время',
      '',
      '2026-12-19T12:00:00.000Z',
      2,
      4,
      '0',
      '',
      '',
    ])
    expect(buildStatsCsv(sample({ popularSpreads: [] }), 'en')).toBe(
      'Period,From,To,Active users,Draws,Revenue (demo),Spread,Count\r\n' +
        '7 days,2026-12-13T00:00:00.000Z,2026-12-19T12:00:00.000Z,2,4,150 RUB,,\r\n',
    )
  })

  it('downloads a dated CSV when the export button is clicked', async () => {
    const data = sample()
    const api: StatsAdminApi = { getStats: vi.fn(async () => data) }
    renderPage(api, 'en')
    const button = await screen.findByTestId('stats-export')
    expect(button.textContent).toBe(strings.en.adminStatsExport)
    fireEvent.click(button)
    await waitFor(() => expect(mockedDownloadCsv).toHaveBeenCalledTimes(1))
    expect(mockedCsvFileName).toHaveBeenCalledWith('stats')
    expect(mockedDownloadCsv).toHaveBeenCalledWith(
      'stats-2026-12-19.csv',
      buildStatsCsv(data, 'en'),
    )
  })
})
