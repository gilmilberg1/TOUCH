/** Times in the owner's zone: event schedules, days and hours of the statistics are all Israel time. */
export const ZONE = 'Asia/Jerusalem'
const parts = (ms: number) => Object.fromEntries(new Intl.DateTimeFormat('en-US', {
  timeZone: ZONE, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', weekday: 'short',
}).formatToParts(ms).map(p => [p.type, p.value])) as Record<string, string>
/** "YYYY-MM-DD" in Israel. */
export const zoneDay = (ms: number) => { const p = parts(ms); return `${p.year}-${p.month}-${p.day}` }
/** The hour of the day (0–23) and the weekday (0 = Sunday) in Israel. */
export const zoneHour = (ms: number) => Number(parts(ms).hour)
export const zoneWeekday = (ms: number) => ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(parts(ms).weekday)
/** The UTC time of a wall-clock time in Israel (daylight saving included). */
export function zoneTime(year: number, month: number, day: number, hour: number, minute: number) {
  let guess = Date.UTC(year, month - 1, day, hour, minute)
  for (let i = 0; i < 2; i++) {
    const p = parts(guess)
    const shown = Date.UTC(Number(p.year), Number(p.month) - 1, Number(p.day), Number(p.hour), Number(p.minute))
    guess += Date.UTC(year, month - 1, day, hour, minute) - shown
  }
  return guess
}
/** The next time after `after` that falls on `weekday` (0 = Sunday) at `minute` minutes past midnight, Israel time. */
export function nextWeekly(after: number, weekday: number, minute: number) {
  for (let i = 0; i < 8; i++) {
    const p = parts(after + i * 86_400_000)
    const at = zoneTime(Number(p.year), Number(p.month), Number(p.day), Math.floor(minute / 60), minute % 60)
    if (zoneWeekday(at) === weekday && at > after) return at
  }
  throw new Error('No weekly time found')
}
/** "YYYY-MM-DD" days back from `day`, oldest first. */
export function daysBack(day: string, count: number) {
  const [y, m, d] = day.split('-').map(Number)
  return Array.from({ length: count }, (_, i) => new Date(Date.UTC(y, m - 1, d - (count - 1 - i))).toISOString().slice(0, 10))
}
