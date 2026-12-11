import { describe, expect, it } from 'vitest'
import { botWait } from '../server/rooms'

const pause = { turn: [2200, 4800] as [number, number], step: 1100 }
/** A steady stream of pseudo-random numbers, so the spread can be measured. */
function stream(seed = 7) { let x = seed; return () => (x = (x * 16807) % 2147483647) / 2147483647 }

describe('bot pace', () => {
  it('looks at the table a while before the first move, unevenly', () => {
    const random = stream(), waits = Array.from({ length: 400 }, () => botWait(true, 0, 60_000, pause, random))
    expect(Math.min(...waits)).toBeGreaterThanOrEqual(2200)
    expect(Math.max(...waits)).toBeLessThanOrEqual(4800 + 2600)
    expect(new Set(waits).size).toBeGreaterThan(300)
    // Some turns start with a longer think.
    expect(waits.filter(w => w > 4800).length).toBeGreaterThan(20)
  })
  it('moves at uneven gaps with occasional hesitations, never a fixed beat', () => {
    const random = stream(3), waits = Array.from({ length: 400 }, () => botWait(false, 5_000, 60_000, pause, random))
    expect(Math.min(...waits)).toBeGreaterThanOrEqual(770)
    expect(new Set(waits).size).toBeGreaterThan(300)
    const hesitations = waits.filter(w => w > 1100 * 1.9 + 1100 * 1.5 - 1).length
    expect(hesitations).toBeGreaterThan(10)
    expect(hesitations).toBeLessThan(100)
  })
  it('quickens once half the turn clock is gone', () => {
    const random = stream(5)
    for (let i = 0; i < 200; i++) expect(botWait(false, 31_000, 60_000, pause, random)).toBeLessThanOrEqual(Math.round(1100 * 0.7))
  })
})
