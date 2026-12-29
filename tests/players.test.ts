import { createHash } from 'node:crypto'
import { DatabaseSync } from 'node:sqlite'
import { afterEach, describe, expect, it } from 'vitest'
import { Admin } from '../server/admin'
import { ScheduledEvents } from '../server/events'
import { profileHooks, readProfile } from '../server/matchmaking'
import { Moderation } from '../server/moderation'
import { Ratings } from '../server/ratings'
import { Rooms } from '../server/rooms'
import { Settings } from '../server/settings'
import { localStore } from '../server/store'
import { Telemetry } from '../server/telemetry'
import { Tournaments } from '../server/tournaments'
import { Wallet } from '../server/wallet'
import { createGame } from '../src/engine'

const KEY = 'owner-secret-key'
const token = (i: number) => i.toString(16).padStart(64, '0')
const digest = (i: number) => createHash('sha256').update(token(i)).digest('hex')
const DAY = 86_400_000
function setup() {
  // Noon in Israel, so day arithmetic never crosses midnight by accident.
  let now = Date.parse('2026-12-07T10:00:00Z')
  const db = new DatabaseSync(':memory:')
  const store = localStore(db)
  const rooms = new Rooms(db, () => createGame(3))
  const tournaments = new Tournaments(db, (seats, profiles, tournament, options) => rooms.open(seats, profiles, tournament, options))
  const events = new ScheduledEvents(db, tournaments, async () => undefined, undefined, () => now)
  const telemetry = new Telemetry(store, () => now)
  const ratings = new Ratings(store)
  const moderation = new Moderation(undefined, () => now)
  const wallet = new Wallet(store, () => now)
  profileHooks.rename = d => moderation.nameOf(d)
  profileHooks.seen = (d, p) => telemetry.named(d, p)
  const admin = new Admin({ events, settings: new Settings(undefined, () => now), telemetry, rooms, tournaments, version: '9', started: now, moderation, ratings, wallet }, KEY, () => now)
  const call = (method: string, path: string, body: Record<string, unknown> = {}) => admin.handle(method, '/api/admin/' + path, KEY, '1.1.1.1', async () => body) as Promise<any>
  const rate = async (i: number, name: string, tag: string, rating: number, games: number) => {
    await ratings.top(1)
    await store.query('INSERT INTO ratings VALUES (?,?,?,?,?,?,?,?,?)', [digest(i), name, tag, rating, games, games, 0, 0, now])
  }
  const settle = () => new Promise(resolve => setTimeout(resolve, 20))
  return { db, store, wallet, events, telemetry, ratings, moderation, admin, call, rate, settle, advance: (ms: number) => { now += ms }, now: () => now }
}
afterEach(() => { profileHooks.rename = undefined; profileHooks.seen = undefined })

