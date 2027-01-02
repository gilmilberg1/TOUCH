import { createHash } from 'node:crypto'
import { DatabaseSync } from 'node:sqlite'
import { describe, expect, it } from 'vitest'
import { zoneTime } from '../server/clock'
import { MonthlyCups } from '../server/monthly'
import { HOUR, NO_SHOW_MS, calendarOf, isShabbat, playableHours, roundsFor, spreadSlots, tableOf, windowEnd } from '../server/monthlyPlan'

const token = (i: number) => i.toString(16).padStart(64, '0')
const profile = (name: string) => ({ name, tag: '1234' })

function setup(start: number) {
  let now = start
  const db = new DatabaseSync(':memory:')
  const opened: { seats: [string, string]; id: string }[] = []
  const seen = new Map<string, [boolean, boolean]>()
  const decided: [string, number][] = []
  const done: (string | undefined)[] = []
  const cups = new MonthlyCups(db, seats => { const id = String(opened.length + 1).padStart(32, '0'); opened.push({ seats, id }); return id },
    room => seen.get(room) ?? [false, false], (room, seat) => { decided.push([room, seat]) }, undefined, () => now)
  cups.onDone = (_, prize) => { done.push(prize) }
  return { cups, opened, seen, decided, done, at: (ms: number) => { now = ms }, advance: (ms: number) => { now += ms }, now: () => now }
}

describe('the monthly calendar', () => {
  it('opens registration for the first week and plays the final on the last Sunday at 21:00 Israel time', () => {
    const { opens, closes, final } = calendarOf('2027-01')
    expect(opens).toBe(zoneTime(2027, 1, 1, 0, 0))
    expect(closes).toBe(zoneTime(2027, 1, 8, 0, 0))
    expect(final).toBe(zoneTime(2027, 1, 31, 21, 0)) // 31 January 2027 is a Sunday
  })
  it('stops the round clock for Shabbat and offers no Shabbat hours', () => {
    // Jerusalem times that week: candle lighting Friday 16:11, havdalah Saturday 17:31.
    expect(isShabbat(zoneTime(2027, 1, 8, 16, 0))).toBe(false)
    expect(isShabbat(zoneTime(2027, 1, 8, 16, 30))).toBe(true)
    expect(isShabbat(zoneTime(2027, 1, 9, 17, 0))).toBe(true)
    expect(isShabbat(zoneTime(2027, 1, 9, 18, 0))).toBe(false)
    // A window opening Friday at noon: 5 hours before Shabbat, Shabbat paused, then 19 more from Saturday 18:00.
    const opens = zoneTime(2027, 1, 8, 12, 0)
    expect(windowEnd(opens)).toBe(zoneTime(2027, 1, 10, 13, 0))
    const hours = playableHours(opens, windowEnd(opens), opens)
    expect(hours).toHaveLength(24)
    expect(hours.some(isShabbat)).toBe(false)
  })
  it('needs as many rounds as the entrants need, and spreads the first people across the bracket', () => {
    expect([1, 2, 3, 16, 17, 1000].map(roundsFor)).toEqual([1, 1, 2, 4, 5, 10])
    const slots = spreadSlots(16, 4)
    expect(new Set(slots).size).toBe(16)
    // The first eight people sit at eight different first-round matches.
    expect(new Set(slots.slice(0, 8).map(s => s >> 1)).size).toBe(8)
    // The first two people can meet only in the final.
    expect(slots[0] >> 3).not.toBe(slots[1] >> 3)
    expect(tableOf(37, 2)).toEqual({ level: 0, index: 2 })
    expect(tableOf(37, 5)).toEqual({ level: 1, index: 0 })
  })
})

