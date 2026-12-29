import type { AiDifficulty } from '../ai'
import { liveStreak, loadDaily, loadStats, today, totals } from './progress'
import { ACHIEVEMENT_COINS, forSale } from './shopItems'
import { addPack } from './packs'
import { earnAchievements, owns } from './wallet'
import { soldForMoney } from './money'

/** Local achievements. Some unlock a table color, a card back or a TOUCH button skin, and each pays coins into the wallet. */

const KEY = 'touch-achievements-v1'
const CALLS = 'touch-correct-calls-v1'
const GIFTS = 'touch-gifts-v1'
const REVEALS = 'touch-reveals-v1'

export type AchievementId = 'first-win' | 'expert-win' | 'touch-call' | 'daily-seven' | 'fast-win'
  | 'ten-wins' | 'touch-master' | 'tier-a' | 'midnight-cup' | 'tournament-champion'
  | 'hard-win' | 'daily-three' | 'online-win' | 'sapphire-cup' | 'ivory-classic'
export type Unlock = ({ kind: 'table'; value: 'royal' | 'midnight' }
  | { kind: 'back'; value: 'jade' | 'onyx' | 'laurel' | 'deco' | 'guilloche' | 'crimson' | 'aurora' | 'zellige' | 'ivory' }
  | { kind: 'skin'; value: 'leather' | 'coin' | 'crystal' | 'crown' | 'ace' }) & { label: string }
/** `soon` marks an achievement no game can award yet; it is shown but stays locked. */
export type Achievement = { id: AchievementId; title: string; detail: string; unlock?: Unlock; skin?: Unlock; soon?: boolean }

export const achievements: readonly Achievement[] = [
  { id: 'first-win', title: 'First win', detail: 'Win a game against the computer.' },
  { id: 'expert-win', title: 'Expert beaten', detail: 'Win against the Expert computer.', unlock: { kind: 'table', value: 'royal', label: 'Royal purple table' } },
  { id: 'touch-call', title: 'Sharp eye', detail: 'Make a correct TOUCH call.', unlock: { kind: 'back', value: 'jade', label: 'Jade card back' } },
  { id: 'daily-seven', title: 'Seven-day streak', detail: 'Win the daily deal seven days in a row.', unlock: { kind: 'table', value: 'midnight', label: 'Midnight table' } },
  { id: 'fast-win', title: 'Quick hands', detail: 'Win a game in under five minutes.', unlock: { kind: 'back', value: 'onyx', label: 'Onyx card back' } },
  { id: 'hard-win', title: 'Hard beaten', detail: 'Win against the Hard computer or stronger.', unlock: { kind: 'back', value: 'crimson', label: 'Crimson Crown card back' } },
  { id: 'daily-three', title: 'Three-day streak', detail: 'Win the daily deal three days in a row.', unlock: { kind: 'back', value: 'guilloche', label: 'Guilloche card back' } },
  { id: 'ten-wins', title: 'Ten wins', detail: 'Win ten games against the computer.', unlock: { kind: 'back', value: 'deco', label: 'Art Deco card back' },
    skin: { kind: 'skin', value: 'leather', label: 'Leather TOUCH button' } },
  { id: 'online-win', title: 'Across the table', detail: 'Win a round against a real player online.', unlock: { kind: 'back', value: 'aurora', label: 'Aurora card back' },
    skin: { kind: 'skin', value: 'ace', label: 'Golden ace TOUCH button' } },
  { id: 'touch-master', title: 'TOUCH master', detail: 'Make 25 correct TOUCH calls.', unlock: { kind: 'skin', value: 'coin', label: 'Gold coin TOUCH button' } },
  { id: 'tier-a', title: 'Tier A', detail: 'Reach online rating tier A (1500+).', unlock: { kind: 'skin', value: 'crystal', label: 'Amethyst TOUCH button' } },
  { id: 'midnight-cup', title: 'Midnight Cup', detail: 'Win the Midnight Cup event.',
    unlock: { kind: 'back', value: 'laurel', label: 'Midnight Laurel' } },
  { id: 'sapphire-cup', title: 'Sapphire Cup', detail: 'Win the Sapphire Cup event.', unlock: { kind: 'back', value: 'zellige', label: 'Zellige card back' } },
  { id: 'ivory-classic', title: 'Ivory Classic', detail: 'Win the Ivory Classic event.', unlock: { kind: 'back', value: 'ivory', label: 'Ivory & Emerald card back' } },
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
  if (facts.won && (facts.difficulty === 'hard' || facts.difficulty === 'expert')) ids.push('hard-win')
  if (facts.dailyStreak >= 3) ids.push('daily-three')
  if (facts.correctCalls > 0) ids.push('touch-call')
  if (facts.dailyStreak >= 7) ids.push('daily-seven')
  if (facts.won && facts.seconds < 300) ids.push('fast-win')
  if ((facts.totalWins ?? 0) >= 10) ids.push('ten-wins')
  if ((facts.totalCalls ?? 0) >= 25) ids.push('touch-master')
  return ids
}

