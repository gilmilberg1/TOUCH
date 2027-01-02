import { DatabaseSync } from 'node:sqlite'
import { describe, expect, it } from 'vitest'
import { Daily } from '../server/daily'
import { Durable } from '../server/durable'
import { localStore } from '../server/store'

describe('daily leaderboard', () => {
  const now = Date.parse('2026-12-03T12:00:00Z')
  const key = (n: number) => String(n).repeat(64)
  const setup = () => new Daily(new DatabaseSync(':memory:'), () => now)

  it('ranks winners by time, counts every player and keeps only the first result', () => {
    const daily = setup()
    daily.submit('2026-12-03', key(1), { name: 'Ada', tag: '1234', seconds: 300, won: true })
    daily.submit('2026-12-03', key(2), { name: 'Bo', tag: '5678', seconds: 200, won: true })
    daily.submit('2026-12-03', key(3), { name: 'Cy', tag: '9999', seconds: 100, won: false })
    const board = daily.submit('2026-12-03', key(1), { name: 'Ada', tag: '1234', seconds: 50, won: true })
    expect(board.players).toBe(3)
    expect(board.winners).toBe(2)
    expect(board.top.map(e => [e.rank, e.name, e.seconds])).toEqual([[1, 'Bo', 200], [2, 'Ada', 300]])
    expect(board.you).toMatchObject({ rank: 2, seconds: 300, won: true })
    expect(daily.board('2026-12-03', key(3)).you).toMatchObject({ rank: 0, won: false })
    expect(daily.board('2026-12-03').you).toBeUndefined()
  })

  it('rejects bad names, times, keys and dates far from today', () => {
    const daily = setup()
    const ok = { name: 'Ada', tag: '1234', seconds: 300, won: true }
    expect(() => daily.submit('2026-12-03', key(1), { ...ok, name: '' })).toThrow('Invalid player name')
    expect(() => daily.submit('2026-12-03', key(1), { ...ok, tag: 'abc' })).toThrow('Invalid player name')
    expect(() => daily.submit('2026-12-03', key(1), { ...ok, seconds: 3 })).toThrow('Invalid daily request')
    expect(() => daily.submit('2026-12-03', key(1), { ...ok, seconds: 12.5 })).toThrow('Invalid daily request')
    expect(() => daily.submit('2026-12-03', 'short', ok)).toThrow('Invalid daily request')
    expect(() => daily.submit('2026-12-06', key(1), ok)).toThrow('Invalid daily request')
    expect(() => daily.board('2025-01-01')).toThrow('Invalid daily request')
    expect(daily.submit('2026-12-04', key(1), ok).top).toHaveLength(1)
    expect(daily.board('2026-11-20').players).toBe(0)
  })

  it('keeps the board through a restart that wipes the local disk, and deletes for good', async () => {
    const store = localStore(new DatabaseSync(':memory:')), durable = new Durable(store)
    const ok = { name: 'Ada', tag: '1234', seconds: 300, won: true }
    const before = new Daily(new DatabaseSync(':memory:'), () => now, durable)
    before.submit('2026-12-03', key(1), ok)
    before.submit('2026-12-03', key(1), { ...ok, seconds: 50 })
    before.submit('2026-12-03', key(2), { ...ok, name: 'Bo', seconds: 200 })
    await durable.flush()
    const after = new Daily(new DatabaseSync(':memory:'), () => now, new Durable(store))
    expect(after.board('2026-12-03').players).toBe(0)
    expect(await after.restore()).toBe(2)
    expect(after.board('2026-12-03').top.map(e => [e.name, e.seconds])).toEqual([['Bo', 200], ['Ada', 300]])
    before.erase(key(1))
    await durable.flush()
    const again = new Daily(new DatabaseSync(':memory:'), () => now, new Durable(store))
    await again.restore()
    expect(again.board('2026-12-03').top.map(e => e.name)).toEqual(['Bo'])
    const later = new Daily(new DatabaseSync(':memory:'), () => now + 40 * 86_400_000, durable)
    expect(await later.restore()).toBe(0)
    await durable.flush()
    expect(await durable.all('daily')).toEqual([])
  })
})
