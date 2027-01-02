import { blockedName } from '../src/nameFilter'
import { createHash } from 'node:crypto'
import type { DatabaseSync } from 'node:sqlite'
import { RoomError } from './rooms'
import type { Durable } from './durable'

/** One finished daily-deal result as shown on the shared leaderboard. */
export type DailyEntry = { rank: number; name: string; tag: string; seconds: number; you?: boolean }
export type DailyBoard = { date: string; players: number; winners: number; top: DailyEntry[]; you?: DailyEntry & { won: boolean } }

/** A result as stored. */
type Saved = { date: string; player: string; name: string; tag: string; seconds: number; won: number; created: number }

const TOP = 20
const KEEP_DAYS = 30
const DAY = 86_400_000
const MIN_SECONDS = 20
const MAX_SECONDS = 6 * 3600

const utcDate = (time: number) => new Date(time).toISOString().slice(0, 10)

/**
 * Shared daily-deal leaderboard. Results are self-reported by the client, so the server only
 * enforces sane bounds, one result per player key and date (the first one counts), and dates
 * near the server's own calendar day (players live in different time zones). `durable` mirrors the results, so the
 * board outlives a restart of a server whose own disk is wiped.
 */
export class Daily {
  constructor(private db: DatabaseSync, private now = () => Date.now(), private durable?: Durable) {
    db.exec('CREATE TABLE IF NOT EXISTS daily (date TEXT NOT NULL, player TEXT NOT NULL, name TEXT NOT NULL, tag TEXT NOT NULL, seconds INTEGER NOT NULL, won INTEGER NOT NULL, created INTEGER NOT NULL, PRIMARY KEY(date, player)); CREATE INDEX IF NOT EXISTS daily_rank ON daily(date, won, seconds, created)')
  }
  private checkDate(date: string, submitting: boolean) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(Date.parse(date + 'T00:00:00Z'))) throw new RoomError(400, 'Invalid daily request')
    const now = this.now()
    const allowed = submitting ? [-1, 0, 1] : Array.from({ length: KEEP_DAYS + 2 }, (_, i) => 1 - i)
    if (!allowed.some(offset => utcDate(now + offset * DAY) === date)) throw new RoomError(400, 'Invalid daily request')
  }
  private player(token: string) {
    if (!/^[a-f0-9]{64}$/.test(token)) throw new RoomError(400, 'Invalid daily request')
    return createHash('sha256').update('daily:' + token).digest('hex')
  }
  /** After a restart: brings back the results the local disk lost, and lets go of the ones past their 30 days. */
  async restore() {
    if (!this.durable) return 0
    const oldest = utcDate(this.now() - (KEEP_DAYS + 1) * DAY)
    let count = 0
    for (const { id, value } of await this.durable.all<Saved>('daily')) {
      if (value.date < oldest) { this.durable.remove('daily', id); continue }
      count += Number(this.insert(value).changes)
    }
    return count
  }
  private insert(r: Saved) {
    return this.db.prepare('INSERT OR IGNORE INTO daily (date, player, name, tag, seconds, won, created) VALUES (?, ?, ?, ?, ?, ?, ?)')
      .run(r.date, r.player, r.name, r.tag, r.seconds, r.won, r.created)
  }
  /** Deletes the results that match, here and in the durable copy. */
  private drop(where: string, ...args: string[]) {
    const gone = this.db.prepare('SELECT date, player FROM daily WHERE ' + where).all(...args) as { date: string; player: string }[]
    for (const row of gone) this.durable?.remove('daily', row.date + ':' + row.player)
    if (gone.length) this.db.prepare('DELETE FROM daily WHERE ' + where).run(...args)
  }
  /** The owner's pre-launch reset: every daily result. */
  eraseAll() { this.drop('1=1') }
  /** Removes the player's daily results (their account was deleted). */
  erase(token: string) { this.drop('player = ?', this.player(token)) }
  submit(date: string, token: string, input: Record<string, unknown>): DailyBoard {
    this.checkDate(date, true)
    const player = this.player(token)
    const name = typeof input.name === 'string' ? input.name.normalize('NFKC').trim() : ''
    const tag = typeof input.tag === 'string' ? input.tag.toUpperCase() : ''
    if (!name || Array.from(name).length > 20 || /[\p{C}]/u.test(name) || !/^[A-Z0-9]{4}$/.test(tag)) throw new RoomError(400, 'Invalid player name')
    if (blockedName(name)) throw new RoomError(400, 'Choose another name')
    const seconds = input.seconds
    if (typeof seconds !== 'number' || !Number.isInteger(seconds) || seconds < MIN_SECONDS || seconds > MAX_SECONDS || typeof input.won !== 'boolean') throw new RoomError(400, 'Invalid daily request')
    const result: Saved = { date, player, name, tag, seconds, won: input.won ? 1 : 0, created: this.now() }
    if (Number(this.insert(result).changes)) this.durable?.put('daily', date + ':' + player, result)
    this.drop('date < ?', utcDate(this.now() - (KEEP_DAYS + 1) * DAY))
    return this.board(date, token)
  }
  board(date: string, token = ''): DailyBoard {
    this.checkDate(date, false)
    const player = /^[a-f0-9]{64}$/.test(token) ? this.player(token) : ''
    type Row = { player: string; name: string; tag: string; seconds: number; won: number; created: number }
    const counts = this.db.prepare('SELECT count(*) AS players, coalesce(sum(won), 0) AS winners FROM daily WHERE date = ?').get(date) as { players: number; winners: number }
    const rows = this.db.prepare('SELECT player, name, tag, seconds, won, created FROM daily WHERE date = ? AND won = 1 ORDER BY seconds, created LIMIT ?').all(date, TOP) as Row[]
    const top = rows.map((row, i): DailyEntry => ({ rank: i + 1, name: row.name, tag: row.tag, seconds: row.seconds, ...(row.player === player ? { you: true } : {}) }))
    const board: DailyBoard = { date, players: Number(counts.players), winners: Number(counts.winners), top }
    const mine = player ? this.db.prepare('SELECT player, name, tag, seconds, won, created FROM daily WHERE date = ? AND player = ?').get(date, player) as Row | undefined : undefined
    if (mine) {
      const ahead = mine.won ? (this.db.prepare('SELECT count(*) AS n FROM daily WHERE date = ? AND won = 1 AND (seconds < ? OR (seconds = ? AND created < ?))').get(date, mine.seconds, mine.seconds, mine.created) as { n: number }).n : 0
      board.you = { rank: mine.won ? Number(ahead) + 1 : 0, name: mine.name, tag: mine.tag, seconds: mine.seconds, won: !!mine.won, you: true }
    }
    return board
  }
}
