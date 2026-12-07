import { createHash } from 'node:crypto'
import { daysBack, zoneDay, zoneHour } from './clock'
import { RoomError } from './rooms'
import type { Store } from './store'

/** Games the statistics count: against the computer (reported by the app) and online (seen by the server). */
export const GAME_KINDS = ['computer', 'rated', 'friend', 'tournament', 'event', 'daily'] as const
export type GameKind = (typeof GAME_KINDS)[number]
export type GameRecord = { kind: GameKind; level?: string; result: 'win' | 'loss' | 'draw' | 'done'; ms?: number; calls?: number }
type Day = { active: number; fresh: number; returning: number; games: Partial<Record<GameKind, number>> }

const PLATFORMS = ['web', 'android', 'ios'] as const
const LEVELS = ['easy', 'normal', 'hard', 'expert']

/**
 * Anonymous usage counts for the owner's dashboard: one row per device (a hash of its random game token, never
 * a name or an address), the days it came back, busy hours and game totals. Writes are throttled and batched,
 * so a busy day costs the durable store a few hundred small writes.
 */
export class Telemetry {
  private ready: Promise<void>
  /** Devices seen in the last minutes, for "online now". */
  private seen = new Map<string, number>()
  private written = new Map<string, number>()
  private games = new Map<string, { day: string; kind: string; level: string; result: string; n: number; ms: number; calls: number }>()
  private cache?: { at: number; value: unknown }
  private newThisHour = { hour: 0, count: 0 }
  constructor(private store: Store, private now = Date.now) {
    this.ready = store.transaction([
      { sql: 'CREATE TABLE IF NOT EXISTS devices (digest TEXT PRIMARY KEY, first_day TEXT, last_day TEXT, days INTEGER, platform TEXT, lang TEXT, version TEXT, last_seen INTEGER)' },
      { sql: 'CREATE TABLE IF NOT EXISTS device_days (day TEXT, digest TEXT, PRIMARY KEY(day, digest))' },
      { sql: 'CREATE TABLE IF NOT EXISTS usage_hours (day TEXT, hour INTEGER, n INTEGER, PRIMARY KEY(day, hour))' },
      { sql: 'CREATE TABLE IF NOT EXISTS games (day TEXT, kind TEXT, level TEXT, result TEXT, n INTEGER, ms INTEGER, calls INTEGER, PRIMARY KEY(day, kind, level, result))' },
    ]).catch(error => { console.error('Statistics unavailable:', error instanceof Error ? error.message : error) })
  }
  /** The app is open on a device: counted once an hour in the store, and as online for five minutes. */
  async hello(token: string, body: Record<string, unknown>) {
    if (!/^[a-f0-9]{64}$/.test(token)) throw new RoomError(401, 'Invalid request')
    const digest = createHash('sha256').update(token).digest('hex')
    const now = this.now()
    this.seen.set(digest, now)
    if (this.seen.size > 20_000) for (const [key, at] of this.seen) if (at < now - 5 * 60_000) this.seen.delete(key)
    if ((this.written.get(digest) ?? 0) > now - 3_600_000) return { ok: true }
    // A cap on unknown devices per hour keeps a flood of made-up tokens away from the store.
    const hour = Math.floor(now / 3_600_000)
    if (this.newThisHour.hour !== hour) this.newThisHour = { hour, count: 0 }
    if (!this.written.has(digest) && ++this.newThisHour.count > 2_000) return { ok: true }
    this.written.set(digest, now)
    const platform = PLATFORMS.find(p => p === body.platform) ?? 'web'
    const lang = body.lang === 'he' ? 'he' : 'en'
    const version = typeof body.version === 'string' && /^\d{1,3}\.\d{1,3}\.\d{1,4}$/.test(body.version) ? body.version : ''
    const day = zoneDay(now)
    await this.ready
    await this.store.transaction([
      { sql: `INSERT INTO devices(digest,first_day,last_day,days,platform,lang,version,last_seen) VALUES (?,?,?,1,?,?,?,?)
        ON CONFLICT(digest) DO UPDATE SET days=days+(CASE WHEN last_day<>excluded.last_day THEN 1 ELSE 0 END), last_day=excluded.last_day,
        platform=excluded.platform, lang=excluded.lang, version=excluded.version, last_seen=excluded.last_seen`, args: [digest, day, day, platform, lang, version, now] },
      { sql: 'INSERT OR IGNORE INTO device_days(day,digest) VALUES (?,?)', args: [day, digest] },
      { sql: 'INSERT INTO usage_hours(day,hour,n) VALUES (?,?,1) ON CONFLICT(day,hour) DO UPDATE SET n=n+1', args: [day, zoneHour(now)] },
    ]).catch(error => console.error('Statistics write failed:', error instanceof Error ? error.message : error))
    return { ok: true }
  }
  /** A finished game against the computer, as the app reports it. */
  report(token: string, body: Record<string, unknown>) {
    if (!/^[a-f0-9]{64}$/.test(token)) throw new RoomError(401, 'Invalid request')
    const level = LEVELS.includes(String(body.level)) ? String(body.level) : ''
    const result = body.result === 'win' || body.result === 'loss' || body.result === 'draw' ? body.result : undefined
    if (!level || !result) throw new RoomError(400, 'Invalid report')
    const ms = Math.min(Math.max(0, Number(body.ms) || 0), 3 * 3_600_000), calls = Math.min(Math.max(0, Math.floor(Number(body.calls) || 0)), 200)
    this.game({ kind: 'computer', level, result, ms, calls })
    return { ok: true }
  }
  /** Counts a game in today's totals (written to the store about once a minute). */
  game(record: GameRecord) {
    const day = zoneDay(this.now()), level = record.level ?? '', key = [day, record.kind, level, record.result].join('|')
    const row = this.games.get(key) ?? { day, kind: record.kind, level, result: record.result, n: 0, ms: 0, calls: 0 }
    row.n++; row.ms += Math.round(record.ms ?? 0); row.calls += record.calls ?? 0
    this.games.set(key, row)
  }
  async flush() {
    if (!this.games.size) return
    const rows = [...this.games.values()]
    this.games.clear()
    await this.ready
    await this.store.transaction(rows.map(r => ({ sql: `INSERT INTO games(day,kind,level,result,n,ms,calls) VALUES (?,?,?,?,?,?,?)
      ON CONFLICT(day,kind,level,result) DO UPDATE SET n=n+excluded.n, ms=ms+excluded.ms, calls=calls+excluded.calls`, args: [r.day, r.kind, r.level, r.result, r.n, r.ms, r.calls] })))
      .catch(error => {
        console.error('Statistics write failed:', error instanceof Error ? error.message : error)
        for (const r of rows) this.game({ kind: r.kind as GameKind, level: r.level, result: r.result as GameRecord['result'] })
      })
  }
  online() { const since = this.now() - 5 * 60_000; let n = 0; for (const at of this.seen.values()) if (at >= since) n++; return n }

