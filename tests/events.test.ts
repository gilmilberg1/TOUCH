import { createHash } from 'node:crypto'
import { DatabaseSync } from 'node:sqlite'
import { describe, expect, it } from 'vitest'
import { Durable } from '../server/durable'
import { ScheduledEvents, botProfiles, drawGroups } from '../server/events'
import { localStore } from '../server/store'
import { Tournaments, isBot } from '../server/tournaments'

const token = (i: number) => i.toString(16).padStart(64, '0')
const profile = (name: string) => ({ name, tag: '1234' })

function setup(ratings: Record<string, number> = {}) {
  let now = 1_000_000_000_000
  const db = new DatabaseSync(':memory:')
  const opened: [string, string][] = []
  const cups = new Tournaments(db, seats => { opened.push(seats); return String(opened.length).padStart(32, '0') })
  const events = new ScheduledEvents(db, cups, async digest => ratings[digest], undefined, () => now)
  return { db, events, cups, opened, advance: (ms: number) => { now += ms }, now: () => now }
}

describe('the group draw', () => {
  it('deals players by rating in snake order, so every group has an even strength', () => {
    const ratings = [1800, 1700, 1600, 1500, 1400, 1300, 1200, 1100, 1650, 1550, 1450, 1350, 1250, 1150, 1050, 1000]
    const groups = drawGroups(ratings.map(rating => ({ rating, bot: false })), 4)
    expect(groups.map(g => g.length)).toEqual([4, 4, 4, 4])
    expect(new Set(groups.flat()).size).toBe(16)
    const averages = groups.map(g => g.reduce((sum, i) => sum + ratings[i], 0) / 4)
    expect(Math.max(...averages) - Math.min(...averages)).toBeLessThan(60)
    // The four best are the four group heads.
    expect(groups.map(g => g[0]).sort()).toEqual([0, 1, 2, 8].sort())
  })
  it('spreads real players over every group before bots fill in', () => {
    const players = [...[1500, 1200, 900].map(rating => ({ rating, bot: false })), ...Array.from({ length: 5 }, () => ({ rating: 1300, bot: true }))]
    const groups = drawGroups(players, 2)
    expect(groups.map(g => g.filter(i => i < 3).length).sort()).toEqual([1, 2])
    expect(groups[0]).toContain(0)
    expect(groups[1]).toContain(1)
  })
  it('names bots like people, never like a registered player, and the same way every time', () => {
    const bots = botProfiles(14, 'seed', ['Noa', 'Daniel'])
    expect(bots).toHaveLength(14)
    expect(bots.map(b => b.name)).not.toContain('Noa')
    expect(new Set(bots.map(b => b.name)).size).toBe(14)
    bots.forEach(b => expect(b.tag).toMatch(/^\d{4}$/))
    expect(botProfiles(14, 'seed', ['Noa', 'Daniel'])).toEqual(bots)
  })
})