describe('players and moderation', () => {
  it('finds a player by name or name#tag and shows the player card', async () => {
    const { call, rate, telemetry, settle, events, now } = setup()
    await telemetry.hello(token(1), { lang: 'he', platform: 'android', version: '2.0.32' })
    readProfile({ name: 'Dana', tag: 'AB12' }, digest(1))
    await rate(1, 'Dana', 'AB12', 1420, 12)
    readProfile({ name: 'Danny', tag: 'ZZ99' }, digest(2))
    await settle()
    const event = await call('POST', 'events', { theme: 'ivory', size: 8, starts: now() + 60_000 })
    events.join(event.id, token(1), { profile: { name: 'Dana', tag: 'AB12' } })

    expect((await call('GET', 'players/search/dan')).players.map((p: any) => p.name).sort()).toEqual(['Dana', 'Danny'])
    const [found] = (await call('GET', 'players/search/' + encodeURIComponent('dana#ab'))).players
    expect(found).toMatchObject({ digest: digest(1), name: 'Dana', tag: 'AB12', rating: 1420, tier: 'B' })
    const card = await call('GET', 'players/' + digest(1))
    expect(card.device).toMatchObject({ platform: 'android', lang: 'he', days: 1, online: true })
    expect(card.rating).toMatchObject({ rating: 1420, games: 12, rank: 1 })
    expect(card.events).toHaveLength(1)
    expect((await call('GET', 'players')).top[0]).toMatchObject({ name: 'Dana', digest: digest(1) })
  })
  it('blocks by scope until an end time, and the block is enforced', async () => {
    const { call, moderation, advance, now } = setup()
    await call('POST', `players/${digest(1)}/block`, { scope: 'rated', reason: 'Abusive name', until: now() + DAY })
    expect(() => moderation.check(digest(1), 'rated')).toThrow('You cannot play rated matches right now')
    expect(() => moderation.check(digest(1), 'events')).not.toThrow()
    await call('POST', `players/${digest(2)}/block`, { scope: 'competitions', reason: '' })
    expect(() => moderation.check(digest(2), 'events')).toThrow('You cannot join events right now')
    expect(() => moderation.check(digest(2), 'tournaments')).toThrow()
    expect(() => moderation.check(digest(2), 'rooms')).not.toThrow()
    expect((await call('GET', 'players')).blocked.map((b: any) => b.digest).sort()).toEqual([digest(1), digest(2)].sort())
    advance(DAY + 1)
    expect(() => moderation.check(digest(1), 'rated')).not.toThrow()
    await call('POST', `players/${digest(2)}/unblock`)
    expect((await call('GET', 'players')).blocked).toEqual([])
    await expect(call('POST', `players/${digest(3)}/block`, { scope: 'everything' })).rejects.toThrow('Choose what to block')
    expect((await call('GET', 'feed')).feed.map((f: any) => f.kind)).toEqual(['unblocked', 'blocked', 'blocked'])
  })
  it('an event refuses a blocked player', async () => {
    const { call, events, moderation, now } = setup()
    const event = await call('POST', 'events', { theme: 'midnight', size: 8, starts: now() + 60_000 })
    moderation.block(digest(5), { scope: 'all' })
    expect(() => events.join(event.id, token(5), { profile: { name: 'Eve', tag: 'EEEE' } }, d => moderation.check(d, 'events'))).toThrow('You cannot join events right now')
  })
  it('forces a name everywhere the server reads it, and resets a rating', async () => {
    const { call, rate, ratings, settle } = setup()
    await rate(1, 'Rude', 'AB12', 1500, 30)
    await call('POST', `players/${digest(1)}/rename`, { name: 'Player 1' })
    expect(readProfile({ name: 'Rude', tag: 'AB12' }, digest(1))).toEqual({ name: 'Player 1', tag: 'AB12' })
    expect(readProfile({ name: 'Other', tag: 'CD34' }, digest(2))).toEqual({ name: 'Other', tag: 'CD34' })
    expect(await ratings.byDigest(digest(1))).toMatchObject({ name: 'Player 1' })
    await expect(call('POST', `players/${digest(1)}/rename`, { name: '' })).rejects.toThrow('Invalid player name')
    await call('POST', `players/${digest(1)}/reset`)
    expect(await ratings.byDigest(digest(1))).toMatchObject({ rating: 1200, games: 0, tier: null })
    await call('POST', `players/${digest(1)}/rename`, { name: null })
    await settle()
    expect(readProfile({ name: 'Rude', tag: 'AB12' }, digest(1))!.name).toBe('Rude')
  })
})

