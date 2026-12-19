import { describe, it, expect, vi, afterEach } from 'vitest'
import { render, screen, fireEvent, cleanup, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { LangProvider, type Lang } from '../../i18n/lang'
import { STAFF_ROLES, type Role } from '../../api/roles'
import type { CatalogSpread } from '../../catalog/catalog'
import type { GrantSpreadResult, GrantsAdminApi } from '../../api/admin/grantsAdmin'
import GrantPage from './GrantPage'

afterEach(cleanup)

const SPREADS: CatalogSpread[] = [
  {
    key: 'celtic-cross',
    name: 'Кельтский крест',
    cardCount: 10,
    positions: [],
    price: null,
  },
  {
    key: 'three-card',
    name: 'Три карты',
    cardCount: 3,
    positions: [],
    price: null,
  },
]

const SPREADS_EN: CatalogSpread[] = [
  { key: 'celtic-cross', name: 'Celtic Cross', cardCount: 10, positions: [], price: null },
  { key: 'three-card', name: 'Three-Card', cardCount: 3, positions: [], price: null },
]

function makeApi(result: GrantSpreadResult = { status: 'granted' }): GrantsAdminApi {
  return { grantSpread: vi.fn().mockResolvedValue(result) }
}

function renderGrant(
  options: {
    lang?: Lang
    api?: GrantsAdminApi
    currentRole?: Role | null
    spreads?: CatalogSpread[]
    staffId?: string
  } = {},
) {
  const { lang = 'ru', api, currentRole = 'admin', spreads, staffId = 'staff-1' } = options
  return render(
    <MemoryRouter>
      <LangProvider initialLang={lang}>
        <GrantPage api={api} currentRole={currentRole} spreads={spreads} staffId={staffId} />
      </LangProvider>
    </MemoryRouter>,
  )
}

function fillForm(userId: string, spreadKey?: string) {
  fireEvent.change(screen.getByTestId('grant-user-id'), { target: { value: userId } })
  if (spreadKey) {
    fireEvent.change(screen.getByTestId('grant-spread'), { target: { value: spreadKey } })
  }
}

function submit() {
  fireEvent.click(screen.getByTestId('grant-submit'))
}

describe('GrantPage (T-053)', () => {
  it('renders the grant form with localized RU spreads', () => {
    renderGrant({ spreads: SPREADS })
    expect(screen.getByTestId('grant-page')).toBeTruthy()
    expect(screen.getByText('Ручная выдача расклада')).toBeTruthy()
    const select = screen.getByTestId('grant-spread') as HTMLSelectElement
    expect(Array.from(select.options).map((o) => [o.value, o.text])).toEqual([
      ['celtic-cross', 'Кельтский крест'],
      ['three-card', 'Три карты'],
    ])
    expect(select.value).toBe('celtic-cross')
  })

  it('uses the catalog spreads by default, localized RU and EN', () => {
    renderGrant({ currentRole: 'admin' })
    const ru = screen.getByTestId('grant-page').textContent ?? ''
    expect(ru).toContain('Кельтский крест')
    cleanup()
    renderGrant({ currentRole: 'admin', lang: 'en' })
    const en = screen.getByTestId('grant-page').textContent ?? ''
    expect(en).toContain('Celtic Cross')
    expect(en).not.toMatch(/[А-Яа-яЁё]/)
  })

  it('shows English UI with no Cyrillic leak', () => {
    renderGrant({ lang: 'en', spreads: SPREADS_EN })
    expect(screen.getByText('Manual spread grant')).toBeTruthy()
    const select = screen.getByTestId('grant-spread') as HTMLSelectElement
    expect(Array.from(select.options).map((o) => o.text)).toEqual(['Celtic Cross', 'Three-Card'])
    expect(screen.getByTestId('grant-page').textContent ?? '').not.toMatch(/[А-Яа-яЁё]/)
  })

  it('grants a spread: calls the API and shows the success state (AC-12.1)', async () => {
    const api = makeApi({ status: 'granted' })
    renderGrant({ api, spreads: SPREADS, staffId: 'staff-9' })
    fillForm('user-1', 'three-card')
    submit()
    expect(await screen.findByTestId('grant-success')).toBeTruthy()
    expect(api.grantSpread).toHaveBeenCalledWith({
      userId: 'user-1',
      spreadKey: 'three-card',
      staffId: 'staff-9',
    })
    const button = screen.getByTestId('grant-submit') as HTMLButtonElement
    expect(button.disabled).toBe(false)
  })

  it('shows the already-unlocked message for a duplicate grant (AC-12.2 edge)', async () => {
    const api = makeApi({ status: 'already-unlocked' })
    renderGrant({ api, spreads: SPREADS })
    fillForm('user-1')
    submit()
    const already = await screen.findByTestId('grant-already')
    expect(already.textContent).toContain('уже открыт')
    expect(screen.queryByTestId('grant-success')).toBeNull()
  })

  it('shows localized mapped errors and falls back to a generic error', async () => {
    const forbidden = makeApi({ status: 'error', error: 'forbidden' })
    renderGrant({ api: forbidden, spreads: SPREADS })
    fillForm('user-1')
    submit()
    expect((await screen.findByRole('alert')).textContent).toContain('Недостаточно прав')
    cleanup()

    const generic = makeApi({ status: 'error', error: 'boom' })
    renderGrant({ api: generic, spreads: SPREADS, lang: 'en' })
    fillForm('user-1')
    submit()
    const alert = await screen.findByRole('alert')
    expect(alert.textContent).toContain('Could not grant access')
    expect(alert.textContent ?? '').not.toMatch(/[А-Яа-яЁё]/)
  })

  it('shows a localized error without an API instead of crashing', async () => {
    renderGrant({ spreads: SPREADS, lang: 'en' })
    fillForm('user-1')
    submit()
    const alert = await screen.findByRole('alert')
    expect(alert.textContent).toContain('unavailable')
    expect(alert.textContent ?? '').not.toMatch(/[А-Яа-яЁё]/)
  })

  it('shows a localized error when the API rejects', async () => {
    const api: GrantsAdminApi = {
      grantSpread: vi.fn().mockRejectedValue(new Error('network down')),
    }
    renderGrant({ api, spreads: SPREADS })
    fillForm('user-1')
    submit()
    expect((await screen.findByRole('alert')).textContent).toContain('Не удалось выдать доступ')
    await waitFor(() =>
      expect((screen.getByTestId('grant-submit') as HTMLButtonElement).disabled).toBe(false),
    )
  })

  it('validates empty user and spread before calling the API', async () => {
    const api = makeApi()
    renderGrant({ api, spreads: SPREADS })
    submit()
    expect((await screen.findByRole('alert')).textContent).toContain('Укажите ID пользователя')
    expect(api.grantSpread).not.toHaveBeenCalled()

    fillForm('user-1')
    fireEvent.change(screen.getByTestId('grant-spread'), { target: { value: '' } })
    submit()
    expect((await screen.findByRole('alert')).textContent).toContain('Выберите расклад')
    expect(api.grantSpread).not.toHaveBeenCalled()
  })

  it('refuses guests and plain users on the page', async () => {
    for (const role of [null, 'user'] as const) {
      const api = makeApi()
      renderGrant({ api, currentRole: role, spreads: SPREADS })
      expect((await screen.findByRole('alert')).textContent).toContain('Недостаточно прав')
      expect(screen.queryByTestId('grant-submit')).toBeNull()
      expect(api.grantSpread).not.toHaveBeenCalled()
      cleanup()
    }
  })

  it.each(STAFF_ROLES)('renders the form for staff role %s', (role) => {
    renderGrant({ api: makeApi(), currentRole: role, spreads: SPREADS })
    expect(screen.queryByRole('alert')).toBeNull()
    expect(screen.getByTestId('grant-submit')).toBeTruthy()
  })

  it('guards against double submit while a grant is pending', async () => {
    let resolveGrant: (value: GrantSpreadResult) => void = () => {}
    const pending = new Promise<GrantSpreadResult>((resolve) => {
      resolveGrant = resolve
    })
    const api: GrantsAdminApi = { grantSpread: vi.fn().mockReturnValue(pending) }
    renderGrant({ api, spreads: SPREADS })
    fillForm('user-1')
    submit()
    submit()
    submit()
    expect(api.grantSpread).toHaveBeenCalledTimes(1)
    const button = screen.getByTestId('grant-submit') as HTMLButtonElement
    expect(button.disabled).toBe(true)
    expect(button.textContent).toContain('Выдаём')
    resolveGrant({ status: 'granted' })
    expect(await screen.findByTestId('grant-success')).toBeTruthy()
    await waitFor(() => expect(button.disabled).toBe(false))
  })
})
