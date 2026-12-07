import { DatabaseSync } from 'node:sqlite'
import { describe, expect, it, vi } from 'vitest'
import { Rooms } from '../server/rooms'
import { Tournaments, type TournamentView } from '../server/tournaments'
import { createGame } from '../src/engine'

const tokens = ['a', 'b', 'c', 'd', 'e', 'f', '1', '2'].map(c => c.repeat(64))
const names = ['Gil', 'Dana', 'Noa', 'Ari', 'Lia', 'Tom', 'Eli', 'Rut']
const profile = (i: number) => ({ name: names[i], tag: String(1000 + i) })
function setup() {
  const opened: { seats: [string, string]; id: string }[] = []
  const cups = new Tournaments(new DatabaseSync(':memory:'), seats => {
    const id = String(opened.length).padStart(32, '0')
    opened.push({ seats, id })
    return id
  })
  return { cups, opened }
}
function gather(cups: Tournaments, count: number, body: Record<string, unknown>) {
  const id = cups.create(tokens[0], { ...body, profile: profile(0) }).id
  for (let i = 1; i < count; i++) cups.join(id, tokens[i], { profile: profile(i) })
  return id
}
const view = (cups: Tournaments, id: string, i = 0) => cups.get(id, tokens[i], -1) as TournamentView
/** Ends the open match in `room` with a win for the player in that room's seat. */
const win = (cups: Tournaments, id: string, room: string, seat: 0 | 1) => cups.finished(id, room, { kind: 'win', player: seat })

describe('private tournaments', () => {
  it('runs a knockout of four: two semifinals at once, then the final, then a champion', () => {
    const { cups, opened } = setup()
    const id = gather(cups, 4, { size: 4, format: 'knockout' })
    expect(() => cups.start(id, tokens[1])).toThrow('Only the organizer can start')
    cups.start(id, tokens[0])
    expect(opened).toHaveLength(2)
    let state = view(cups, id)
    expect(state.status).toBe('running')
    expect(JSON.stringify(state)).not.toMatch(/digest|aaaa/)
    const semis = state.matches.filter(m => m.round === 0)
    const winners = semis.map(m => m.seats[0]!)
    semis.forEach(m => win(cups, id, m.room!, 0))
    expect(opened).toHaveLength(3)
    state = view(cups, id)
    const final = state.matches.find(m => m.round === 1)!
    expect(final.seats).toEqual(winners)
    expect(view(cups, id, final.seats[1]!).yourRoom).toBe(final.room)
    win(cups, id, final.room!, 1)
    state = view(cups, id)
    expect(state.status).toBe('done')
    expect(state.champion).toBe(winners[1])
  })
  it('gives byes so that two byes never meet, and replays a drawn knockout round', () => {
    const { cups, opened } = setup()
    const id = gather(cups, 3, { size: 4, format: 'knockout' })
    cups.start(id, tokens[0])
    let state = view(cups, id)
    expect(state.matches.filter(m => m.bye)).toHaveLength(1)
    expect(opened).toHaveLength(1)
    const semi = state.matches.find(m => m.round === 0 && !m.bye)!
    cups.finished(id, semi.room!, { kind: 'draw' })
    state = view(cups, id)
    const replay = state.matches.find(m => m.id === semi.id)!
    expect(replay.replays).toBe(1)
    expect(replay.room).not.toBe(semi.room)
    expect(opened).toHaveLength(2)
  })
  it('plays a group of three one match per player at a time, then a final between the top two', () => {
    const { cups, opened } = setup()
    const id = gather(cups, 3, { size: 4, format: 'groups' })
    cups.start(id, tokens[0])
    let state = view(cups, id)
    expect(state.matches.filter(m => m.stage === 'group')).toHaveLength(3)
    // Every pair shares a player, so only one match can be played at first.
    expect(opened).toHaveLength(1)
    for (let played = 0; played < 3; played++) {
      state = view(cups, id)
      const open = state.matches.find(m => m.room && !m.result)!
      // Entrant 0 wins everything; entrant 1 beats entrant 2.
      win(cups, id, open.room!, open.seats[0] === 0 || (open.seats[0] === 1 && open.seats[1] === 2) ? 0 : 1)
    }
    state = view(cups, id)
    expect(state.standings![0].map(r => [r.entrant, r.points])).toEqual([[0, 6], [1, 3], [2, 0]])
    const final = state.matches.find(m => m.stage === 'knockout')!
    expect(final.seats).toEqual([0, 1])
    expect(final.room).toBeTruthy()
  })
  it('splits eight players into two groups with crossed semifinals', () => {
    const { cups } = setup()
    const id = gather(cups, 8, { size: 8, format: 'groups' })
    expect(() => cups.join(id, '9'.repeat(64), { profile: { name: 'Late', tag: '9999' } })).toThrow('The tournament is full')
    cups.start(id, tokens[0])
    for (let guard = 0; guard < 40; guard++) {
      const state = view(cups, id)
      const open = state.matches.find(m => m.room && !m.result && m.stage === 'group')
      if (!open) break
      win(cups, id, open.room!, 0)
    }
    const state = view(cups, id)
    expect(state.groups!.map(g => g.length)).toEqual([4, 4])
    const [a, b] = state.standings!
    const semis = state.matches.filter(m => m.stage === 'knockout' && m.round === 0)
    expect(semis.map(m => m.seats)).toEqual([[a[0].entrant, b[1].entrant], [b[0].entrant, a[1].entrant]])
    expect(() => cups.join(id, '9'.repeat(64), {})).toThrow('The tournament has started')
  })
  it('records a forfeit from a real room: the player who never comes back loses the match', () => {
    vi.useFakeTimers()
    try {
      const db = new DatabaseSync(':memory:')
      const rooms = new Rooms(db, () => createGame(3))
      const cups = new Tournaments(db, (seats, profiles, tournament) => rooms.open(seats, profiles, tournament))
      rooms.onRoundEnd = (room, info, end) => cups.finished(info.tournament!, room, end)
      const id = gather(cups, 2, { size: 4, format: 'knockout' })
      cups.start(id, tokens[0])
      const room = view(cups, id).yourRoom!
      const seated = rooms.request(room, tokens[1], 'state', {}, -1)
      expect(seated.tournament).toBe(id)
      expect(rooms.live().games).toHaveLength(0)
      // Dana keeps coming back; Gil never opens the match.
      vi.advanceTimersByTime(50_000)
      rooms.request(room, tokens[1], 'state', {}, -1)
      vi.advanceTimersByTime(41_000)
      expect(rooms.request(room, tokens[1], 'state', {}, -1).view!.end).toEqual({ kind: 'win', player: seated.self })
      const state = view(cups, id)
      expect(state.status).toBe('done')
      expect(state.champion).toBe(1)
      expect(() => rooms.request(room, tokens[1], 'rematch', { round: 1 }, -1)).toThrow('No round to repeat')
    } finally { vi.useRealTimers() }
  })
})

