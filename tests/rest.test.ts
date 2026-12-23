import { describe, expect, it } from 'vitest'
import { nextRest, onlineClosed, restAt, restsAround } from '../src/rest'
import { zoneTime } from '../server/clock'

const local = (ms: number) => new Date(ms).toLocaleString('en-GB', { timeZone: 'Asia/Jerusalem', weekday: 'short', hour: '2-digit', minute: '2-digit' })

describe('Shabbat and Yom Tov in Israel', () => {
  it('starts at Jerusalem candle lighting and ends at havdalah, week by week', () => {
    const winter = nextRest(zoneTime(2026, 12, 23, 12, 0))
    expect(winter.kinds).toEqual(['shabbat'])
    expect(local(winter.start)).toBe('Fri 16:01')
    expect(local(winter.end)).toBe('Sat 17:21')
    const summer = nextRest(zoneTime(2027, 6, 16, 12, 0))
    expect(local(summer.start)).toBe('Fri 19:06')
    expect(local(summer.end)).toBe('Sat 20:29')
  })
  it('rests on Yom Tov too, and joins a holiday that runs into Shabbat', () => {
    // Rosh Hashana 5787 falls on Saturday and Sunday: one rest from Friday evening to Sunday night.
    const roshHashana = nextRest(zoneTime(2026, 9, 10, 12, 0))
    expect(roshHashana.kinds).toEqual(expect.arrayContaining(['rosh-hashana', 'shabbat']))
    expect(local(roshHashana.start)).toMatch(/^Fri 18:/)
    expect(local(roshHashana.end)).toMatch(/^Sun 19:/)
    // Yom Kippur 5788 on a Monday.
    expect(restAt(zoneTime(2027, 10, 11, 12, 0))?.kinds).toEqual(['yom-kippur'])
    // The first day of Pesach 5787, a Thursday.
    expect(restAt(zoneTime(2027, 4, 22, 12, 0))?.kinds).toEqual(['pesach'])
    expect(restAt(zoneTime(2027, 4, 20, 12, 0))).toBeUndefined()
  })
  it('closes online play half an hour before the rest', () => {
    const rest = nextRest(zoneTime(2026, 12, 23, 12, 0))
    expect(onlineClosed(rest.start - 31 * 60_000)).toBe(false)
    expect(onlineClosed(rest.start - 29 * 60_000)).toBe(true)
    expect(onlineClosed(rest.end + 60_000)).toBe(false)
    expect(restsAround(rest.start).every(r => r.start < r.end)).toBe(true)
  })
})