describe('statistics', () => {
  it('counts daily players, who came back, busy hours, games and the audience', async () => {
    const { call, telemetry, rate, advance } = setup()
    // Day 1: three new devices; day 2: one comes back; day 8: another comes back; then a quiet week.
    for (const i of [1, 2, 3]) await telemetry.hello(token(i), { lang: i === 3 ? 'en' : 'he', platform: i === 1 ? 'android' : 'web', version: '2.0.32' })
    telemetry.report(token(1), { level: 'expert', result: 'win', ms: 600_000, calls: 2 })
    telemetry.report(token(1), { level: 'expert', result: 'loss', ms: 300_000, calls: 0 })
    telemetry.game({ kind: 'rated', result: 'done' })
    advance(DAY)
    await telemetry.hello(token(1), { lang: 'he', platform: 'android', version: '2.0.32' })
    advance(6 * DAY)
    await telemetry.hello(token(2), { lang: 'he', platform: 'web', version: '2.0.32' })
    advance(7 * DAY)
    await telemetry.flush()
    await rate(1, 'A', 'AAAA', 1550, 20)
    await rate(2, 'B', 'BBBB', 1210, 2)

    const stats = await call('GET', 'stats/30')
    expect(stats.days).toHaveLength(30)
    const first = stats.days.find((d: any) => d.fresh === 3)
    expect(first).toMatchObject({ active: 3, returning: 0 })
    expect(stats.days.filter((d: any) => d.returning === 1)).toHaveLength(2)
    expect(stats.retention.d1).toEqual({ cohort: 3, back: 1 })
    expect(stats.retention.d7).toEqual({ cohort: 3, back: 2 })
    expect(stats.retention.d30).toEqual({ cohort: 0, back: 0 })
    expect(stats.heat.flat().reduce((a: number, b: number) => a + b, 0)).toBe(5)
    const computer = stats.games.filter((g: any) => g.kind === 'computer')
    expect(computer.map((g: any) => [g.level, g.result, g.n, g.ms, g.calls]).sort()).toEqual([['expert', 'loss', 1, 300_000, 0], ['expert', 'win', 1, 600_000, 2]])
    expect(stats.audience.platforms).toEqual(expect.arrayContaining([{ key: 'android', n: 1 }, { key: 'web', n: 2 }]))
    expect(stats.audience.languages).toEqual(expect.arrayContaining([{ key: 'he', n: 2 }, { key: 'en', n: 1 }]))
    expect(stats.ratings).toMatchObject({ total: 2, tiers: { A: 1, new: 1 } })
    await expect(call('GET', 'stats/12')).rejects.toThrow('Choose 7, 30 or 90 days')
  })

  it('shows the wallet on the player card, gives and takes coins with a reason in the log, and counts coins', async () => {
    const { call, wallet } = setup()
    expect((await call('GET', 'players/' + digest(1))).wallet).toBeNull()
    await wallet.view(digest(1))
    expect(await call('POST', 'players/' + digest(1) + '/coins', { delta: 400, reason: 'Tournament prize' })).toEqual({ coins: 450, moved: 400 })
    await wallet.buy(digest(1), 'back:silk')
    await expect(call('POST', 'players/' + digest(1) + '/coins', { delta: 5, reason: ' ' })).rejects.toThrow('Write a reason')
    await expect(call('POST', 'players/' + digest(1) + '/coins', { delta: 1.5, reason: 'x' })).rejects.toThrow('Enter a whole number of coins')
    await call('POST', 'players/' + digest(1) + '/coins', { delta: -100, reason: 'Refund' })
    const card = await call('GET', 'players/' + digest(1))
    expect(card.wallet).toMatchObject({ coins: 230, earned: 450, spent: 220, wins: 0, owned: [{ item: 'back:silk', how: 'bought' }] })
    expect(card.wallet.recent[0]).toMatchObject({ reason: 'grant', delta: -100, note: 'Refund' })
    const feed = (await call('GET', 'feed')).feed
    expect(feed[0]).toMatchObject({ kind: 'coins', detail: { delta: -100, reason: 'Refund', coins: 230 } })
    const stats = await call('GET', 'stats/7')
    expect(stats.coins).toMatchObject({ wallets: 1, balance: 230, items: [{ item: 'back:silk', count: 1 }] })
    expect(stats.coins.sources).toEqual(expect.arrayContaining([{ reason: 'grant', coins: 300, count: 2 }, { reason: 'welcome', coins: 50, count: 1 }]))
  })
})
