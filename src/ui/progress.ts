import type { GameState } from '../engine'
import type { AiDifficulty } from '../ai'
import { runReaches } from '../rest'

/** Local-only player progress: a resumable game against the computer, records per difficulty and the daily deal. */

const SAVE_KEY = 'touch-saved-game-v1'
const STATS_KEY = 'touch-stats-v1'
const DAILY_KEY = 'touch-daily-v1'

/** `learner` marks the assisted first game (Easy without changing the saved preference); `coaching` keeps its help on. */
export type SavedGame = { state: GameState; difficulty: AiDifficulty; elapsed: number; daily?: string; learner?: boolean; coaching?: boolean; savedAt: number }
export type Record = { played: number; wins: number; draws: number; streak: number; bestStreak: number; bestTime: number | null }
export type Stats = { [K in AiDifficulty]?: Record }
export type Daily = { last: string | null; streak: number; bestStreak: number; results: { [date: string]: { won: boolean; seconds: number } } }
export type Outcome = 'win' | 'loss' | 'draw'
export type Highlights = { record: Record; newBest: boolean; streak: number }

function read<T>(key: string): T | undefined {
  try {
    const raw = localStorage.getItem(key)
    return raw ? JSON.parse(raw) as T : undefined
  } catch { return undefined }
}
function write(key: string, value: unknown) {
  try { localStorage.setItem(key, JSON.stringify(value)) } catch { /* Storage is optional. */ }
}

export function loadSaved(): SavedGame | undefined {
  const saved = read<SavedGame>(SAVE_KEY)
  return saved && saved.state?.position && !saved.state.end ? saved : undefined
}
export function saveGame(game: Omit<SavedGame, 'savedAt'>) { write(SAVE_KEY, { ...game, savedAt: Date.now() }) }
export function clearSaved() { try { localStorage.removeItem(SAVE_KEY) } catch { /* optional */ } }

const blank = (): Record => ({ played: 0, wins: 0, draws: 0, streak: 0, bestStreak: 0, bestTime: null })
export const loadStats = (): Stats => read<Stats>(STATS_KEY) ?? {}
export function totals(stats: Stats = loadStats()) {
  return Object.values(stats).reduce((sum, r) => ({ played: sum.played + (r?.played ?? 0), wins: sum.wins + (r?.wins ?? 0) }), { played: 0, wins: 0 })
}

/** Record a finished game and report what is worth celebrating. */
export function recordResult(difficulty: AiDifficulty, outcome: Outcome, seconds: number): Highlights {
  const stats = loadStats()
  const before = stats[difficulty] ?? blank()
  const won = outcome === 'win'
  const newBest = won && (before.bestTime === null || seconds < before.bestTime)
  const streak = won ? before.streak + 1 : 0
  const record: Record = {
    played: before.played + 1,
    wins: before.wins + (won ? 1 : 0),
    draws: before.draws + (outcome === 'draw' ? 1 : 0),
    streak,
    bestStreak: Math.max(before.bestStreak, streak),
    bestTime: newBest ? seconds : before.bestTime,
  }
  write(STATS_KEY, { ...stats, [difficulty]: record })
  return { record, newBest, streak }
}

/** Local calendar date, e.g. 2026-12-03. Everyone playing on the same date gets the same deal. */
export function today(now = new Date()) {
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`
}
export function dailySeed(date: string) {
  let hash = 2166136261
  for (const char of 'touch-daily:' + date) hash = Math.imul(hash ^ char.charCodeAt(0), 16777619) >>> 0
  return hash
}
const blankDaily = (): Daily => ({ last: null, streak: 0, bestStreak: 0, results: {} })
export const loadDaily = (): Daily => read<Daily>(DAILY_KEY) ?? blankDaily()
/** A day counts once: the first finished attempt of each date is the one that is recorded. */
export function recordDaily(date: string, won: boolean, seconds: number): Daily {
  const daily = loadDaily()
  if (daily.results[date]) return daily
  // Shabbat and Yom Tov do not break the run: the days in between may all be rest days.
  const streak = won ? (runReaches(daily.last, date) ? daily.streak + 1 : 1) : 0
  const next: Daily = {
    last: won ? date : daily.last,
    streak,
    bestStreak: Math.max(daily.bestStreak, streak),
    results: { ...daily.results, [date]: { won, seconds } },
  }
  write(DAILY_KEY, next)
  return next
}
/** The streak still alive today: it counts if the last win was today, yesterday, or before a Shabbat or Yom Tov. */
export function liveStreak(daily: Daily, date = today()) {
  return daily.last === date || runReaches(daily.last, date) ? daily.streak : 0
}
