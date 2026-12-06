import type { AchievementId } from './achievements'
import type { BackDesign } from './backs'

/** One heat starts every minute on the rehearsal server. */
export const HEAT_MS = 60_000
/** The simulated group stage and semifinals fill the first seconds of a heat (the server opens the final at +8 s). */
export const REVEAL = { groups: 1500, semis: 4500, final: 7000, board: 8000 } as const

/** The look and prize of a scheduled event. Events take turns heat by heat. */
export type EventTheme = {
  id: 'midnight' | 'phoenix' | 'ivory'
  name: string
  short: string
  achievement: AchievementId
  back: BackDesign
  deck: string
  tagline: string
}
export const eventThemes: readonly EventTheme[] = [
  { id: 'midnight', name: 'Midnight Cup', short: 'Midnight', achievement: 'midnight-cup', back: 'laurel', deck: 'Midnight Laurel',
    tagline: 'A night table, gold laurels and one champion.' },
  { id: 'phoenix', name: 'Phoenix Trophy', short: 'Phoenix', achievement: 'phoenix-trophy', back: 'phoenix', deck: 'Phoenix',
    tagline: 'Rise from the reserve. Burn through the final.' },
  { id: 'ivory', name: 'Ivory Classic', short: 'Ivory', achievement: 'ivory-classic', back: 'ivory', deck: 'Ivory & Emerald',
    tagline: 'Marble, emeralds and the oldest table manners.' },
]
/** The event that a heat starting at `starts` belongs to. */
export const themeFor = (starts: number) => eventThemes[Math.floor(starts / HEAT_MS) % eventThemes.length]
/** The start of the next heat after `now`. */
export const nextHeat = (now: number) => (Math.floor(now / HEAT_MS) + 1) * HEAT_MS

export type Entrant = { name: string; seed: string; me?: boolean; bot: boolean }
export type Row = Entrant & { played: number; won: number; drawn: number; lost: number; points: number }
export type Group = { name: 'A' | 'B'; rows: Row[]; results: { home: string; away: string; result: 'home' | 'away' | 'draw' }[] }
export type Match = { home: Entrant; away: Entrant; winner?: 'home' | 'away' }
export type Draw = { groups: [Group, Group]; semis: [Match, Match]; final: Match; champion?: Entrant }

const POOL = ['Ember', 'Atlas', 'Nova', 'Sable', 'Rook', 'Vega', 'Orion', 'Lyra', 'Jade', 'Onyx']
/** Group results by final place: [higher, lower, result]. Each template keeps the places in order with distinct points. */
const TEMPLATES: [number, number, 'home' | 'draw'][][] = [
  [[0, 1, 'home'], [0, 2, 'home'], [0, 3, 'home'], [1, 2, 'home'], [1, 3, 'home'], [2, 3, 'home']],
  [[0, 1, 'home'], [0, 2, 'home'], [0, 3, 'draw'], [1, 2, 'home'], [1, 3, 'home'], [2, 3, 'home']],
  [[0, 1, 'home'], [0, 2, 'draw'], [0, 3, 'home'], [1, 2, 'home'], [1, 3, 'home'], [2, 3, 'home']],
  [[0, 1, 'home'], [0, 2, 'home'], [0, 3, 'home'], [1, 2, 'home'], [1, 3, 'draw'], [2, 3, 'home']],
]
function random(seed: number) {
  let s = seed >>> 0 || 1
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 2 ** 32 }
}

/**
 * The bracket of one heat: two groups of four, the top two of each reach the semifinals (A1–B2, B1–A2),
 * and the player meets the server's final opponent. Only the final is real; the rest is a deterministic exhibition.
 * `elapsed` is the time since the heat started; results appear as the exhibition reaches them.
 */
export function drawFor(starts: number, opponent: string, me: string, elapsed: number, winner?: 'player' | 'bot'): Draw {
  const next = random(starts / HEAT_MS)
  const pool = POOL.filter(name => name !== opponent)
  for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(next() * (i + 1)); [pool[i], pool[j]] = [pool[j], pool[i]] }
  const entrant = (name: string, seed: string, mine = false): Entrant => ({ name, seed, bot: !mine, me: mine || undefined })
  const places: [Entrant[], Entrant[]] = [[entrant(me, 'A1', true)], [entrant(opponent, 'B1')]]
  for (let i = 0; i < 6; i++) places[i % 2].push(entrant(pool[i], (i % 2 ? 'B' : 'A') + (2 + (i >> 1))))
  const played = elapsed >= REVEAL.groups
  const groups = places.map((group, index) => {
    const template = TEMPLATES[Math.floor(next() * TEMPLATES.length)]
    const rows: Row[] = group.map(e => ({ ...e, played: 0, won: 0, drawn: 0, lost: 0, points: 0 }))
    const results: Group['results'] = []
    for (const [hi, lo, result] of template) {
      // Alternate which side is listed first so the fixtures do not all read "favourite at home".
      const flip = (hi + lo) % 2 === 1
      results.push({ home: group[flip ? lo : hi].name, away: group[flip ? hi : lo].name, result: result === 'draw' ? 'draw' : flip ? 'away' : 'home' })
      if (!played) continue
      rows[hi].played++; rows[lo].played++
      if (result === 'draw') { rows[hi].drawn++; rows[lo].drawn++; rows[hi].points++; rows[lo].points++ }
      else { rows[hi].won++; rows[lo].lost++; rows[hi].points += 3 }
    }
    // The seeding by place is kept until games are played; a played table is already in order.
    return { name: index ? 'B' : 'A', rows, results } as Group
  }) as [Group, Group]
  const [a, b] = places
  const semisDone = elapsed >= REVEAL.semis || !!winner
  const semis: [Match, Match] = [
    { home: a[0], away: b[1], winner: semisDone ? 'home' : undefined },
    { home: b[0], away: a[1], winner: semisDone ? 'home' : undefined },
  ]
  const final: Match = { home: a[0], away: b[0], winner: winner ? (winner === 'player' ? 'home' : 'away') : undefined }
  return { groups, semis, final, champion: winner ? (winner === 'player' ? a[0] : b[0]) : undefined }
}

/** "m:ss" for a countdown in milliseconds. */
export const countdown = (ms: number) => {
  const total = Math.max(0, Math.ceil(ms / 1000))
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`
}
