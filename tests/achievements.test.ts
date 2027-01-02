import { forSale } from '../src/ui/shopItems'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { achievements, addCorrectCalls, available, pendingReveals, revealed, giveRewards, HIDDEN_BACKS, loadAchievements, met, recordAchievements, recordEarned, rewards, unlockedBy } from '../src/ui/achievements'
import { touchSkins } from '../src/ui/Settings'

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
    expect(met({ ...game, won: true, difficulty: 'expert' })).toEqual(['first-win', 'expert-win', 'hard-win'])
    expect(met({ ...game, won: true, difficulty: 'hard' })).toEqual(['first-win', 'hard-win'])
    expect(met({ ...game, difficulty: 'expert' })).toEqual([])
    expect(met({ ...game, correctCalls: 1 })).toEqual(['touch-call'])
    expect(met({ ...game, dailyStreak: 2 })).toEqual([])
    expect(met({ ...game, dailyStreak: 3 })).toEqual(['daily-three'])
    expect(met({ ...game, dailyStreak: 7 })).toEqual(['daily-three', 'daily-seven'])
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
  it('unlocks TOUCH skins from wins, lifetime calls, tier A and an Expert win', () => {
    expect(met({ ...game, won: true, totalWins: 9 })).toEqual(['first-win'])
    expect(met({ ...game, totalWins: 10 })).toEqual(['ten-wins'])
    expect(met({ ...game, totalCalls: 24 })).toEqual([])
    expect(met({ ...game, totalCalls: 25 })).toEqual(['touch-master'])
    expect(addCorrectCalls(20)).toBe(20)
    expect(addCorrectCalls(0)).toBe(20)
    expect(addCorrectCalls(5)).toBe(25)
    for (const skin of ['leather', 'coin', 'crystal', 'crown']) expect(available(skin)).toBe(false)
    // The club green is everyone's default button; the classic back too. The golden ace waits for an online win.
    expect(available('clubgreen')).toBe(true)
    expect(available('ace')).toBe(false)
    expect(available('classic')).toBe(true)
    recordAchievements({ ...game, won: true, difficulty: 'expert', totalWins: 10, totalCalls: 25 })
    expect(['leather', 'coin', 'ace', 'royal'].map(v => available(v))).toEqual([true, true, false, true])
    expect(recordEarned(['online-win'])).toEqual(['online-win'])
    expect(available('ace')).toBe(true)
    expect(recordEarned(['tier-a'])).toEqual(['tier-a'])
    expect(recordEarned(['tier-a'])).toEqual([])
    expect(available('crystal')).toBe(true)
  })
  it('opens the champion crown with the monthly cup, once', () => {
    expect(available('crown')).toBe(false)
    expect(unlockedBy('crown')?.id).toBe('tournament-champion')
    expect(recordEarned(['tournament-champion'])).toEqual(['tournament-champion'])
    expect(available('crown')).toBe(true)
    expect(recordEarned(['tournament-champion'])).toEqual([])
  })
  it('promises nothing that does not exist yet', () => {
    expect(achievements.filter(a => a.soon || /soon/i.test(a.detail))).toEqual([])
  })
  it('keeps only the club green button free; the golden ace is earned online, and every other button is sold', () => {
    for (const [skin] of touchSkins) if (skin !== 'clubgreen') expect(forSale(skin)).toBeDefined()
    expect(unlockedBy('clubgreen')).toBeUndefined()
    expect(forSale('clubgreen')).toBeUndefined()
    expect(available('clubgreen')).toBe(true)
    expect(unlockedBy('ace')?.id).toBe('online-win')
    for (const skin of ['leather', 'coin', 'crystal', 'crown']) expect(unlockedBy(skin)).toBeDefined()
    expect(rewards(achievements.find(a => a.id === 'expert-win')!).map(u => u.value)).toEqual(['royal'])
  })
  it('opens a shop item once the wallet owns it, and keeps what was in use when the wallet first appears', () => {
    localStorage.clear()
    localStorage.setItem('touch-preferences-v1', JSON.stringify({ tableColor: 'photo', cardBack: 'classic' }))
    vi.resetModules()
    return import('../src/ui/achievements').then(fresh => {
      expect(fresh.available('photo')).toBe(true)
      expect(fresh.available('wood')).toBe(false)
      expect(fresh.available('silk')).toBe(false)
      expect(fresh.available('emerald')).toBe(true)
      expect(JSON.parse(localStorage.getItem('touch-wallet-v1')!).kept).toEqual(['table:photo'])
    })
  })
  it('gives the money-only suit backs only to players whose wallet owns them', () => {
    localStorage.clear()
    localStorage.setItem('touch-wallet-v1', JSON.stringify({ coins: 0, ace: 0, champion: 0, owned: ['back:onyxspade'], recent: [], computerToday: 0 }))
    vi.resetModules()
    return import('../src/ui/achievements').then(fresh => {
      expect(['rubyheart', 'silverclub', 'onyxspade', 'emeralddiamond'].map(v => fresh.available(v))).toEqual([false, false, true, false])
    })
  })
  it('queues a reveal for each new card back, once', () => {
    expect(pendingReveals()).toEqual([])
    recordEarned(['hard-win', 'fast-win'])
    expect(pendingReveals()).toEqual(['crimson', 'onyx'])
    recordEarned(['hard-win'])
    revealed('crimson')
    expect(pendingReveals()).toEqual(['onyx'])
    expect(['crimson', 'onyx', 'aurora'].map(v => available(v))).toEqual([true, true, false])
  })
  it('opens the gift of an easy achievement from the envelope instead of the reveal', () => {
    recordEarned(['ten-wins'])
    expect(pendingReveals()).toEqual([])
    const packs = JSON.parse(localStorage.getItem('touch-packs-v1') ?? '[]')
    expect(packs.at(-1)).toMatchObject({ seal: 'envelope', items: ['back:deco', 'skin:leather'], coins: 15 })
  })
  it('opens the hidden card backs on this device without earning their achievements', () => {
    expect(HIDDEN_BACKS.map(value => available(value))).toEqual([false, false])
    giveRewards(HIDDEN_BACKS)
    expect(HIDDEN_BACKS.map(value => available(value))).toEqual([true, true])
    expect(available('royal')).toBe(false)
    expect(loadAchievements()).toEqual({})
  })
})
