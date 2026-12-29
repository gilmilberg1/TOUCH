import { beforeEach, describe, expect, it } from 'vitest'
import { createGame } from '../src/engine'
import { clearSaved, dailySeed, liveStreak, loadDaily, loadSaved, recordDaily, recordResult, saveGame, today, totals } from '../src/ui/progress'

const store = new Map<string, string>()
beforeEach(() => {
  store.clear()
  globalThis.localStorage = {
    getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v),
    removeItem: (k: string) => void store.delete(k), clear: () => store.clear(), key: () => null, length: 0,
  } as Storage
})

describe('player progress', () => {
  it('saves and restores a round, and forgets it when cleared', () => {
    const state = createGame(5)
    saveGame({ state, difficulty: 'hard', elapsed: 90_000 })
    expect(loadSaved()?.state).toEqual(state)
    expect(loadSaved()?.difficulty).toBe('hard')
    clearSaved()
    expect(loadSaved()).toBeUndefined()
  })
  it('ignores a finished or corrupt save', () => {
    saveGame({ state: { ...createGame(5), end: { kind: 'win', player: 0 } }, difficulty: 'easy', elapsed: 1 })
    expect(loadSaved()).toBeUndefined()
    store.set('touch-saved-game-v1', '{not json')
    expect(loadSaved()).toBeUndefined()
  })
  it('tracks wins, streaks and best times per difficulty', () => {
    expect(recordResult('normal', 'win', 300)).toMatchObject({ newBest: true, streak: 1 })
    expect(recordResult('normal', 'win', 400)).toMatchObject({ newBest: false, streak: 2 })
    expect(recordResult('normal', 'win', 200).newBest).toBe(true)
    const lost = recordResult('normal', 'loss', 100)
    expect(lost).toMatchObject({ newBest: false, streak: 0 })
    expect(lost.record).toMatchObject({ played: 4, wins: 3, bestStreak: 3, bestTime: 200 })
    recordResult('expert', 'draw', 50)
    expect(totals()).toEqual({ played: 5, wins: 3 })
  })
  it('gives every player the same daily seed and keeps a day streak', () => {
    expect(dailySeed('2026-12-03')).toBe(dailySeed('2026-12-03'))
    expect(dailySeed('2026-12-03')).not.toBe(dailySeed('2026-12-04'))
    expect(today(new Date(2026, 0, 5))).toBe('2026-01-05')
    expect(recordDaily('2026-12-29', true, 100).streak).toBe(1) // Tuesday
    expect(recordDaily('2026-12-30', true, 100).streak).toBe(2)
    expect(recordDaily('2026-12-30', false, 100).streak).toBe(2) // only the first attempt counts
    expect(liveStreak(loadDaily(), '2026-12-31')).toBe(2)
    expect(liveStreak(loadDaily(), '2027-01-01')).toBe(0) // a weekday was missed
    expect(recordDaily('2027-01-01', true, 100).streak).toBe(1) // Friday
  })
  it('keeps the daily streak over Shabbat and a two-day Yom Tov instead of breaking it', () => {
    // Friday 1 January 2027, then Shabbat 2 January without a game: Sunday still continues the run.
    expect(recordDaily('2027-01-01', true, 100).streak).toBe(1)
    expect(liveStreak(loadDaily(), '2027-01-03')).toBe(1)
    expect(recordDaily('2027-01-03', true, 100).streak).toBe(2)
    // Rosh Hashana 2027 falls on Saturday 2 and Sunday 3 October: Friday's run reaches Monday.
    expect(recordDaily('2027-10-01', true, 100).streak).toBe(1)
    expect(liveStreak(loadDaily(), '2027-10-04')).toBe(1)
    expect(recordDaily('2027-10-04', true, 100).streak).toBe(2)
  })
})
