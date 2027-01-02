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
const device = (row: Record<string, unknown>) => ({ digest: String(row.digest), name: row.name ? String(row.name) : undefined, tag: row.tag ? String(row.tag) : undefined,
  firstDay: row.first_day ? String(row.first_day) : undefined, lastDay: row.last_day ? String(row.last_day) : undefined, days: Number(row.days ?? 0),
  platform: row.platform ? String(row.platform) : undefined, lang: row.lang ? String(row.lang) : undefined })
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
    ]).then(async () => {
      // 2.0.32: the name a device plays under, for the owner's player search. Adding a column that exists fails harmlessly.
      for (const column of ['name', 'tag']) await store.query(`ALTER TABLE devices ADD COLUMN ${column} TEXT`).catch(() => undefined)
      // 2.0.177: when a device was first seen that day, for the board's same-hour comparison.
      await store.query('ALTER TABLE device_days ADD COLUMN at INTEGER').catch(() => undefined)
    }).catch(error => { console.error('Statistics unavailable:', error instanceof Error ? error.message : error) })
  }
  private names = new Map<string, string>()
  /** After the owner's reset: names are written again as players are seen. */
  forgetNames() { this.names.clear() }
  /** The name a device plays under (seen when the server reads a profile); written only when it changes. */
  named(digest: string, profile: { name: string; tag: string }) {
    const label = profile.name + '#' + profile.tag
    if (this.names.get(digest) === label) return
    this.names.set(digest, label)
    if (this.names.size > 50_000) this.names.clear()
    void this.ready.then(() => this.store.query(`INSERT INTO devices(digest,days,name,tag) VALUES (?,0,?,?) ON CONFLICT(digest) DO UPDATE SET name=excluded.name, tag=excluded.tag`,
      [digest, profile.name, profile.tag])).catch(error => console.error('Statistics write failed:', error instanceof Error ? error.message : error))
  }
  /** Names a device that has no name yet (a Google sign-in), so the owner sees it before it plays. */
  namedIfUnnamed(digest: string, profile: { name: string; tag: string }) {
    void this.ready.then(() => this.store.query(`INSERT INTO devices(digest,days,name,tag) VALUES (?,0,?,?) ON CONFLICT(digest) DO UPDATE SET name=excluded.name, tag=excluded.tag WHERE devices.name IS NULL`,
      [digest, profile.name, profile.tag])).catch(error => console.error('Statistics write failed:', error instanceof Error ? error.message : error))
  }
  /** For the owner: the newest devices that opened the app, newest first (every player shows up, named or not). */
  async recent(limit = 40) {
    await this.ready
    const rows = await this.store.query('SELECT digest,name,tag,first_day,last_day,days,platform,lang,last_seen FROM devices ORDER BY rowid DESC LIMIT ?', [limit])
    return rows.map(row => ({ ...device(row), lastSeen: row.last_seen ? Number(row.last_seen) : undefined, online: (this.seen.get(String(row.digest)) ?? 0) >= this.now() - 5 * 60_000 }))
  }
  /** For the owner: devices that played under a matching name or tag. */
  async find(text: string, limit = 30) {
    await this.ready
    const [name, tag] = text.split('#')
    const rows = await this.store.query('SELECT digest,name,tag,first_day,last_day,days,platform,lang FROM devices WHERE name LIKE ? ' + (tag ? 'AND tag LIKE ? ' : '') + 'ORDER BY last_seen DESC LIMIT ?',
      tag ? ['%' + name.trim() + '%', tag.trim().toUpperCase() + '%', limit] : ['%' + name.trim() + '%', limit])
    return rows.map(device)
  }
  async device(digest: string) {
    await this.ready
    const [row] = await this.store.query('SELECT digest,name,tag,first_day,last_day,days,platform,lang,version,last_seen FROM devices WHERE digest=?', [digest])
    return row ? { ...device(row), version: row.version ? String(row.version) : undefined, lastSeen: row.last_seen ? Number(row.last_seen) : undefined,
      online: (this.seen.get(digest) ?? 0) >= this.now() - 5 * 60_000 } : null
  }
  /**
   * The statistics screens for the last `range` days: daily players (new and returning), how many came back within
   * 1, 7 and 30 days, busy hours by weekday, games by kind and level, and the audience (platform, language, version).
   */
  async stats(range: number) {
    await this.ready
    const today = zoneDay(this.now()), days = daysBack(today, range), from = days[0]
    const back = (n: number) => `SUM(CASE WHEN EXISTS(SELECT 1 FROM device_days x WHERE x.digest=d.digest AND x.day>d.first_day AND x.day<=date(d.first_day,'+${n} day')) THEN 1 ELSE 0 END)`
    const [active, fresh, games, hours, cohorts, platforms, languages, versions] = await Promise.all([
      this.store.query('SELECT day, COUNT(*) AS n FROM device_days WHERE day>=? GROUP BY day', [from]),
      this.store.query('SELECT first_day AS day, COUNT(*) AS n FROM devices WHERE first_day>=? GROUP BY first_day', [from]),
      this.store.query('SELECT day, kind, level, result, SUM(n) AS n, SUM(ms) AS ms, SUM(calls) AS calls FROM games WHERE day>=? GROUP BY day, kind, level, result', [from]),
      this.store.query('SELECT day, hour, n FROM usage_hours WHERE day>=?', [from]),
      this.store.query(`SELECT first_day AS day, COUNT(*) AS n, ${back(1)} AS d1, ${back(7)} AS d7, ${back(30)} AS d30 FROM devices d WHERE first_day>=? GROUP BY first_day ORDER BY first_day`, [from]),
      this.store.query('SELECT platform AS k, COUNT(*) AS n FROM devices WHERE last_day>=? GROUP BY platform', [from]),
      this.store.query('SELECT lang AS k, COUNT(*) AS n FROM devices WHERE last_day>=? GROUP BY lang', [from]),
      this.store.query('SELECT version AS k, COUNT(*) AS n FROM devices WHERE last_day>=? GROUP BY version ORDER BY n DESC LIMIT 8', [from]),
    ])
    const byDay: Record<string, { day: string; active: number; fresh: number; returning: number }> = Object.fromEntries(days.map(day => [day, { day, active: 0, fresh: 0, returning: 0 }]))
    for (const r of active) if (byDay[String(r.day)]) byDay[String(r.day)].active = Number(r.n)
    for (const r of fresh) if (byDay[String(r.day)]) byDay[String(r.day)].fresh = Number(r.n)
    for (const d of Object.values(byDay)) d.returning = Math.max(0, d.active - d.fresh)
    // Busy hours: device-hours by weekday (0 = Sunday) and hour, Israel time.
    const heat = Array.from({ length: 7 }, () => Array<number>(24).fill(0))
    for (const r of hours) heat[new Date(String(r.day) + 'T12:00:00Z').getUTCDay()][Number(r.hour)] += Number(r.n)
    // Retention counts only cohorts old enough for each window.
    const age = (day: string) => Math.round((Date.parse(today + 'T12:00:00Z') - Date.parse(day + 'T12:00:00Z')) / 86_400_000)
    const retention = { d1: { cohort: 0, back: 0 }, d7: { cohort: 0, back: 0 }, d30: { cohort: 0, back: 0 } }
    for (const r of cohorts) for (const [key, n] of [['d1', 1], ['d7', 7], ['d30', 30]] as const) if (age(String(r.day)) >= n) {
      retention[key].cohort += Number(r.n); retention[key].back += Number(r[key])
    }
    const pending = [...this.games.values()].filter(r => r.day >= from)
    const gameRows = [...games.map(r => ({ day: String(r.day), kind: String(r.kind), level: String(r.level ?? ''), result: String(r.result), n: Number(r.n), ms: Number(r.ms), calls: Number(r.calls) })), ...pending]
    const counts = (rows: Record<string, unknown>[]) => rows.map(r => ({ key: r.k ? String(r.k) : '', n: Number(r.n) }))
    return { range, today, days: days.map(day => byDay[day]), heat, retention,
      cohorts: cohorts.map(r => ({ day: String(r.day), n: Number(r.n), d1: Number(r.d1), d7: Number(r.d7), d30: Number(r.d30) })),
      games: gameRows, audience: { platforms: counts(platforms), languages: counts(languages), versions: counts(versions) } }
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
        ON CONFLICT(digest) DO UPDATE SET days=days+(CASE WHEN COALESCE(last_day,'')<>excluded.last_day THEN 1 ELSE 0 END), last_day=excluded.last_day, first_day=COALESCE(first_day,excluded.first_day),
        platform=excluded.platform, lang=excluded.lang, version=excluded.version, last_seen=excluded.last_seen`, args: [digest, day, day, platform, lang, version, now] },
      { sql: 'INSERT OR IGNORE INTO device_days(day,digest,at) VALUES (?,?,?)', args: [day, digest, now] },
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
  /**
   * Today until now against the same weekday last week until the same time: devices that came in and new devices.
   * Last week is null while its rows predate the time column (the board then compares with the whole day).
   */
  private async sameHour(today: string) {
    const now = this.now(), weekAgo = daysBack(today, 8)[0]
    const count = async (day: string, until: number) => {
      const [row] = await this.store.query(`SELECT COUNT(*) AS active, SUM(CASE WHEN x.at IS NULL THEN 1 ELSE 0 END) AS untimed,
        SUM(CASE WHEN d.first_day=x.day THEN 1 ELSE 0 END) AS fresh FROM device_days x LEFT JOIN devices d ON d.digest=x.digest
        WHERE x.day=? AND (x.at IS NULL OR x.at<=?)`, [day, until])
      return { active: Number(row?.active ?? 0) - Number(row?.untimed ?? 0), fresh: Number(row?.fresh ?? 0), untimed: Number(row?.untimed ?? 0) }
    }
    const [now0, last] = await Promise.all([count(today, now), count(weekAgo, now - 7 * 86_400_000)])
    return { until: now, today: { active: now0.active + now0.untimed, fresh: now0.fresh }, lastWeek: last.untimed ? null : { active: last.active, fresh: last.fresh } }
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
    const value = { days: days.map(day => ({ day, ...daily[day] })), sameHour: await this.sameHour(today) }
    this.cache = { at: this.now(), value }
    return { online: this.online(), ...value }
  }
}