describe('the monthly cup', () => {
  const january = zoneTime(2027, 1, 3, 12, 0)
  const digest = (i: number) => createHash('sha256').update(token(i)).digest('hex')

  it('lets go of a deleted player: the registration before the draw, the name after it', () => {
    const t = setup(january)
    for (let i = 1; i <= 3; i++) t.cups.join(token(i), { profile: profile('Player ' + i) })
    t.cups.forget(digest(3))
    expect(t.cups.view(token(1)).cup).toMatchObject({ registered: 2, joined: true })
    t.at(zoneTime(2027, 1, 8, 0, 1))
    t.cups.sweep()
    t.cups.forget(digest(2))
    const { cup } = t.cups.view(token(1))
    expect(cup).toMatchObject({ status: 'running', joined: true })
    expect(JSON.stringify(cup)).not.toContain('Player 2')
    expect(t.cups.view(token(2)).cup!.joined).toBe(false)
    // The cup goes on to its end with the empty seat.
    while (t.now() < zoneTime(2027, 1, 31, 23, 0)) { t.advance(HOUR); t.cups.sweep() }
    expect(t.cups.view(token(1)).cup!.status).toBe('done')
  })

  it('takes registrations in the first week, then fills a knockout with bots and plays bot matches out of sight', () => {
    const t = setup(january)
    t.cups.join(token(1), { profile: profile('Gil') })
    t.cups.join(token(2), { profile: profile('Zohar') })
    t.cups.join(token(3), { profile: profile('Noam') })
    expect(t.cups.view(token(1)).cup).toMatchObject({ status: 'registration', registered: 3, joined: true })
    t.at(zoneTime(2027, 1, 8, 0, 0))
    t.cups.sweep()
    const view = t.cups.view(token(1)).cup!
    // Three people: four seats, two rounds; the second person meets the one bot, the other two meet each other.
    expect(view).toMatchObject({ status: 'running', rounds: 2, round: 0 })
    expect(view.match?.opponent).toMatchObject({ name: 'Noam' })
    expect(t.cups.view(token(2), true).cup!.match?.opponent?.bot).toBe(true)
    expect(view.table?.seats).toHaveLength(4)
    expect(() => t.cups.join(token(4), { profile: profile('Late') })).toThrow('Registration closed')
  })

  it('proposes the first shared hour, opens the room at that time, and gives a no-show the loss', () => {
    const t = setup(january)
    t.cups.join(token(1), { profile: profile('Gil') })
    t.cups.join(token(2), { profile: profile('Zohar') })
    t.at(zoneTime(2027, 1, 8, 0, 0))
    t.cups.sweep()
    // Two people: one round, which is the final on the last Sunday at 21:00.
    let view = t.cups.view(token(1)).cup!
    expect(view.match).toMatchObject({ final: true, agreed: zoneTime(2027, 1, 31, 21, 0) })
    expect(() => t.cups.hours(token(1), { hours: [] })).toThrow('fixed time')
    t.at(zoneTime(2027, 1, 31, 21, 0))
    t.cups.sweep()
    expect(t.opened).toHaveLength(1)
    // Gil came, Zohar did not: ten minutes later Gil wins.
    t.seen.set(t.opened[0].id, [true, false])
    t.advance(NO_SHOW_MS)
    t.cups.sweep()
    view = t.cups.view(token(1)).cup!
    expect(view.status).toBe('done')
    expect(view.champion?.name).toBe('Gil')
    expect(t.decided).toEqual([[t.opened[0].id, 0]])
    expect(t.done).toHaveLength(1)
  })

  it('agrees a daily match on the first shared hour both accepted, and settles a window with no time by hours offered', () => {
    const t = setup(january)
    for (let i = 1; i <= 3; i++) t.cups.join(token(i), { profile: profile('P' + i) })
    t.at(zoneTime(2027, 1, 10, 9, 0)) // Sunday morning
    t.cups.step() // the owner closes registration now
    const mine = t.cups.view(token(2), true).cup!.match!
    expect(mine.opponent?.bot).toBe(true)
    // Against a bot: the bot is free at every hour and accepts at once; the person's first hour is proposed.
    const hours = mine.hours.slice(3, 6)
    t.cups.hours(token(2), { hours: [...hours, 123] })
    let view = t.cups.view(token(2)).cup!.match!
    expect(view.mine).toEqual(hours)
    expect(view.proposed).toBe(hours[0])
    expect(view.agreed).toBeUndefined()
    t.cups.confirm(token(2))
    expect(t.cups.view(token(2)).cup!.match!.agreed).toBe(hours[0])
    // P1 and P3 share no hour (P3 marks none): at the end of the window P1, who offered hours, goes through.
    t.cups.hours(token(1), { hours: mine.hours.slice(0, 2) })
    expect(t.cups.view(token(1)).cup!.match!.proposed).toBeUndefined()
    t.at(mine.closes)
    t.cups.sweep()
    expect(t.cups.view(token(3)).cup!.match).toMatchObject({ out: true, result: { won: false, reason: 'no-time' } })
    view = t.cups.view(token(1)).cup!.match!
    expect(view.round).toBe(1)
  })

  it('lets the owner open a test cup and move it on: registration closes and a round ends at once', () => {
    const t = setup(zoneTime(2027, 1, 20, 10, 0)) // past this month's registration week
    expect(t.cups.view(token(1)).cup).toBeNull()
    t.cups.openNow(10)
    for (let i = 1; i <= 3; i++) t.cups.join(token(i), { profile: profile('P' + i) })
    t.cups.step()
    expect(t.cups.view(token(1)).cup).toMatchObject({ status: 'running', round: 0 })
    t.cups.step() // no hours marked: the round is decided now, the final opens at once
    const view = t.cups.view(token(1)).cup!
    expect(view.round).toBe(1)
    expect(t.opened.length).toBeGreaterThanOrEqual(1)
  })

  it('replays a drawn match, and a bot champion leaves the prize to the person who got furthest', () => {
    const t = setup(january)
    t.cups.join(token(1), { profile: profile('Gil') })
    t.at(zoneTime(2027, 1, 8, 0, 0))
    t.cups.sweep()
    t.at(zoneTime(2027, 1, 31, 21, 0))
    t.cups.sweep()
    expect(t.opened).toHaveLength(1)
    expect(t.cups.finished(t.opened[0].id, { kind: 'draw' })).toBe(true)
    expect(t.opened).toHaveLength(2)
    t.cups.finished(t.opened[1].id, { kind: 'win', player: t.opened[1].seats[0].startsWith('bot:') ? 0 : 1 })
    const view = t.cups.view(token(1), true).cup!
    expect(t.cups.view(token(1)).cup!.champion?.bot).toBeUndefined()
    expect(view.champion?.bot).toBe(true)
    expect(view.prize?.name).toBe('Gil')
    expect(t.done[0]).toBeDefined()
    expect(HOUR).toBe(3_600_000)
  })
})
