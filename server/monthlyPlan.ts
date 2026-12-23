import { restAt } from '../src/rest'
/**
 * The monthly cup's calendar and bracket, as pure functions (no database, no clock of their own).
 *
 * - Registration is open for the first week of the month (Israel time).
 * - One knockout: the number of entrants only decides how many rounds there are. Empty seats up to the next
 *   power of two are filled by bots; nobody gets a free pass.
 * - One round a day, each in a 24-hour window. The round clock stops for Shabbat (Friday 16:00 to Saturday
 *   20:00, Israel time), and no Shabbat hours are offered.
 * - The final is on the last Sunday of the month at 21:00 Israel time.
 * - Players see the bracket as tables of 16: four rounds per table, a table's winner moves on to the next one.
 */
import { zoneTime, ZONE } from './clock'

export const HOUR = 3_600_000
/** A round's window, in hours of the round clock (Shabbat hours do not count). */
export const ROUND_HOURS = 24
/** A player who has not come this long after the agreed time loses the match. */
export const NO_SHOW_MS = 10 * 60_000
/** Rounds per table of 16. */
export const TABLE_ROUNDS = 4

const wall = (ms: number) => Object.fromEntries(new Intl.DateTimeFormat('en-US', {
  timeZone: ZONE, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', weekday: 'short',
}).formatToParts(ms).map(p => [p.type, p.value])) as Record<string, string>

/** "YYYY-MM" of a time, in Israel. */
export const monthOf = (ms: number) => { const p = wall(ms); return `${p.year}-${p.month}` }

/** True during Shabbat: Friday from 16:00 to Saturday 20:00, Israel time. */
export function isShabbat(ms: number) {
  // The same times the game rests in Israel: Jerusalem candle lighting to havdalah, Yom Tov included.
  return !!restAt(ms)
}

/** When registration opens and closes, and when the final is played, for the month "YYYY-MM". */
export function calendarOf(month: string) {
  const [year, m] = month.split('-').map(Number)
  const opens = zoneTime(year, m, 1, 0, 0)
  const closes = zoneTime(year, m, 8, 0, 0)
  const days = new Date(Date.UTC(year, m, 0)).getUTCDate()
  let final = 0
  for (let day = days; day > days - 7; day--) {
    const at = zoneTime(year, m, day, 21, 0)
    if (wall(at).weekday === 'Sun') { final = at; break }
  }
  return { opens, closes, final }
}

/** The end of a round window that opens at `opens`: 24 hours of the round clock, skipping Shabbat. */
export function windowEnd(opens: number) {
  let at = opens, counted = 0
  while (counted < ROUND_HOURS) { if (!isShabbat(at)) counted++; at += HOUR }
  return at
}

/** The whole hours a player can choose in a window: from the next whole hour, never in Shabbat. */
export function playableHours(opens: number, closes: number, now: number) {
  const hours: number[] = []
  for (let at = Math.ceil(Math.max(opens, now) / HOUR) * HOUR; at + HOUR <= closes; at += HOUR) if (!isShabbat(at)) hours.push(at)
  return hours
}

/** How many knockout rounds `entrants` players need (one at least). */
export const roundsFor = (entrants: number) => Math.max(1, Math.ceil(Math.log2(Math.max(2, entrants))))

/**
 * The bracket slot of each player in order of registration: the first players are spread as far apart as the
 * bracket allows (bit-reversed order), so while there are few people each meets a bot before meeting another person.
 */
export function spreadSlots(players: number, rounds: number) {
  const pairs = 2 ** (rounds - 1), order: number[] = []
  // Slot 2k meets 2k+1: the first half of the players take one seat of each pair, in spread order, then the rest.
  for (const side of [0, 1]) for (let k = 0; k < pairs; k++) order.push(2 * reverseBits(k, rounds - 1) + side)
  return order.slice(0, players)
}
function reverseBits(n: number, bits: number) { let r = 0; for (let b = 0; b < bits; b++) r = (r << 1) | ((n >> b) & 1); return r }

/** The table of 16 that holds a bracket slot in a round: its level (0 for the first four rounds) and its index. */
export function tableOf(slot: number, round: number) {
  const level = Math.floor(round / TABLE_ROUNDS)
  return { level, index: slot >> (TABLE_ROUNDS * (level + 1)) }
}
