import { createHash } from 'node:crypto'
import { DatabaseSync } from 'node:sqlite'
import { describe, expect, it } from 'vitest'
import { Admin } from '../server/admin'
import { ScheduledEvents } from '../server/events'
import { Rooms } from '../server/rooms'
import { Settings } from '../server/settings'
import { localStore } from '../server/store'
import { Telemetry } from '../server/telemetry'
import { Tournaments } from '../server/tournaments'
import { createGame } from '../src/engine'

const KEY = 'owner-secret-key'
const token = (i: number) => i.toString(16).padStart(64, '0')
function setup() {
  let now = Date.now()
  const db = new DatabaseSync(':memory:')
  const rooms = new Rooms(db, () => createGame(3))
  rooms.botPause = { turn: [60_000, 60_000], step: 60_000 }
  const tournaments = new Tournaments(db, (seats, profiles, tournament, options) => rooms.open(seats, profiles, tournament, options))
  rooms.onRoundEnd = (room, info, end) => { if (info.tournament) tournaments.finished(info.tournament, room, end) }
  const events = new ScheduledEvents(db, tournaments, async () => undefined, undefined, () => now)
  const settings = new Settings(undefined, () => now)
  const telemetry = new Telemetry(localStore(db), () => now)
  const admin = new Admin({ events, settings, telemetry, rooms, tournaments, version: '9.9.9', started: now }, KEY, () => now)
  const call = (method: string, path: string, body: Record<string, unknown> = {}, key = KEY, address = '1.1.1.1') =>
    admin.handle(method, '/api/admin/' + path, key, address, async () => body) as Promise<any>
  return { db, rooms, tournaments, events, settings, telemetry, admin, call, advance: (ms: number) => { now += ms }, now: () => now }
}

