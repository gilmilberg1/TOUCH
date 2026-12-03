import type { AiDifficulty } from '../ai'
import { today } from './progress'

/** Local achievements. Some unlock a table color or a card back. */

const KEY = 'touch-achievements-v1'

export type AchievementId = 'first-win' | 'expert-win' | 'touch-call' | 'daily-seven' | 'fast-win'
export type Unlock = ({ kind: 'table'; value: 'royal' | 'midnight' } | { kind: 'back'; value: 'jade' | 'onyx' }) & { label: string }
export type Achievement = { id: AchievementId; title: string; detail: string; unlock?: Unlock }

export const achievements: readonly Achievement[] = [
  { id: 'first-win', title: 'First win', detail: 'Win a game against the computer.' },
  { id: 'expert-win', title: 'Expert beaten', detail: 'Win against the Expert computer.', unlock: { kind: 'table', value: 'royal', label: 'Royal purple table' } },
  { id: 'touch-call', title: 'Sharp eye', detail: 'Make a correct TOUCH call.', unlock: { kind: 'back', value: 'jade', label: 'Jade card back' } },
  { id: 'daily-seven', title: 'Seven-day streak', detail: 'Win the daily deal seven days in a row.', unlock: { kind: 'table', value: 'midnight', label: 'Midnight table' } },
  { id: 'fast-win', title: 'Quick hands', detail: 'Win a game in under five minutes.', unlock: { kind: 'back', value: 'onyx', label: 'Onyx card back' } },
]

/** What a finished game against the computer showed. */
export type Facts = { won: boolean; difficulty: AiDifficulty; seconds: number; correctCalls: number; dailyStreak: number }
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
  return ids
}

export function loadAchievements(): Earned {
  try { return JSON.parse(localStorage.getItem(KEY) || '{}') as Earned } catch { return {} }
}

/** Store what this game earned and return only the achievements that are new. */
export function recordAchievements(facts: Facts, date = today()): AchievementId[] {
  const earned = loadAchievements()
  const fresh = met(facts).filter(id => !earned[id])
  if (fresh.length) {
    for (const id of fresh) earned[id] = date
    try { localStorage.setItem(KEY, JSON.stringify(earned)) } catch { /* Storage is optional. */ }
  }
  return fresh
}

/** The achievement that unlocks a table color or card back, if one does. */
export function unlockedBy(value: string) {
  return achievements.find(a => a.unlock?.value === value)
}
/** Whether a table color or card back may be chosen. */
export function available(value: string, earned: Earned = loadAchievements()) {
  const by = unlockedBy(value)
  return !by || !!earned[by.id]
}