describe('scheduled events', () => {
  it('gives up the place of a deleted player in an event still open', async () => {
    const { events, now } = setup()
    const event = events.schedule({ theme: 'midnight', size: 8, starts: now() + 3_600_000 })
    await events.join(event.id, token(1), { profile: profile('Ada') })
    await events.join(event.id, token(2), { profile: profile('Bo') })
    events.forget(createHash('sha256').update(token(1)).digest('hex'))
    expect(events.get(event.id, token(1))).toMatchObject({ registered: 1, joined: false })
    expect(events.get(event.id, token(2))).toMatchObject({ registered: 1, joined: true })
  })
  it('schedules, lists, changes and cancels events, and checks the owner\'s input', () => {
    const { events, now } = setup()
    expect(() => events.schedule({ theme: 'midnight', size: 12, starts: now() + 60_000 })).toThrow('Invalid event')
    expect(() => events.schedule({ theme: 'midnight', size: 8, starts: now() - 1 })).toThrow('next 60 days')
    expect(() => events.schedule({ theme: 'midnight', size: 8, starts: now() + 60_000, turn: 45 })).toThrow('turn time')
    const event = events.schedule({ theme: 'sapphire', size: 8, starts: now() + 60_000, title: '  Thursday   Cup ', level: 'expert' })
    expect(event.title).toBe('Thursday Cup')
    expect(events.list().events.map(e => e.id)).toEqual([event.id])
    expect(events.list().events[0].options).toMatchObject({ level: 'expert', botLabel: true, turn: 60 })
    expect(events.next('').event?.id).toBe(event.id)
    events.update(event.id, { size: 16, botLabel: false })
    expect(events.list().events[0]).toMatchObject({ size: 16, options: { botLabel: false, level: 'expert' } })
    events.cancel(event.id)
    expect(events.next('').event).toBeNull()
    expect(events.get(event.id, '').cancelled).toBe('owner')
    // An event hidden until later stays out of the lobby until then.
    const later = events.schedule({ theme: 'ivory', size: 8, starts: now() + 3_600_000, visibleFrom: now() + 600_000 })
    expect(events.next('').event).toBeNull()
    expect(events.list().events.some(e => e.id === later.id)).toBe(true)
  })
  it('shows a finished event for half an hour after its end, then nothing', () => {
    const { events, now, advance } = setup()
    const event = events.schedule({ theme: 'sapphire', size: 8, starts: now() + 60_000 })
    advance(3 * 3_600_000)
    events.finish(event.id)
    expect(events.next('').event).toMatchObject({ id: event.id, status: 'done' })
    advance(29 * 60_000)
    expect(events.next('').event?.id).toBe(event.id)
    advance(2 * 60_000)
    expect(events.next('').event).toBeNull()
  })
  it('names the last event played only when no event is on, and never a cancelled one', () => {
    const { events, now, advance } = setup()
    expect(events.next('')).toEqual({ event: null })
    const first = events.schedule({ theme: 'sapphire', size: 8, starts: now() + 60_000 })
    expect(events.next('').after).toBeUndefined()
    advance(3 * 3_600_000)
    events.finish(first.id)
    // The results are still up: the event keeps its place.
    expect(events.next('')).toMatchObject({ event: { id: first.id, status: 'done' } })
    advance(31 * 60_000)
    expect(events.next('')).toEqual({ event: null, after: 'sapphire' })
    const cancelled = events.schedule({ theme: 'midnight', size: 8, starts: now() + 60_000 })
    events.cancel(cancelled.id)
    expect(events.next('')).toEqual({ event: null, after: 'sapphire' })
    const hidden = events.schedule({ theme: 'midnight', size: 8, starts: now() + 3_600_000, visibleFrom: now() + 600_000 })
    expect(events.next('')).toEqual({ event: null, after: 'sapphire' })
    advance(600_000)
    expect(events.next('').event?.id).toBe(hidden.id)
  })
  it('starts early, extends registration and takes a player off', () => {
    const { events, now } = setup()
    const { id } = events.schedule({ theme: 'midnight', size: 8, starts: now() + 60_000 })
    events.join(id, token(1), { profile: profile('Gil') })
    events.join(id, token(2), { profile: profile('Dana') })
    expect(events.extend(id, 10).starts).toBe(now() + 60_000 + 600_000)
    expect(events.removeRegistrant(id, 0).removed.name).toBe('Gil')
    expect(events.get(id, token(1)).joined).toBe(false)
    expect(events.startNow(id).starts).toBe(now())
    expect(() => events.join(id, token(3), { profile: profile('Late') })).toThrow('Registration closed')
  })
  it('closes registration at the start, draws balanced groups hidden until then and fills the seats with bots', async () => {
    const digests: Record<string, number> = {}
    const { events, advance, now, opened } = setup(digests)
    const { id } = events.schedule({ theme: 'midnight', size: 8, starts: now() + 60_000 })
    const joined = events.join(id, token(1), { profile: profile('Gil') })
    expect(joined.joined).toBe(true)
    events.join(id, token(1), { profile: profile('Gil') })
    events.join(id, token(2), { profile: profile('Dana') })
    const before = events.get(id, token(1))
    expect(before.registered).toBe(2)
    expect(before.tournament).toBeUndefined()
    advance(60_000)
    expect(() => events.join(id, token(3), { profile: profile('Late') })).toThrow('Registration closed')
    await events.sweep()
    const after = events.get(id, token(1))
    expect(after.status).toBe('running')
    const tournament = after.tournament!
    expect(tournament.entrants).toHaveLength(8)
    expect(tournament.bots).toHaveLength(6)
    expect(tournament.you).toBeDefined()
    // The two players are in different groups.
    const groupOf = (entrant: number) => tournament.standings!.findIndex(g => g.some(r => r.entrant === entrant))
    const humans = tournament.entrants.map((_, i) => i).filter(i => !tournament.bots!.includes(i))
    expect(new Set(humans.map(groupOf)).size).toBe(2)
    // Each player's first match opens a room against a bot; bot-against-bot matches get no room.
    expect(opened.length).toBe(2)
    opened.forEach(seats => expect(seats.filter(isBot)).toHaveLength(1))
  })
  it('cancels an event nobody joined, and plays bot matches out on its own', async () => {
    const { events, advance, now } = setup()
    const empty = events.schedule({ theme: 'ivory', size: 8, starts: now() + 10_000 })
    advance(10_000)
    await events.sweep()
    expect(events.get(empty.id, '').status).toBe('cancelled')

    const { id } = events.schedule({ theme: 'ivory', size: 16, starts: now() + 10_000 })
    events.join(id, token(5), { profile: profile('Gil') })
    advance(10_000)
    await events.sweep()
    for (let i = 0; i < 20; i++) { advance(61_000); await events.sweep() }
    const view = events.get(id, token(5)).tournament!
    // Every group match without a result waits for the human, or for the bot now seated at the human's table.
    const atTable = view.matches.find(m => m.room && !m.result)!
    expect(atTable.seats).toContain(view.you)
    const open = view.matches.filter(m => m.stage === 'group' && !m.result)
    expect(view.matches.filter(m => m.stage === 'group' && m.result).length).toBeGreaterThan(12)
    open.forEach(m => expect(m.seats.some(s => atTable.seats.includes(s))).toBe(true))
  })

  it('cancels an event with fewer real players than the owner asked for', async () => {
    const { events, advance, now } = setup()
    const { id } = events.schedule({ theme: 'midnight', size: 8, starts: now() + 10_000, minHumans: 2 })
    events.join(id, token(1), { profile: profile('Gil') })
    advance(10_000)
    await events.sweep()
    expect(events.get(id, '')).toMatchObject({ status: 'cancelled', cancelled: 'few' })
  })
  it('hides which seats are bots from players when the owner turns the label off', async () => {
    const { events, advance, now } = setup()
    const { id } = events.schedule({ theme: 'midnight', size: 8, starts: now() + 10_000, botLabel: false })
    events.join(id, token(1), { profile: profile('Gil') })
    advance(10_000)
    await events.sweep()
    expect(events.get(id, token(1)).tournament!.bots).toBeUndefined()
    expect((await events.detail(id)).tournament!.bots).toHaveLength(7)
  })
  it('keeps a weekly series scheduled one event ahead, and pauses it', async () => {
    const { events } = setup()
    const series = events.createSeries({ theme: 'sapphire', size: 16, weekday: 4, minute: 21 * 60 })
    const planned = events.list().events
    expect(planned).toHaveLength(1)
    expect(planned[0].options.series).toBe(series.id)
    expect(new Date(planned[0].starts).toLocaleString('en-US', { timeZone: 'Asia/Jerusalem', weekday: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })).toBe('Thu 21:00')
    await events.sweep()
    expect(events.list().events).toHaveLength(1)
    events.setSeries(series.id, 'pause')
    expect(events.listSeries().series[0].paused).toBe(true)
    events.setSeries(series.id, 'delete')
    expect(events.listSeries().series).toHaveLength(0)
  })
  it('survives a restart: events, series and a running tournament come back from the durable store', async () => {
    const shared = new DatabaseSync(':memory:')
    const durable = new Durable(localStore(shared))
    let now = 1_000_000_000_000
    const boot = () => {
      const db = new DatabaseSync(':memory:'), opened: string[][] = []
      const cups = new Tournaments(db, seats => { opened.push(seats); return String(opened.length).padStart(32, '0') })
      return { events: new ScheduledEvents(db, cups, async () => undefined, durable, () => now), opened }
    }
    const first = boot()
    const waiting = first.events.schedule({ theme: 'ivory', size: 8, starts: now + 3_600_000 })
    const { id } = first.events.schedule({ theme: 'midnight', size: 8, starts: now + 10_000 })
    first.events.join(id, token(1), { profile: profile('Gil') })
    first.events.createSeries({ theme: 'sapphire', size: 8, weekday: 2, minute: 600 })
    now += 10_000
    await first.events.sweep()
    expect(first.opened).toHaveLength(1)
    await durable.flush()
    // A new server with an empty disk.
    const second = boot()
    expect(await second.events.restore()).toEqual({ events: 3, cups: 1 })
    expect(second.events.get(waiting.id, '').status).toBe('scheduled')
    const view = second.events.get(id, token(1))
    expect(view.status).toBe('running')
    // The match whose room was lost starts again in a new room.
    expect(second.opened).toHaveLength(1)
    expect(view.tournament!.yourRoom).toBeDefined()
    expect(second.events.listSeries().series).toHaveLength(1)
  })
})
