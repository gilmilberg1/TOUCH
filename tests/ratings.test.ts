import { createHash } from 'node:crypto'
import { createServer } from 'node:http'
import type { AddressInfo } from 'node:net'
import { DatabaseSync } from 'node:sqlite'
import { describe, expect, it, vi } from 'vitest'
import { expected, factor, Ratings, START, tierOf } from '../server/ratings'
import { Rooms } from '../server/rooms'
import { localStore, tursoStore, type Value } from '../server/store'
import { createGame } from '../src/engine'

const gil = { name: 'Gil', tag: '1111' }, dana = { name: 'Dana', tag: '2222' }
const local = () => new Ratings(localStore(new DatabaseSync(':memory:')), [])

describe('Elo ratings', () => {
  it('expects even games between equals and moves new players faster', () => {
    expect(expected(1200, 1200)).toBe(0.5)
    expect(expected(1400, 1200)).toBeCloseTo(0.76, 2)
    expect(factor(0)).toBe(40)
    expect(factor(10)).toBe(24)
    expect(tierOf(1600, 4)).toBeNull()
    expect([1500, 1300, 1100, 1099].map(r => tierOf(r, 5))).toEqual(['A', 'B', 'C', 'D'])
  })
  it('records wins and draws, ranks players and keeps their latest names', async () => {
    const ratings = local()
    expect(await ratings.mine('a')).toBeNull()
    expect(await ratings.record(['a', 'b'], [gil, dana], { kind: 'win', player: 0 }))
      .toEqual([{ rating: START + 20, delta: 20, tier: null }, { rating: START - 20, delta: -20, tier: null }])
    // The favourite gains less from a second win, and a draw moves points toward the weaker player.
    const [again] = await ratings.record(['a', 'b'], [gil, dana], { kind: 'win', player: 0 })
    expect(again.delta).toBe(Math.round(40 * (1 - expected(1220, 1180))))
    const draw = await ratings.record(['a', 'b'], [{ ...gil, name: 'Gili' }, dana], { kind: 'draw' })
    expect(draw[0].delta).toBeLessThan(0)
    expect(draw[1].delta).toBeGreaterThan(0)
    const mine = await ratings.mine('a')
    expect(mine).toMatchObject({ name: 'Gili', tag: '1111', games: 3, wins: 2, losses: 0, draws: 1, rank: 1, tier: null })
    expect((await ratings.mine('b'))?.rank).toBe(2)
    const board = await ratings.leaderboard()
    expect(board.total).toBe(2)
    expect(board.players.map(p => p.name)).toEqual(['Gili', 'Dana'])
    expect(JSON.stringify(board)).not.toContain('"digest"')
  })
  it('gives a tier after five rated games', async () => {
    const ratings = local()
    for (let i = 0; i < 4; i++) await ratings.record(['a', 'b'], [gil, dana], { kind: 'win', player: 1 })
    expect((await ratings.mine('a'))?.tier).toBeNull()
    const [loser, winner] = await ratings.record(['a', 'b'], [gil, dana], { kind: 'win', player: 1 })
    // Five losses in a row from 1200: 1200-20-18-16-14-13.
    expect(loser).toEqual({ rating: 1119, delta: -13, tier: 'C' })
    expect(winner.tier).toBe('C')
    expect(await ratings.mine('a')).toMatchObject({ rating: 1119, tier: 'C', losses: 5 })
  })
  it('speaks Turso\'s HTTP pipeline: typed values, a guarded transaction and the bearer token', async () => {
    // A stand-in for Turso: the same JSON protocol, run on an in-memory SQLite database.
    const db = new DatabaseSync(':memory:')
    const seen: { auth?: string; values: unknown[] } = { values: [] }
    type Encoded = { type: string; value?: string | number }
    const value = (v: Encoded): Value => v.type === 'null' ? null : v.type === 'integer' ? Number(v.value) : v.value as Value
    const out = (v: unknown) => v === null ? { type: 'null' } : typeof v === 'number' && Number.isInteger(v) ? { type: 'integer', value: String(v) }
      : typeof v === 'number' ? { type: 'float', value: v } : { type: 'text', value: String(v) }
    const run = (stmt: { sql: string; args: Encoded[] }) => {
      seen.values.push(...stmt.args)
      const statement = db.prepare(stmt.sql)
      const args = stmt.args.map(value)
      if (/^\s*select/i.test(stmt.sql)) {
        const rows = statement.all(...args) as Record<string, unknown>[]
        const cols = rows[0] ? Object.keys(rows[0]) : []
        return { cols: cols.map(name => ({ name, decltype: null })), rows: rows.map(r => cols.map(c => out(r[c]))), affected_row_count: 0, last_insert_rowid: null }
      }
      statement.run(...args)
      return { cols: [], rows: [], affected_row_count: 1, last_insert_rowid: null }
    }
    type Cond = { type: 'ok' | 'not'; step?: number; cond?: Cond }
    const server = createServer(async (req, res) => {
      seen.auth = req.headers.authorization
      let body = ''
      for await (const chunk of req) body += chunk
      if (req.url !== '/v2/pipeline') { res.writeHead(404).end(); return }
      const results = (JSON.parse(body).requests as { type: string; stmt?: never; batch?: { steps: { stmt: never; condition?: Cond }[] } }[]).map(r => {
        try {
          if (r.type === 'close') return { type: 'ok', response: { type: 'close' } }
          if (r.type === 'execute') return { type: 'ok', response: { type: 'execute', result: run(r.stmt!) } }
          const results: unknown[] = [], errors: unknown[] = []
          const holds = (c: Cond): boolean => c.type === 'ok' ? results[c.step!] != null : !holds(c.cond!)
          for (const step of r.batch!.steps) {
            results.push(null); errors.push(null)
            if (step.condition && !holds(step.condition)) continue
            try { results[results.length - 1] = run(step.stmt) } catch (e) { errors[errors.length - 1] = { message: (e as Error).message } }
          }
          return { type: 'ok', response: { type: 'batch', result: { step_results: results, step_errors: errors } } }
        } catch (e) { return { type: 'error', error: { message: (e as Error).message } } }
      })
      res.writeHead(200, { 'Content-Type': 'application/json' }).end(JSON.stringify({ baton: null, base_url: null, results }))
    })
    await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve))
    try {
      const port = (server.address() as AddressInfo).port
      // The libsql:// address maps to https://; the test sends it to the local stand-in instead.
      const store = tursoStore('libsql://touch-test.example.io', 'secret-token',
        (input, init) => fetch(String(input).replace('https://touch-test.example.io', `http://127.0.0.1:${port}`), init))
      const ratings = new Ratings(store, [])
      await ratings.record(['a', 'b'], [gil, dana], { kind: 'win', player: 1 })
      expect(seen.auth).toBe('Bearer secret-token')
      expect(seen.values).toContainEqual({ type: 'integer', value: String(START - 20) })
      expect(await ratings.mine('b')).toMatchObject({ name: 'Dana', rating: START + 20, games: 1, wins: 1, rank: 1 })
      // A failing statement rolls the whole transaction back.
      await expect(store.transaction([{ sql: "UPDATE ratings SET games=99 WHERE digest='a'" }, { sql: 'INSERT INTO nowhere VALUES (1)' }])).rejects.toThrow(/nowhere/)
      expect((await ratings.mine('a'))?.games).toBe(1)
      expect(() => tursoStore('ftp://x', 't')).toThrow('TURSO_URL')
    } finally { server.close() }
  })
})