describe('the owner\'s admin', () => {
  it('admits only the key, and slows down guessing', async () => {
    const { call } = setup()
    await expect(call('GET', 'session', {}, 'nope')).rejects.toThrow('Wrong admin key')
    for (let i = 0; i < 4; i++) await call('GET', 'session', {}, 'nope').catch(() => undefined)
    await expect(call('GET', 'session', {}, KEY)).rejects.toThrow('Too many tries')
    expect(await call('GET', 'session', {}, KEY, '2.2.2.2')).toMatchObject({ ok: true, version: '9.9.9' })
    const off = new Admin({ ...setup(), version: '1', started: 0 } as never, undefined)
    await expect(off.handle('GET', '/api/admin/session', KEY, 'x', async () => ({}))).rejects.toThrow('not configured')
  })
  it('schedules events and logs every change in the activity feed', async () => {
    const { call, now } = setup()
    const event = await call('POST', 'events', { theme: 'midnight', size: 8, starts: now() + 600_000, title: 'Friday night' })
    await call('POST', `events/${event.id}/extend`, { minutes: 15 })
    const overview = await call('GET', 'overview')
    expect(overview.next.id).toBe(event.id)
    expect(overview.feed.map((f: { kind: string }) => f.kind)).toEqual(['extended', 'scheduled'])
    expect(overview.server).toMatchObject({ version: '9.9.9', store: 'local' })
    expect(overview.rooms).toMatchObject({ tables: 0, searching: 0 })
  })
  it('settles a stuck match, puts a bot in a missing player\'s seat and ends an event early', async () => {
    const { call, events, rooms, now, advance } = setup()
    const event = await call('POST', 'events', { theme: 'midnight', size: 8, starts: now() + 10_000, turn: 30, level: 'expert' })
    events.join(event.id, token(1), { profile: { name: 'Gil', tag: '1111' } })
    events.join(event.id, token(2), { profile: { name: 'Dana', tag: '2222' } })
    advance(10_000)
    await events.sweep()
    let live = await call('GET', 'live')
    let cup = live.events[0].tournament
    const gil = cup.entrants.findIndex((e: { name: string }) => e.name === 'Gil')
    const gilMatch = cup.matches.find((m: { room?: string; seats: number[] }) => m.room && m.seats.includes(gil))
    // The event's own settings reach its tables: a 30-second clock.
    const seat = rooms.request(gilMatch.room, token(1), 'state', {}, -1)
    expect(seat.turnClock?.remaining).toBeLessThanOrEqual(30_000)
    await call('POST', `live/${event.id}/decide`, { match: gilMatch.id, seat: gilMatch.seats.indexOf(gil) })
    cup = (await call('GET', 'live')).events[0].tournament
    expect(cup.matches.find((m: { id: string }) => m.id === gilMatch.id).result.winner).toBe(gil)
    const dana = cup.entrants.findIndex((e: { name: string }) => e.name === 'Dana')
    await call('POST', `live/${event.id}/replace`, { entrant: dana })
    cup = (await call('GET', 'live')).events[0].tournament
    expect(cup.bots).toContain(dana)
    const danaRoom = cup.matches.find((m: { room?: string; result?: unknown; seats: number[] }) => m.room && !m.result && m.seats.includes(dana)).room
    expect(() => rooms.request(danaRoom, token(2), 'state', {}, -1)).toThrow()
    const ended = await call('POST', `live/${event.id}/end`)
    expect(ended.champion).toBe(gil)
    live = await call('GET', 'live')
    expect(live.events).toHaveLength(0)
    expect(events.get(event.id, '').status).toBe('done')
  })
  it('switches features, shows a lobby message and closes the online side for maintenance', async () => {
    const { call, settings, advance, now } = setup()
    await call('POST', 'settings', { features: { matchmaking: false } })
    expect(() => settings.gate('matchmaking')).toThrow('Find a player is paused')
    expect(() => settings.gate('daily')).not.toThrow()
    await call('POST', 'settings', { banner: { he: 'טורניר הערב ב־21:00', en: 'Tournament tonight at 21:00', style: 'event', expires: now() + 60_000 } })
    expect(settings.publicConfig().banner).toMatchObject({ en: 'Tournament tonight at 21:00', style: 'event' })
    advance(61_000)
    expect(settings.publicConfig().banner).toBeNull()
    await call('POST', 'settings', { maintenance: { he: '', en: '' } })
    expect(() => settings.gate('daily')).toThrow('maintenance')
    expect(settings.publicConfig().maintenance?.en).toMatch(/maintenance/)
    await call('POST', 'settings', { maintenance: null, features: { matchmaking: true } })
    expect(() => settings.gate('matchmaking')).not.toThrow()
    await expect(call('POST', 'settings', { features: { nope: true } })).rejects.toThrow('Invalid feature')
  })
  it('counts devices anonymously: new and returning players, online now and games', async () => {
    const { telemetry, advance } = setup()
    await telemetry.hello(token(1), { lang: 'he', platform: 'android', version: '2.0.31' })
    await telemetry.hello(token(1), { lang: 'he' })
    await telemetry.hello(token(2), { lang: 'en' })
    telemetry.report(token(1), { level: 'hard', result: 'win', ms: 300_000, calls: 2 })
    telemetry.game({ kind: 'rated', result: 'done' })
    await telemetry.flush()
    let overview = await telemetry.overview() as any
    const today = overview.days.at(-1)
    expect(overview.online).toBe(2)
    expect(today).toMatchObject({ active: 2, fresh: 2, returning: 0, games: { computer: 1, rated: 1 } })
    advance(86_400_000)
    await telemetry.hello(token(1), { lang: 'he' })
    advance(16_000)
    overview = await telemetry.overview()
    expect(overview.days.at(-1)).toMatchObject({ active: 1, fresh: 0, returning: 1 })
    expect(overview.online).toBe(1)
    expect(() => telemetry.report(token(1), { level: 'godlike', result: 'win' })).toThrow('Invalid report')
  })
  it('stores only a hash of the device token', async () => {
    const { telemetry, db } = setup()
    await telemetry.hello(token(7), { lang: 'en' })
    const rows = db.prepare('SELECT digest FROM devices').all() as { digest: string }[]
    expect(rows).toEqual([{ digest: createHash('sha256').update(token(7)).digest('hex') }])
  })
  it('the board: one reply, today against last week until the same hour, and the launch list in settings', async () => {
    const { call, telemetry, advance, settings } = setup()
    // Seven days ago two devices came in before this hour and one after it.
    advance(-7 * 86_400_000)
    await telemetry.hello(token(1), { version: '2.0.1' }); await telemetry.hello(token(2), { version: '2.0.1' })
    advance(3_600_000); await telemetry.hello(token(3), { version: '2.0.1' })
    advance(7 * 86_400_000 - 3_600_000)
    await telemetry.hello(token(1), { version: '2.0.1' })
    const board = await call('GET', 'board')
    expect(board.usage.sameHour.today).toMatchObject({ active: 1, fresh: 0 })
    expect(board.usage.sameHour.lastWeek).toMatchObject({ active: 2, fresh: 2 })
    expect(board).toHaveProperty('stats.days'); expect(board).toHaveProperty('events'); expect(board).toHaveProperty('series'); expect(board.errors).toEqual([])
    await call('POST', 'settings', { launch: [{ he: 'מדיניות פרטיות', en: 'Privacy policy', done: true }, { en: 'Store page' }] })
    expect(settings.get().launch).toEqual([{ id: 'step-1', he: 'מדיניות פרטיות', en: 'Privacy policy', done: true }, { id: 'step-2', he: 'Store page', en: 'Store page', done: false }])
    await expect(call('POST', 'settings', { launch: [{}] })).rejects.toThrow('Write the step')
    const players = await call('GET', 'players').catch(() => null)
    expect(players).toBeNull() // players need moderation and ratings, not wired in this setup
  })
})