/** Achievements most players reach early; their gifts open from the TOUCH envelope. */
export const ENVELOPE_ACHIEVEMENTS = new Set<string>(['first-win', 'touch-call', 'daily-three', 'ten-wins', 'online-win'])

export function loadAchievements(): Earned {
  try { return JSON.parse(localStorage.getItem(KEY) || '{}') as Earned } catch { return {} }
}

/** Lifetime correct TOUCH calls on this device. */
export function loadCorrectCalls(): number {
  try { return Math.max(0, Number(localStorage.getItem(CALLS)) || 0) } catch { return 0 }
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
    // Every achievement also pays coins into the wallet (once, by the server).
    earnAchievements(fresh)
    // The easy achievements' gifts open from the TOUCH envelope; the others keep the card back reveal.
    for (const id of fresh.filter(id => ENVELOPE_ACHIEVEMENTS.has(id)))
      addPack({ seal: 'envelope', items: rewards(achievements.find(a => a.id === id)!).map(u => u.kind + ':' + u.value), coins: ACHIEVEMENT_COINS[id] })
    const backs = fresh.filter(id => !ENVELOPE_ACHIEVEMENTS.has(id))
      .flatMap(id => rewards(achievements.find(a => a.id === id)!).filter(u => u.kind === 'back').map(u => u.value))
    if (backs.length) queueReveals(backs)
  }
  return fresh
}

/** New card backs waiting for their reveal, oldest first. */
export function pendingReveals(): string[] {
  try { const list = JSON.parse(localStorage.getItem(REVEALS) || '[]'); return Array.isArray(list) ? list.filter(v => typeof v === 'string') : [] } catch { return [] }
}
function queueReveals(values: string[]) {
  try { localStorage.setItem(REVEALS, JSON.stringify([...new Set([...pendingReveals(), ...values])])) } catch { /* Storage is optional. */ }
  if (typeof window !== 'undefined') window.dispatchEvent(new Event('touch-reveal'))
}
/** The reveal of a card back was shown. */
export function revealed(value: string) {
  try { localStorage.setItem(REVEALS, JSON.stringify(pendingReveals().filter(v => v !== value))) } catch { /* Storage is optional. */ }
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
/** Whether a table color, card back or TOUCH skin may be chosen: free, earned, gifted or bought with coins. */
export function available(value: string, earned: Earned = loadAchievements()) {
  const by = unlockedBy(value), price = forSale(value), money = soldForMoney(value)
  if (!by && !price && !money) return true
  return (!!by && !by.soon && !!earned[by.id]) || loadGifts().includes(value) || ((!!price || money) && owns(value))
}

/**
 * How far this device is toward a measurable achievement, read from the records already kept (wins against
 * the computer, correct TOUCH calls, the live daily streak). Nothing for achievements without a count.
 */
export function achievementProgress(id: AchievementId): { now: number; goal: number } | undefined {
  const stats = loadStats(), wins = totals(stats).wins, calls = loadCorrectCalls(), streak = liveStreak(loadDaily())
  const at = (now: number, goal: number) => ({ now: Math.min(now, goal), goal })
  switch (id) {
    case 'first-win': return at(wins, 1)
    case 'ten-wins': return at(wins, 10)
    case 'expert-win': return at(stats.expert?.wins ?? 0, 1)
    case 'hard-win': return at((stats.hard?.wins ?? 0) + (stats.expert?.wins ?? 0), 1)
    case 'touch-call': return at(calls, 1)
    case 'touch-master': return at(calls, 25)
    case 'daily-three': return at(streak, 3)
    case 'daily-seven': return at(streak, 7)
    default: return undefined
  }
}

const SEEN_KEY = 'touch-achievements-seen'
/** Achievements earned but not yet opened on the Progress page: the badge on that tab. */
export function unseenAchievements(earned: Earned = loadAchievements()): number {
  let seen: string[] = []
  try { seen = JSON.parse(localStorage.getItem(SEEN_KEY) ?? '[]') as string[] } catch { /* Storage is optional. */ }
  return Object.keys(earned).filter(id => !seen.includes(id)).length
}
/** Called when the Progress page opens: everything earned so far counts as seen. */
export function markAchievementsSeen(earned: Earned = loadAchievements()) {
  try { localStorage.setItem(SEEN_KEY, JSON.stringify(Object.keys(earned))) } catch { /* Storage is optional. */ }
}
