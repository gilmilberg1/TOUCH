import { beforeEach, describe, expect, it } from 'vitest'
import { available, met, recordAchievements } from '../src/ui/achievements'

const game = { won: false, difficulty: 'normal' as const, seconds: 900, correctCalls: 0, dailyStreak: 0 }
describe('achievements', () => {
  beforeEach(() => {
    const store = new Map<string, string>()
    globalThis.localStorage = {
      getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v),
      removeItem: (k: string) => void store.delete(k), clear: () => store.clear(), key: () => null, length: 0,
    }
  })
  it('meets each achievement only under its own condition', () => {
    expect(met(game)).toEqual([])
    expect(met({ ...game, won: true })).toEqual(['first-win'])
    expect(met({ ...game, won: true, difficulty: 'expert' })).toEqual(['first-win', 'expert-win'])
    expect(met({ ...game, difficulty: 'expert' })).toEqual([])
    expect(met({ ...game, correctCalls: 1 })).toEqual(['touch-call'])
    expect(met({ ...game, dailyStreak: 6 })).toEqual([])
    expect(met({ ...game, dailyStreak: 7 })).toEqual(['daily-seven'])
    expect(met({ ...game, seconds: 299 })).toEqual([])
    expect(met({ ...game, won: true, seconds: 299 })).toEqual(['first-win', 'fast-win'])
  })
  it('records new achievements once and unlocks their rewards', () => {
    expect(available('jade')).toBe(false)
    expect(available('emerald')).toBe(true)
    expect(recordAchievements({ ...game, won: true, correctCalls: 2 }, '2026-12-03')).toEqual(['first-win', 'touch-call'])
    expect(recordAchievements({ ...game, won: true, correctCalls: 1 }, '2026-12-04')).toEqual([])
    expect(available('jade')).toBe(true)
    expect(available('onyx')).toBe(false)
  })
})
