import type { SupabaseClient } from '@supabase/supabase-js'
import type { WeeklyClaim, WeeklyDb } from './weekly'

function mapClaim(row: Record<string, unknown>): WeeklyClaim {
  return {
    weekStart: String(row.week_start),
    spreadKey:
      row.spread_key === null || row.spread_key === undefined ? null : String(row.spread_key),
  }
}

export function createSupabaseWeeklyDb(client: SupabaseClient, userId: string): WeeklyDb {
  return {
    async findClaim(weekStart) {
      const { data, error } = await client
        .from('weekly_claims')
        .select('*')
        .eq('user_id', userId)
        .eq('week_start', weekStart)
        .maybeSingle()
      if (error || !data) return null
      return mapClaim(data as Record<string, unknown>)
    },
    async insertClaim(input) {
      const { data, error } = await client
        .from('weekly_claims')
        .insert({ user_id: userId, week_start: input.weekStart, spread_key: input.spreadKey })
        .select()
        .single()
      if (error) {
        if (error.code === '23505') {
          const { data: existing, error: findError } = await client
            .from('weekly_claims')
            .select('*')
            .eq('user_id', userId)
            .eq('week_start', input.weekStart)
            .maybeSingle()
          if (findError || !existing) return { error: findError?.message ?? error.message }
          return { claim: mapClaim(existing as Record<string, unknown>), conflict: true }
        }
        return { error: error.message }
      }
      if (!data) return { error: 'claim-insert-failed' }
      return { claim: mapClaim(data as Record<string, unknown>) }
    },
  }
}
