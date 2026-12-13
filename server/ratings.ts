import type { Profile } from './matchmaking'
import type { Row, Store } from './store'

/** Every player starts here. */
export const START = 1200
/** Games before a player gets a tier (until then the rating is still settling). */
export const PROVISIONAL = 5
export type Tier = 'A' | 'B' | 'C' | 'D'
/** A player's rating after a rated round, and what that round changed. */
export type RatingChange = { rating: number; delta: number; tier: Tier | null }
export type Standing = { name: string; tag: string; rating: number; games: number; wins: number; losses: number; draws: number; tier: Tier | null }
export type Mine = Standing & { rank: number | null }
type End = { kind: 'win'; player: 0 | 1 } | { kind: 'draw' }

/** The chance (0..1) that a player rated `a` beats one rated `b`. */
export const expected = (a: number, b: number) => 1 / (1 + 10 ** ((b - a) / 400))
/** New players move faster, until their rating settles. */
export const factor = (games: number) => games < 10 ? 40 : 24
export const tierOf = (rating: number, games: number): Tier | null =>
  games < PROVISIONAL ? null : rating >= 1500 ? 'A' : rating >= 1300 ? 'B' : rating >= 1100 ? 'C' : 'D'

const num = (value: unknown) => Number(value ?? 0)
const standing = (row: Row): Standing => ({
  name: String(row.name), tag: String(row.tag), rating: num(row.rating), games: num(row.games),
  wins: num(row.wins), losses: num(row.losses), draws: num(row.draws), tier: tierOf(num(row.rating), num(row.games)),
})

/**
 * Elo ratings of online players, kept by device identity (the digest of the player's token, never shown).
 * Only rounds dealt through "Find a player" count: games with a friend and private tournaments do not.
 */
