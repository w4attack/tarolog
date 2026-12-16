import { describe, it, expect } from 'vitest'
import { spreads, getSpread } from './spreads'

const CANON: [key: string, count: number][] = [
  ['card-of-the-day', 1],
  ['single-pull', 1],
  ['three-card', 3],
  ['horseshoe', 7],
  ['celtic-cross', 10],
]

describe('spread definitions (T-012)', () => {
  it('contains exactly the 5 canonical spreads', () => {
    expect(spreads.map((s) => s.key).sort()).toEqual(CANON.map(([k]) => k).sort())
    expect(spreads).toHaveLength(5)
  })

  it('each spread has the canon card count', () => {
    for (const [key, count] of CANON) {
      const spread = getSpread(key)
      expect(spread, key).toBeDefined()
      expect(spread!.cardCount, key).toBe(count)
      expect(spread!.positions, key).toHaveLength(count)
      expect(spread!.cardCount, key).toBeLessThanOrEqual(78)
    }
  })

  it('positions are numbered sequentially from 1', () => {
    for (const spread of spreads) {
      expect(spread.positions.map((p) => p.index), spread.key).toEqual(
        Array.from({ length: spread.cardCount }, (_, i) => i + 1),
      )
    }
  })

  it('every spread and position has RU and EN names and meanings', () => {
    for (const spread of spreads) {
      expect(spread.nameRu.trim(), `${spread.key} nameRu`).not.toBe('')
      expect(spread.nameEn.trim(), `${spread.key} nameEn`).not.toBe('')
      for (const p of spread.positions) {
        expect(p.nameRu.trim(), `${spread.key}#${p.index} nameRu`).not.toBe('')
        expect(p.nameEn.trim(), `${spread.key}#${p.index} nameEn`).not.toBe('')
        expect(p.meaningRu.trim(), `${spread.key}#${p.index} meaningRu`).not.toBe('')
        expect(p.meaningEn.trim(), `${spread.key}#${p.index} meaningEn`).not.toBe('')
      }
    }
  })

  it('three-card is past-present-future; horseshoe and celtic cross follow canon roles', () => {
    const three = getSpread('three-card')!
    expect(three.positions[0].meaningEn.toLowerCase()).toContain('past')
    expect(three.positions[1].meaningEn.toLowerCase()).toContain('present')
    expect(three.positions[2].meaningEn.toLowerCase()).toContain('future')

    const horse = getSpread('horseshoe')!
    const horseRoles = ['past', 'present', 'hidden', 'obstacle', 'advice', 'path', 'outcome']
    horseRoles.forEach((role, i) => {
      expect(horse.positions[i].meaningEn.toLowerCase(), `horseshoe#${i + 1}`).toContain(role)
    })

    const celtic = getSpread('celtic-cross')!
    const celticRoles = [
      'present', 'challenge', 'root', 'recent', 'best', 'near future',
      'self', 'environment', 'hopes', 'final',
    ]
    celticRoles.forEach((role, i) => {
      expect(celtic.positions[i].meaningEn.toLowerCase(), `celtic#${i + 1}`).toContain(role)
    })
  })

  it('getSpread returns undefined for unknown key', () => {
    expect(getSpread('no-such-spread')).toBeUndefined()
  })
})
