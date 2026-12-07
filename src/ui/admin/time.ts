import { ZONE, zoneTime } from '../../../server/clock'
export { ZONE, zoneTime }

const formatters = new Map<string, Intl.DateTimeFormat>()
const format = (language: string, options: Intl.DateTimeFormatOptions) => {
  const key = language + JSON.stringify(options)
  if (!formatters.has(key)) formatters.set(key, new Intl.DateTimeFormat(language === 'he' ? 'he-IL' : 'en-GB', { timeZone: ZONE, ...options }))
  return formatters.get(key)!
}
/** "Thu 7 Dec, 21:00" in Israel time. */
export const when = (ms: number, language: string) => format(language, { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(ms)
export const clockTime = (ms: number, language: string) => format(language, { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(ms)
export const dayLabel = (day: string, language: string) => format(language, { weekday: 'short', day: 'numeric' }).format(new Date(day + 'T12:00:00Z'))
/** The value of a datetime-local field for a time, shown in Israel time. */
export function fieldValue(ms: number) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: ZONE, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' })
    .formatToParts(ms).map(x => [x.type, x.value]))
  return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}`
}
/** A datetime-local value read as Israel time. */
export function fromField(value: string) {
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(value)
  return m ? zoneTime(+m[1], +m[2], +m[3], +m[4], +m[5]) : NaN
}
/** Today's (or, once passed, tomorrow's) `hour`:00 in Israel. */
export function tonightAt(hour: number, now = Date.now()) {
  const [y, mo, d] = fieldValue(now).slice(0, 10).split('-').map(Number)
  const today = zoneTime(y, mo, d, hour, 0)
  return today > now + 60_000 ? today : today + 86_400_000
}
/** `hour`:00 Israel time, `days` days from today. */
export function dayAt(days: number, hour: number, now = Date.now()) {
  const [y, mo, d] = fieldValue(now + days * 86_400_000).slice(0, 10).split('-').map(Number)
  return zoneTime(y, mo, d, hour, 0)
}
/** "in 2h 05m", "in 3d 4h", "12m ago". */
export function relative(ms: number, now: number, he: boolean) {
  const diff = ms - now, abs = Math.abs(diff), m = Math.floor(abs / 60_000), h = Math.floor(m / 60), d = Math.floor(h / 24)
  const span = d ? (he ? `${d} ימ׳ ${h % 24} שע׳` : `${d}d ${h % 24}h`) : h ? (he ? `${h} שע׳ ${m % 60} דק׳` : `${h}h ${String(m % 60).padStart(2, '0')}m`)
    : m ? (he ? `${m} דק׳` : `${m}m`) : (he ? 'רגע' : 'moments')
  return diff >= 0 ? (he ? `בעוד ${span}` : `in ${span}`) : (he ? `לפני ${span}` : `${span} ago`)
}
export const WEEKDAYS: [string, string][] = [['Sunday', 'ראשון'], ['Monday', 'שני'], ['Tuesday', 'שלישי'], ['Wednesday', 'רביעי'], ['Thursday', 'חמישי'], ['Friday', 'שישי'], ['Saturday', 'שבת']]
