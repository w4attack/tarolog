import { describe, it, expect, vi } from 'vitest'
import type { SupabaseClient } from '@supabase/supabase-js'
import { createAdminApis } from './runtime'

function transactionClient(rows: unknown[]) {
  const range = vi.fn().mockResolvedValue({ data: rows, error: null, count: rows.length })
  const order = vi.fn(() => ({ range }))
  const select = vi.fn(() => ({ order }))
  const from = vi.fn((table: string) => {
    if (table === 'transaction_log') return { select }
    throw new Error(`unexpected table ${table}`)
  })
  return { client: { from } as unknown as SupabaseClient, from, select, order, range }
}

describe('runtime admin APIs (T-958)', () => {
  it('wires transaction_log staff reads through the live adapter', async () => {
    const m = transactionClient([
      {
        id: 'tx-1',
        user_id: 'user-1',
        type: 'grant',
        subject: 'three-card',
        amount: null,
        currency_code: null,
        staff_id: 'staff-1',
        meta: {},
        created_at: '2026-12-23T10:00:00.000Z',
      },
    ])
    const apis = createAdminApis(m.client, 'moderator')

    const result = await apis.transactionsAdmin?.listTransactions()

    expect(result?.rows).toHaveLength(1)
    expect(result?.rows[0]).toMatchObject({ id: 'tx-1', type: 'grant', item: 'three-card' })
    expect(result?.error).toBeUndefined()
    expect(m.from).toHaveBeenCalledWith('transaction_log')
  })

  it('denies transaction log access to roles excluded by the staff read policy', async () => {
    const m = transactionClient([])
    const apis = createAdminApis(m.client, 'support')

    const result = await apis.transactionsAdmin?.listTransactions()

    expect(result).toMatchObject({ rows: [], total: 0, error: 'forbidden' })
    expect(m.from).not.toHaveBeenCalled()
  })
})
