import type { AiDifficulty } from '../ai'
import { today } from './progress'

/** Local achievements. Some unlock a table color, a card back or a TOUCH button skin. */

const KEY = 'touch-achievements-v1'
const CALLS = 'touch-correct-calls-v1'
const GIFTS = 'touch-gifts-v1'

export type AchievementId = 'first-win' | 'expert-win' | 'touch-call' | 'daily-seven' | 'fast-win'
  | 'ten-wins' | 'touch-master' | 'tier-a' | 'midnight-cup' | 'tournament-champion'
export type Unlock = ({ kind: 'table'; value: 'royal' | 'midnight' } | { kind: 'back'; value: 'jade' | 'onyx' | 'laurel' }
  | { kind: 'skin'; value: 'leather' | 'coin' | 'ace' | 'crystal' | 'crown' }) & { label: string }
/** `soon` marks an achievement no game can award yet; it is shown but stays locked. */
export type Achievement = { id: AchievementId; title: string; detail: string; unlock?: Unlock; skin?: Unlock; soon?: boolean }

export const achievements: readonly Achievement[] = [
  { id: 'first-win', title: 'First win', detail: 'Win a game against the computer.' },
  { id: 'expert-win', title: 'Expert beaten', detail: 'Win against the Expert computer.', unlock: { kind: 'table', value: 'royal', label: 'Royal purple table' },
    skin: { kind: 'skin', value: 'ace', label: 'Golden ace TOUCH button' } },
  { id: 'touch-call', title: 'Sharp eye', detail: 'Make a correct TOUCH call.', unlock: { kind: 'back', value: 'jade', label: 'Jade card back' } },
  { id: 'daily-seven', title: 'Seven-day streak', detail: 'Win the daily deal seven days in a row.', unlock: { kind: 'table', value: 'midnight', label: 'Midnight table' } },
  { id: 'fast-win', title: 'Quick hands', detail: 'Win a game in under five minutes.', unlock: { kind: 'back', value: 'onyx', label: 'Onyx card back' } },
  { id: 'ten-wins', title: 'Ten wins', detail: 'Win ten games against the computer.', unlock: { kind: 'skin', value: 'leather', label: 'Leather TOUCH button' } },
  { id: 'touch-master', title: 'TOUCH master', detail: 'Make 25 correct TOUCH calls.', unlock: { kind: 'skin', value: 'coin', label: 'Gold coin TOUCH button' } },
  { id: 'tier-a', title: 'Tier A', detail: 'Reach online rating tier A (1500+).', unlock: { kind: 'skin', value: 'crystal', label: 'Amethyst TOUCH button' } },
  { id: 'midnight-cup', title: 'Midnight Cup', detail: 'Win the Midnight Cup exhibition final.',
    unlock: { kind: 'back', value: 'laurel', label: 'Midnight Laurel' } },
  { id: 'tournament-champion', title: 'Champion', detail: 'Win first place in an official TOUCH tournament (coming soon).', soon: true,
    unlock: { kind: 'skin', value: 'crown', label: 'Crown TOUCH button' } },
]

/** Every reward an achievement gives. */
export const rewards = (a: Achievement): Unlock[] => [a.unlock, a.skin].filter((u): u is Unlock => !!u)

/** What a finished game against the computer showed. */
export type Facts = { won: boolean; difficulty: AiDifficulty; seconds: number; correctCalls: number; dailyStreak: number
  /** Lifetime wins against the computer and lifetime correct TOUCH calls, this game included. */
  totalWins?: number; totalCalls?: number }
/** Unlock dates by achievement. */
export type Earned = { [K in AchievementId]?: string }

/** The achievements a single game meets, whether or not they were already earned. */
export function met(facts: Facts): AchievementId[] {
  const ids: AchievementId[] = []
  if (facts.won) ids.push('first-win')
  if (facts.won && facts.difficulty === 'expert') ids.push('expert-win')
  if (facts.correctCalls > 0) ids.push('touch-call')
  if (facts.dailyStreak >= 7) ids.push('daily-seven')
  if (facts.won && facts.seconds < 300) ids.push('fast-win')
  if ((facts.totalWins ?? 0) >= 10) ids.push('ten-wins')
  if ((facts.totalCalls ?? 0) >= 25) ids.push('touch-master')
  return ids
}

export function loadAchievements(): Earned {
  try { return JSON.parse(localStorage.getItem(KEY) || '{}') as Earned } catch { return {} }
}

/** Add this game's correct TOUCH calls to the lifetime count and return the new total. */
export function addCorrectCalls(count: number): number {
  let total = 0
  try { total = Math.max(0, Number(localStorage.getItem(CALLS)) || 0) + count; if (count) localStorage.setItem(CALLS, String(total)) } catch { total = count }
  return total
}

/** Store what this game earned and return only the achievements that are new. */
export function recordAchievements(facts: Facts, date = today()): AchievementId[] {
  return recordEarned(met(facts), date)
}

/** Store achievements earned outside a game against the computer (an online tier, for example). */
export function recordEarned(ids: AchievementId[], date = today()): AchievementId[] {
  const earned = loadAchievements()
  const fresh = ids.filter(id => !earned[id] && !achievements.find(a => a.id === id)?.soon)
  if (fresh.length) {
    for (const id of fresh) earned[id] = date
    try { localStorage.setItem(KEY, JSON.stringify(earned)) } catch { /* Storage is optional. */ }
  }
  return fresh
}

/** The achievement that unlocks a table color, card back or TOUCH skin, if one does. */
export function unlockedBy(value: string) {
  return achievements.find(a => rewards(a).some(u => u.value === value))
}
/** Rewards opened on this device without earning their achievement (the owner's hidden unlock). */
export function loadGifts(): string[] {
  try { const gifts = JSON.parse(localStorage.getItem(GIFTS) || '[]'); return Array.isArray(gifts) ? gifts.filter(g => typeof g === 'string') : [] } catch { return [] }
}
/** Opens rewards on this device; the achievements themselves stay unearned. */
export function giveRewards(values: string[]) {
  try { localStorage.setItem(GIFTS, JSON.stringify([...new Set([...loadGifts(), ...values])])) } catch { /* Storage is optional. */ }
}
/** The card backs opened by tapping the game version seven times in About. */
export const HIDDEN_BACKS = ['jade', 'onyx']
/** Whether a table color, card back or TOUCH skin may be chosen. */
export function available(value: string, earned: Earned = loadAchievements()) {
  const by = unlockedBy(value)
  return !by || !!earned[by.id] || loadGifts().includes(value)
}