  /** Today and yesterday, and two weeks of daily active players, for the dashboard. */
  async overview() {
    if (this.cache && this.cache.at > this.now() - 15_000) return { online: this.online(), ...this.cache.value as object }
    await this.ready
    const today = zoneDay(this.now()), days = daysBack(today, 14)
    const [active, fresh, games] = await Promise.all([
      this.store.query('SELECT day, COUNT(*) AS n FROM device_days WHERE day>=? GROUP BY day', [days[0]]),
      this.store.query('SELECT first_day AS day, COUNT(*) AS n FROM devices WHERE first_day>=? GROUP BY first_day', [days[0]]),
      this.store.query('SELECT day, kind, SUM(n) AS n FROM games WHERE day>=? GROUP BY day, kind', [days[0]]),
    ])
    const daily: Record<string, Day> = Object.fromEntries(days.map(d => [d, { active: 0, fresh: 0, returning: 0, games: {} }]))
    for (const r of active) if (daily[String(r.day)]) daily[String(r.day)].active = Number(r.n)
    for (const r of fresh) if (daily[String(r.day)]) daily[String(r.day)].fresh = Number(r.n)
    for (const r of games) if (daily[String(r.day)]) daily[String(r.day)].games[String(r.kind) as GameKind] = Number(r.n)
    // Games still waiting to be written count too.
    for (const r of this.games.values()) if (daily[r.day]) daily[r.day].games[r.kind as GameKind] = (daily[r.day].games[r.kind as GameKind] ?? 0) + r.n
    for (const d of Object.values(daily)) d.returning = Math.max(0, d.active - d.fresh)
    const value = { days: days.map(day => ({ day, ...daily[day] })) }
    this.cache = { at: this.now(), value }
    return { online: this.online(), ...value }
  }
}