describe('rated tables', () => {
  const hex = (c: string) => c.repeat(64)
  const digest = (token: string) => createHash('sha256').update(token).digest('hex')
  it('a round at a "Find a player" table goes to the ratings and both players see their new rating', () => {
    vi.useFakeTimers()
    try {
      const rooms = new Rooms(new DatabaseSync(':memory:'), () => createGame(3))
      const ends: unknown[] = []
      rooms.onRoundEnd = (room, info, end) => ends.push({ room, info, end })
      const room = rooms.open([digest(hex('a')), digest(hex('b'))], [gil, dana])
      expect(rooms.request(room, hex('b'), 'state', {}, -1).rated).toBe(true)
      // Gil never comes back: Dana wins by forfeit, and the round is rated.
      vi.advanceTimersByTime(50_000)
      rooms.request(room, hex('b'), 'state', {}, -1)
      vi.advanceTimersByTime(41_000)
      rooms.request(room, hex('b'), 'state', {}, -1)
      expect(ends).toEqual([{ room, end: { kind: 'win', player: 1 },
        info: { tournament: undefined, rated: true, seats: [digest(hex('a')), digest(hex('b'))], profiles: [gil, dana], round: 1 } }])
      const before = rooms.request(room, hex('b'), 'state', {}, -1).revision
      rooms.rated(room, 1, [{ rating: 1180, delta: -20, tier: null }, { rating: 1220, delta: 20, tier: null }])
      const after = rooms.request(room, hex('b'), 'state', {}, before)
      expect(after.revision).toBe(before + 1)
      expect(after.rating?.[1]).toEqual({ rating: 1220, delta: 20, tier: null })
      // A result for another round is not shown.
      rooms.rated(room, 2, [{ rating: 1, delta: 1, tier: null }, { rating: 1, delta: 1, tier: null }])
      expect(rooms.request(room, hex('b'), 'state', {}, -1).rating?.[1].rating).toBe(1220)
    } finally { vi.useRealTimers() }
  })
  it('shows both players each other\'s current rating once it is read, and the new one after a round', () => {
    const rooms = new Rooms(new DatabaseSync(':memory:'), () => createGame(3))
    const opened: unknown[] = []
    rooms.onRatedOpen = (room, seats) => opened.push({ room, seats })
    const room = rooms.open([digest(hex('a')), digest(hex('b'))], [gil, dana])
    expect(opened).toEqual([{ room, seats: [digest(hex('a')), digest(hex('b'))] }])
    const before = rooms.request(room, hex('b'), 'state', {}, -1)
    expect(before.standings).toBeUndefined()
    rooms.seated(room, [{ rating: 1340, tier: 'B' }, { rating: 1200, tier: null }])
    const after = rooms.request(room, hex('b'), 'state', {}, before.revision)
    expect(after.revision).toBe(before.revision + 1)
    expect(after.standings).toEqual([{ rating: 1340, tier: 'B' }, { rating: 1200, tier: null }])
    rooms.rated(room, 1, [{ rating: 1320, delta: -20, tier: 'B' }, { rating: 1220, delta: 20, tier: null }])
    expect(rooms.request(room, hex('a'), 'state', {}, -1).standings?.[1]).toEqual({ rating: 1220, tier: null })
    // A tournament match is not rated, so it has no lookup.
    rooms.open([digest(hex('c')), digest(hex('d'))], [gil, dana], 'tournament')
    expect(opened).toHaveLength(1)
  })
  it('a table with a friend is not rated', () => {
    vi.useFakeTimers()
    try {
      const rooms = new Rooms(new DatabaseSync(':memory:'), () => createGame(3))
      const ends: unknown[] = []
      rooms.onRoundEnd = (...args) => ends.push(args)
      const id = 'c'.repeat(32)
      rooms.request(id, hex('a'), 'create', {}, -1)
      expect(rooms.request(id, hex('b'), 'join', {}, -1).rated).toBeUndefined()
      vi.advanceTimersByTime(50_000)
      rooms.request(id, hex('b'), 'state', {}, -1)
      vi.advanceTimersByTime(41_000)
      expect(rooms.request(id, hex('b'), 'state', {}, -1).view?.end).toEqual({ kind: 'win', player: 1 })
      expect(ends).toEqual([])
    } finally { vi.useRealTimers() }
  })
})
