import { describe, it, expect, vi } from 'vitest'
import type { SupabaseClient } from '@supabase/supabase-js'
import { createAdminApis } from './runtime'

function makeClient() {
  const rpc = vi.fn(async () => ({ data: [], error: null }))
  return { client: { rpc } as unknown as SupabaseClient, rpc }
}

describe('runtime stars admin wiring (T-961)', () => {
  it('exposes starsAdmin with the signed-in role', async () => {
    const m = makeClient()
    const apis = createAdminApis(m.client, 'owner', 'owner-1')
    expect(typeof apis.starsAdmin?.listUsers).toBe('function')
    expect(typeof apis.starsAdmin?.issue).toBe('function')
    expect(typeof apis.starsAdmin?.adjust).toBe('function')
    await apis.starsAdmin!.listUsers()
    expect(m.rpc).toHaveBeenCalledWith('admin_list_star_profiles')
  })

  it('blocks non-adjuster roles at the service before any RPC call', async () => {
    const m = makeClient()
    const apis = createAdminApis(m.client, 'moderator', 'mod-1')
    expect(await apis.starsAdmin?.listUsers()).toEqual({ rows: [], error: 'forbidden' })
    expect(await apis.starsAdmin?.issue('u1', 5)).toEqual({ error: 'forbidden' })
    expect(m.rpc).not.toHaveBeenCalled()
  })
})
