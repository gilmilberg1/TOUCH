/**
 * Shabbat and Yom Tov in Israel: when TOUCH rests for players in Israel.
 * Times follow Jerusalem: rest starts at candle lighting (40 minutes before sunset on the eve)
 * and ends at havdalah (the sun 8.5 degrees below the horizon). Computed here, with no outside service.
 */

const LAT = 31.778, LON = 35.235
const MINUTE = 60_000, DAY = 86_400_000
/** Online play closes this long before the rest starts. */
export const ONLINE_CLOSES = 30 * MINUTE
/** The lobby tells players about the coming rest this long before. */
export const BANNER_BEFORE = 60 * MINUTE
/** A player at the table is warned this long before. */
export const NOTICE_BEFORE = 10 * MINUTE

export type RestKind = 'shabbat' | 'rosh-hashana' | 'yom-kippur' | 'sukkot' | 'shemini-atzeret' | 'pesach' | 'shavuot'
export type Rest = { start: number; end: number; kinds: RestKind[] }

const rad = Math.PI / 180
/** When the sun is `altitude` degrees on its way down, on a UTC calendar day (ms at 00:00 UTC). */
function sunDown(dayUtc: number, altitude: number) {
  const n = Math.round(dayUtc / DAY + 2440587.5 - 2451545.0 + 0.0008)
  const jStar = n - LON / 360
  const m = (357.5291 + 0.98560028 * jStar) % 360
  const c = 1.9148 * Math.sin(m * rad) + 0.02 * Math.sin(2 * m * rad) + 0.0003 * Math.sin(3 * m * rad)
  const l = (m + c + 180 + 102.9372) % 360
  const transit = 2451545.0 + jStar + 0.0053 * Math.sin(m * rad) - 0.0069 * Math.sin(2 * l * rad)
  const sinD = Math.sin(l * rad) * Math.sin(23.4397 * rad)
  const cosD = Math.cos(Math.asin(sinD))
  const cosW = (Math.sin(altitude * rad) - Math.sin(LAT * rad) * sinD) / (Math.cos(LAT * rad) * cosD)
  const w = Math.acos(Math.max(-1, Math.min(1, cosW))) / rad
  return Math.round(((transit + w / 360) - 2440587.5) * DAY)
}
/** Sunset and havdalah in Jerusalem on the given civil date. */
export const sunset = (y: number, m: number, d: number) => sunDown(Date.UTC(y, m - 1, d), -0.833)
export const havdalah = (y: number, m: number, d: number) => sunDown(Date.UTC(y, m - 1, d), -8.5)

const hebrew = new Intl.DateTimeFormat('en-u-ca-hebrew', { timeZone: 'UTC', month: 'long', day: 'numeric' })
/** The Yom Tov days of Israel (one day each, two for Rosh Hashana). */
const HOLIDAYS: Record<string, RestKind> = {
  'Tishri 1': 'rosh-hashana', 'Tishri 2': 'rosh-hashana', 'Tishri 10': 'yom-kippur', 'Tishri 15': 'sukkot',
  'Tishri 22': 'shemini-atzeret', 'Nisan 15': 'pesach', 'Nisan 21': 'pesach', 'Sivan 6': 'shavuot',
}
/** What makes a civil date a day of rest, if anything. */
function kindsOf(y: number, m: number, d: number): RestKind[] {
  const at = new Date(Date.UTC(y, m - 1, d, 12))
  const parts = hebrew.formatToParts(at)
  const key = parts.find(p => p.type === 'month')?.value + ' ' + parts.find(p => p.type === 'day')?.value
  const kinds: RestKind[] = []
  if (HOLIDAYS[key]) kinds.push(HOLIDAYS[key])
  if (at.getUTCDay() === 6) kinds.push('shabbat')
  return kinds
}

const israel = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jerusalem', year: 'numeric', month: '2-digit', day: '2-digit' })
/** The civil date in Israel at a moment. */
function israelDate(ms: number): [number, number, number] {
  const [y, m, d] = israel.format(ms).split('-').map(Number)
  return [y, m, d]
}

/** The rest periods that touch the days around a moment, joined when they run into each other. */
export function restsAround(ms: number): Rest[] {
  const [y, m, d] = israelDate(ms)
  const rests: Rest[] = []
  for (let offset = -3; offset <= 10; offset++) {
    const day = new Date(Date.UTC(y, m - 1, d + offset))
    const [dy, dm, dd] = [day.getUTCFullYear(), day.getUTCMonth() + 1, day.getUTCDate()]
    const kinds = kindsOf(dy, dm, dd)
    if (!kinds.length) continue
    const eve = new Date(Date.UTC(dy, dm - 1, dd - 1))
    const start = sunset(eve.getUTCFullYear(), eve.getUTCMonth() + 1, eve.getUTCDate()) - 40 * MINUTE
    const end = havdalah(dy, dm, dd)
    const last = rests[rests.length - 1]
    if (last && start <= last.end) { last.end = Math.max(last.end, end); last.kinds.push(...kinds.filter(k => !last.kinds.includes(k))) }
    else rests.push({ start, end, kinds: [...kinds] })
  }
  return rests
}
/** Whether a calendar date (YYYY-MM-DD) is a Shabbat or Yom Tov day: streaks wait over it instead of breaking. */
export function restDay(date: string) {
  const [y, m, d] = date.split('-').map(Number)
  return kindsOf(y, m, d).length > 0
}
/** The day before a calendar date (YYYY-MM-DD). */
export function dayBefore(date: string) {
  const [y, m, d] = date.split('-').map(Number)
  return new Date(Date.UTC(y, m - 1, d - 1)).toISOString().slice(0, 10)
}
/**
 * Whether a run of days whose last day was `last` still reaches `date`: `last` is the day before, or the days in
 * between are all Shabbat or Yom Tov (store review 2.0.169: the login and daily streaks do not break over them).
 */
export function runReaches(last: string | null, date: string) {
  if (!last) return false
  let day = dayBefore(date)
  for (let k = 0; k < 10; k++) {
    if (day === last) return true
    if (!restDay(day)) return false
    day = dayBefore(day)
  }
  return false
}
/** The rest in progress at a moment, if any. */
export const restAt = (ms: number) => restsAround(ms).find(r => r.start <= ms && ms < r.end)
/** The rest in progress or the next one. */
export const nextRest = (ms: number) => restsAround(ms).find(r => ms < r.end)!
/** Whether new online games are closed: from half an hour before the rest until it ends. */
export const onlineClosed = (ms: number) => restsAround(ms).some(r => r.start - ONLINE_CLOSES <= ms && ms < r.end)

/** Whether this device keeps Israel's time, which is how TOUCH knows a player is in Israel. */
export function inIsrael() {
  try {
    const forced = new URLSearchParams(location.search).get('rest-zone')
    if (forced) return forced === 'israel'
  } catch { /* not in a browser */ }
  try { return ['Asia/Jerusalem', 'Asia/Tel_Aviv'].includes(Intl.DateTimeFormat().resolvedOptions().timeZone) } catch { return false }
}
