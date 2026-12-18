import { deck } from '../content/deck'
import { getSpread } from '../content/spreads'

export type Orientation = 'upright' | 'reversed'

export interface DrawnCard {
  cardKey: string
  orientation: Orientation
}

export interface SpreadDraw {
  spreadKey: string
  cards: DrawnCard[]
}

/** Canonical share of reversed cards in a draw (tarot-canon skill: ≈ 1/3). */
export const REVERSED_RATIO = 1 / 3

/** Small deterministic PRNG (mulberry32) so draws are reproducible by seed. */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function randomSeed(): number {
  return Math.floor(Math.random() * 0x100000000)
}

/**
 * Draw a spread: shuffle the full deck, take the spread's card count without
 * replacement, assign one card per position in order, and roll orientation
 * per card at the canonical ≈1/3 reversed ratio. Same seed = same draw.
 */
export function drawSpread(spreadKey: string, seed: number = randomSeed()): SpreadDraw {
  const spread = getSpread(spreadKey)
  if (!spread) throw new Error(`Unknown spread: ${spreadKey}`)
  if (!Number.isInteger(spread.cardCount) || spread.cardCount < 1 || spread.cardCount > deck.length) {
    throw new Error(`Invalid card count for spread: ${spreadKey}`)
  }

  const rand = mulberry32(seed)
  const keys = deck.map((c) => c.key)
  for (let i = keys.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1))
    const tmp = keys[i]
    keys[i] = keys[j]
    keys[j] = tmp
  }

  const cards: DrawnCard[] = keys.slice(0, spread.cardCount).map((cardKey) => ({
    cardKey,
    orientation: rand() < REVERSED_RATIO ? 'reversed' : 'upright',
  }))

  return { spreadKey, cards }
}
