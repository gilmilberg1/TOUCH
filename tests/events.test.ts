import { DatabaseSync } from 'node:sqlite'
import { describe, expect, it } from 'vitest'
import { ScheduledEvents, botProfiles, drawGroups } from '../server/events'
import { Tournaments, isBot } from '../server/tournaments'

const KEY = 'owner-secret-key'
const token = (i: number) => i.toString(16).padStart(64, '0')
const profile = (name: string) => ({ name, tag: '1234' })

function setup(ratings: Record<string, number> = {}) {
  let now = 1_000_000_000_000
  const db = new DatabaseSync(':memory:')
  const opened: [string, string][] = []
  const cups = new Tournaments(db, seats => { opened.push(seats); return String(opened.length).padStart(32, '0') })
  const events = new ScheduledEvents(db, cups, async digest => ratings[digest], KEY, () => now)
  return { events, cups, opened, advance: (ms: number) => { now += ms }, now: () => now }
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
  it('lets only the owner schedule, list and cancel', () => {
    const { events, now } = setup()
    expect(() => events.list('')).toThrow('Wrong admin key')
    expect(() => events.list('guess')).toThrow('Wrong admin key')
    expect(() => events.schedule(KEY, { theme: 'midnight', size: 12, starts: now() + 60_000 })).toThrow('Invalid event')
    expect(() => events.schedule(KEY, { theme: 'midnight', size: 8, starts: now() - 1 })).toThrow('next 60 days')
    const event = events.schedule(KEY, { theme: 'sapphire', size: 8, starts: now() + 60_000 })
    expect(events.list(KEY).events.map(e => e.id)).toEqual([event.id])
    expect(events.next('').event?.id).toBe(event.id)
    events.cancel(KEY, event.id)
    expect(events.next('').event).toBeNull()
    const off = new ScheduledEvents(new DatabaseSync(':memory:'), setup().cups, async () => undefined, undefined)
    expect(() => off.list(KEY)).toThrow('not configured')
  })
  it('closes registration at the start, draws balanced groups hidden until then and fills the seats with bots', async () => {
    const digests: Record<string, number> = {}
    const { events, advance, now, opened } = setup(digests)
    const { id } = events.schedule(KEY, { theme: 'midnight', size: 8, starts: now() + 60_000 })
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
    const empty = events.schedule(KEY, { theme: 'ivory', size: 8, starts: now() + 10_000 })
    advance(10_000)
    await events.sweep()
    expect(events.get(empty.id, '').status).toBe('cancelled')

    const { id } = events.schedule(KEY, { theme: 'ivory', size: 16, starts: now() + 10_000 })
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
})
