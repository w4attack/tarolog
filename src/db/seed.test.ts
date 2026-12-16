import { describe, it, expect } from 'vitest'
import { readFileSync, existsSync } from 'node:fs'
import { generateSeedSql } from '../../scripts/generate-seed'
import { deck } from '../content/deck'
import { meanings } from '../content/meanings'
import { spreads } from '../content/spreads'

const SEED_PATH = 'supabase/seed.sql'

function loadSeed(): string {
  expect(existsSync(SEED_PATH), `${SEED_PATH} must exist (run: npm run seed:generate)`).toBe(true)
  return readFileSync(SEED_PATH, 'utf8')
}

/** Value-tuple rows of the `insert into <table> ...;` statement (line-based: texts contain `;`). */
function rowsOf(sql: string, table: string): string[] {
  const rows: string[] = []
  let active = false
  for (const line of sql.split('\n')) {
    if (/^insert into /i.test(line)) {
      active = new RegExp(`^insert into ${table}\\b`, 'i').test(line)
      continue
    }
    if (!active) continue
    if (/^\s*\(/.test(line)) {
      rows.push(line)
      if (/;\s*$/.test(line)) active = false
    } else if (line.trim() !== '' && !line.startsWith('--')) {
      active = false
    }
  }
  return rows
}

describe('database seed (T-022)', () => {
  const seed = loadSeed()

  it('is up to date with the M1 content (regenerate after content changes)', () => {
    expect(seed).toBe(generateSeedSql())
  })

  it('seeds all 78 deck cards with meanings', () => {
    const rows = rowsOf(seed, 'deck_cards')
    expect(rows).toHaveLength(78)
    expect(rows).toHaveLength(deck.length)
    for (const card of deck) {
      expect(seed, card.key).toContain(`('${card.key}'`)
      const m = meanings[card.key]
      expect(seed, `${card.key} upright`).toContain(m.uprightRu.slice(0, 30))
      expect(seed, `${card.key} reversed`).toContain(m.reversedRu.slice(0, 30))
    }
    expect(seed).not.toContain('undefined')
    expect(seed).not.toContain("'null'")
  })

  it('seeds all 5 spreads with every position', () => {
    const spreadRows = rowsOf(seed, 'spreads')
    const positionRows = rowsOf(seed, 'spread_positions')
    expect(spreadRows).toHaveLength(5)
    expect(spreadRows).toHaveLength(spreads.length)
    const totalPositions = spreads.reduce((n, s) => n + s.positions.length, 0)
    expect(positionRows).toHaveLength(totalPositions)
    for (const spread of spreads) {
      expect(seed, spread.key).toContain(`('${spread.key}'`)
      expect(seed, `${spread.key} count`).toContain(`${spread.cardCount}`)
    }
  })

  it('seeds default feature flags and app config', () => {
    const flags = rowsOf(seed, 'feature_flags')
    const config = rowsOf(seed, 'app_config')
    expect(flags.length).toBeGreaterThanOrEqual(2)
    expect(config.length).toBeGreaterThanOrEqual(2)
    expect(seed).toContain("('stars_spending', false")
    expect(seed).toContain('weekly_mode')
    expect(seed).toContain('week_boundary')
  })
})
