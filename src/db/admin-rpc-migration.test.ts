import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

const sql = readFileSync(resolve(process.cwd(), 'supabase/migrations/0004_admin_rpc.sql'), 'utf8')

const FUNCTIONS = [
  'admin_list_profiles',
  'admin_get_profile',
  'admin_update_role',
  'admin_update_user_blocked',
  'admin_count_profiles',
  'admin_grant_spread',
]

function functionBlock(name: string): string {
  const re = new RegExp(
    `create\\s+or\\s+replace\\s+function\\s+public\\.${name}\\s*\\([^)]*\\)[\\s\\S]*?as\\s+\\$\\$`,
    'i',
  )
  return re.exec(sql)?.[0] ?? ''
}

function functionBody(name: string): string {
  const start = new RegExp(
    `create\\s+or\\s+replace\\s+function\\s+public\\.${name}\\s*\\([^)]*\\)`,
    'i',
  ).exec(sql)
  if (!start) return ''
  const rest = sql.slice(start.index)
  const end = /\$\$;/i.exec(rest)
  return end ? rest.slice(0, end.index + end[0].length) : rest
}

describe('admin RPC migration (T-959 draft)', () => {
  it('defines the six admin RPC functions as security definer with a safe search path', () => {
    for (const name of FUNCTIONS) {
      const block = functionBlock(name)
      expect(block, `${name} header missing`).not.toBe('')
      expect(block.toLowerCase()).toContain('security definer')
      expect(block.toLowerCase()).toMatch(/set\s+search_path\s*=\s*public/)
    }
  })

  it('checks auth.uid() and blocked state inside every function', () => {
    for (const name of FUNCTIONS) {
      const body = functionBody(name)
      expect(body, `${name} missing auth.uid()`).toContain('auth.uid()')
      expect(body, `${name} missing blocked-state check`).toContain('is_blocked')
    }
  })

  it('exposes list/get only to staff and reads email from auth.users', () => {
    const list = functionBody('admin_list_profiles')
    expect(list).toContain('auth.users')
    expect(list).toMatch(/coalesce\(u\.email/i)
    const get = functionBody('admin_get_profile')
    expect(get).toContain("actor.role in ('owner', 'admin', 'moderator', 'support')")
  })

  it('enforces the role-change matrix server-side', () => {
    const body = functionBody('admin_update_role')
    expect(body).toContain("'owner-protected'")
    expect(body).toContain("'self-change'")
    expect(body).toContain("'cannot-modify-admin'")
    expect(body).toContain("'invalid-role'")
    expect(body).toMatch(/p_user_id\s*=\s*auth\.uid\(\)/)
  })

  it('protects the owner and prevents admin self-blocking in admin_update_user_blocked', () => {
    const body = functionBody('admin_update_user_blocked')
    expect(body).toContain("'owner-protected'")
    expect(body).toMatch(/v_actor_role\s*=\s*'admin'/)
    expect(body).toMatch(/p_user_id\s*=\s*auth\.uid\(\)/)
  })

  it('keeps support out of admin_count_profiles', () => {
    const body = functionBody('admin_count_profiles')
    expect(body).toContain("('owner', 'admin', 'moderator')")
    expect(body).not.toContain("'support'")
  })

  it('makes admin_grant_spread atomic and uses auth.uid() for staff attribution', () => {
    const body = functionBody('admin_grant_spread')
    expect(body).not.toContain('p_staff_id')
    expect(body).toContain('insert into public.entitlements')
    expect(body).toContain('insert into public.transaction_log')
    expect(body).toMatch(/v_actor\s+(?:uuid\s+)?:=\s*auth\.uid\(\)/)
    expect(body).toContain("'already-unlocked'")
    expect(body).toContain("'granted'")
    expect(body).toContain('on conflict')
  })

  it('revokes execute from public/anon and grants it only to authenticated for every RPC', () => {
    for (const name of FUNCTIONS) {
      const revoke = new RegExp(
        `revoke\\s+all\\s+on\\s+function\\s+public\\.${name}\\s*\\([^)]*\\)\\s+from\\s+public,\\s*anon(?:\\s*,\\s*authenticated)?\\s*;`,
        'i',
      )
      const grant = new RegExp(
        `grant\\s+execute\\s+on\\s+function\\s+public\\.${name}\\s*\\([^)]*\\)\\s+to\\s+authenticated\\s*;`,
        'i',
      )
      expect(sql, `${name} missing revoke`).toMatch(revoke)
      expect(sql, `${name} missing grant`).toMatch(grant)
    }
  })
})