export class Ratings {
  private schema?: Promise<void>
  private queue: Promise<unknown> = Promise.resolve()
  private board?: { at: number; players: Standing[]; total: number }
  constructor(private store: Store, private retries = [1_000, 5_000]) {}
  get kind() { return this.store.kind }
  private ready() {
    this.schema ??= (async () => {
      await this.store.query('CREATE TABLE IF NOT EXISTS ratings (digest TEXT PRIMARY KEY, name TEXT NOT NULL, tag TEXT NOT NULL, rating INTEGER NOT NULL, games INTEGER NOT NULL, wins INTEGER NOT NULL, losses INTEGER NOT NULL, draws INTEGER NOT NULL, updated INTEGER NOT NULL)')
      await this.store.query('CREATE INDEX IF NOT EXISTS ratings_rank ON ratings(rating)')
    })().catch(error => { this.schema = undefined; throw error })
    return this.schema
  }
  /** One rated round at a time on this server, so two quick rounds of the same player read each other's result. */
  private serial<T>(work: () => Promise<T>) {
    const run = this.queue.then(work, work)
    this.queue = run.catch(() => undefined)
    return run
  }
  /** Records a rated round between two players (seat digests, host first) and returns both new ratings. */
  record(seats: [string, string], profiles: [Profile | null, Profile | null], end: End): Promise<[RatingChange, RatingChange]> {
    return this.serial(async () => {
      for (let attempt = 0; ; attempt++) {
        try { return await this.apply(seats, profiles, end) } catch (error) {
          if (attempt >= this.retries.length) throw error
          await new Promise(resolve => setTimeout(resolve, this.retries[attempt]))
        }
      }
    })
  }
  private async apply(seats: [string, string], profiles: [Profile | null, Profile | null], end: End): Promise<[RatingChange, RatingChange]> {
    await this.ready()
    const rows = await this.store.query('SELECT digest,rating,games FROM ratings WHERE digest IN (?,?)', seats)
    const before = seats.map(digest => rows.find(row => row.digest === digest)) .map(row => ({ rating: row ? num(row.rating) : START, games: row ? num(row.games) : 0 }))
    const score = end.kind === 'draw' ? [0.5, 0.5] : end.player === 0 ? [1, 0] : [0, 1]
    const now = Date.now()
    const change = ([0, 1] as const).map(i => {
      const delta = Math.round(factor(before[i].games) * (score[i] - expected(before[i].rating, before[1 - i].rating)))
      return { rating: before[i].rating + delta, delta, tier: tierOf(before[i].rating + delta, before[i].games + 1) }
    }) as [RatingChange, RatingChange]
    // The change is added, not set, so a round recorded meanwhile by another server is not overwritten.
    await this.store.transaction(seats.map((digest, i) => ({
      sql: 'INSERT INTO ratings(digest,name,tag,rating,games,wins,losses,draws,updated) VALUES (?,?,?,?,1,?,?,?,?) ' +
        'ON CONFLICT(digest) DO UPDATE SET name=excluded.name,tag=excluded.tag,rating=rating+?,games=games+1,' +
        'wins=wins+excluded.wins,losses=losses+excluded.losses,draws=draws+excluded.draws,updated=excluded.updated',
      args: [digest, profiles[i]?.name ?? 'Player', profiles[i]?.tag ?? '0000', START + change[i].delta,
        score[i] === 1 ? 1 : 0, score[i] === 0 ? 1 : 0, score[i] === 0.5 ? 1 : 0, now, change[i].delta],
    })))
    this.board = undefined
    return change
  }
  /** A player's own rating and place, or null before the first rated round. */
  async mine(digest: string): Promise<Mine | null> {
    await this.ready()
    const [row] = await this.store.query('SELECT name,tag,rating,games,wins,losses,draws,(SELECT COUNT(*) FROM ratings o WHERE o.rating>r.rating)+1 AS rank FROM ratings r WHERE digest=?', [digest])
    return row ? { ...standing(row), rank: num(row.rank) } : null
  }
  /** For the owner: rated players by device identity, matching a name or tag. */
  async find(text: string, limit = 30) {
    await this.ready()
    const [name, tag] = text.split('#')
    const rows = await this.store.query('SELECT digest,name,tag,rating,games,wins,losses,draws FROM ratings WHERE name LIKE ? ' + (tag ? 'AND tag LIKE ? ' : '') + 'ORDER BY rating DESC LIMIT ?',
      tag ? ['%' + name.trim() + '%', tag.trim().toUpperCase() + '%', limit] : ['%' + name.trim() + '%', limit])
    return rows.map(row => ({ digest: String(row.digest), ...standing(row) }))
  }
  async byDigest(digest: string) {
    await this.ready()
    const [row] = await this.store.query('SELECT digest,name,tag,rating,games,wins,losses,draws,(SELECT COUNT(*) FROM ratings o WHERE o.rating>r.rating)+1 AS rank FROM ratings r WHERE digest=?', [digest])
    return row ? { ...standing(row), rank: num(row.rank) } : null
  }
  /** For the owner: the top players with their device identity. */
  async top(limit = 20) {
    await this.ready()
    const rows = await this.store.query('SELECT digest,name,tag,rating,games,wins,losses,draws FROM ratings ORDER BY rating DESC,games DESC LIMIT ?', [limit])
    return rows.map(row => ({ digest: String(row.digest), ...standing(row) }))
  }
  /** Players per tier (and still provisional), and a histogram of ratings in steps of 50. */
  async distribution() {
    await this.ready()
    const rows = await this.store.query('SELECT rating, games FROM ratings')
    const tiers: Record<string, number> = { A: 0, B: 0, C: 0, D: 0, new: 0 }
    const buckets: Record<number, number> = {}
    for (const row of rows) {
      const tier = tierOf(num(row.rating), num(row.games))
      tiers[tier ?? 'new']++
      const bucket = Math.floor(num(row.rating) / 50) * 50
      buckets[bucket] = (buckets[bucket] ?? 0) + 1
    }
    return { total: rows.length, tiers, buckets: Object.entries(buckets).map(([from, n]) => ({ from: Number(from), n })).sort((a, b) => a.from - b.from) }
  }
  /** The owner's reset: back to the start rating with no games. */
  async reset(digest: string) {
    await this.ready()
    await this.serial(() => this.store.query('UPDATE ratings SET rating=?, games=0, wins=0, losses=0, draws=0, updated=? WHERE digest=?', [START, Date.now(), digest]))
    this.board = undefined
  }
  /** After the owner's reset: the cached leaderboard is dropped. */
  forget() { this.board = undefined }
  async rename(digest: string, name: string) {
    await this.ready()
    await this.serial(() => this.store.query('UPDATE ratings SET name=? WHERE digest=?', [name, digest]))
    this.board = undefined
  }
  /** The top players, refreshed at most every 15 seconds. */
  async leaderboard(limit = 50) {
    if (this.board && Date.now() - this.board.at < 15_000) return { players: this.board.players, total: this.board.total }
    await this.ready()
    const rows = await this.store.query('SELECT name,tag,rating,games,wins,losses,draws FROM ratings ORDER BY rating DESC,games DESC,updated ASC LIMIT ?', [limit])
    const [count] = await this.store.query('SELECT COUNT(*) AS n FROM ratings')
    this.board = { at: Date.now(), players: rows.map(standing), total: num(count?.n) }
    return { players: this.board.players, total: this.board.total }
  }
}