describe('server events', () => {
  const bot = (i: number) => ({ digest: 'bot:e:' + i, profile: { name: 'Bot' + i, tag: String(2000 + i) }, rating: 1300 })
  it('runs sixteen bots through four groups, quarterfinals, semifinals and a final', () => {
    const { cups, opened } = setup()
    const groups = [0, 1, 2, 3].map(g => [g, g + 4, g + 8, g + 12])
    let now = 1_000_000
    const id = cups.createEvent('e'.repeat(24), Array.from({ length: 16 }, (_, i) => bot(i)), groups, now)
    for (let i = 0; i < 40; i++) { now += 61_000; cups.tick(id, now, () => 0.5) }
    const state = cups.viewOf(id)
    expect(opened).toHaveLength(0)
    expect(state.status).toBe('done')
    const knockout = state.matches.filter(m => m.stage === 'knockout')
    expect(knockout.map(m => m.id)).toEqual(['k0-0', 'k0-1', 'k0-2', 'k0-3', 'k1-0', 'k1-1', 'k2-0'])
    // Quarterfinals cross the groups: A1–B2, B1–A2, C1–D2, D1–C2.
    const table = state.standings!.map(g => g.map(r => r.entrant))
    expect(knockout[0].seats).toEqual([table[0][0], table[1][1]])
    expect(knockout[3].seats).toEqual([table[3][0], table[2][1]])
    expect(state.champion).toBeDefined()
    expect(state.bots).toHaveLength(16)
  })
  it('opens a room only for a match with a real player in it', () => {
    const { cups, opened } = setup()
    const human = { digest: 'a'.repeat(64), profile: profile(0), rating: 1400 }
    const id = cups.createEvent('e'.repeat(24), [human, ...Array.from({ length: 7 }, (_, i) => bot(i + 1))], [[0, 2, 4, 6], [1, 3, 5, 7]], 0)
    expect(opened).toHaveLength(1)
    expect(opened[0].seats).toContain(human.digest)
    expect(cups.viewOf(id).matches.filter(m => m.due !== undefined)).toHaveLength(3)
    expect(() => cups.join(id, tokens[1], { profile: profile(1) })).toThrow('started')
  })
})
