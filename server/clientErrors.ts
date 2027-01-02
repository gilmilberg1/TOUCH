import { createHash } from 'node:crypto'
import { daysBack, zoneDay } from './clock'
import type { Store } from './store'

/** What the owner sees of one error on one day. No player name, token or address is kept. */
export type ErrorReport = {
  key: string; day: string; message: string; at: string; version: string; platform: string
  times: number; devices: number; first: number; last: number; handled: number | null
}

/**
 * Error reports from players' devices: a short message and where it happened. Each is written to the server log
 * (once per window) and counted per day in the store: how many times, on how many devices (a one-way hash of the
 * device's key with the error and the day, so it cannot be matched to a player), the first and last time. Addresses
 * lose their query and fragment (which can hold room keys), text is cut short, and a global cap stops floods.
 * Reports older than 30 days are removed.
 */
export class ClientErrors {
  private seen = new Map<string, number>()
  private window: number[] = []
  private ready: Promise<void>

  constructor(private log: (line: string) => void = line => console.log(line), private now = () => Date.now(),
    private repeatMs = 10 * 60_000, private perMinute = 30, private store?: Store) {
    this.ready = store ? store.transaction([
      { sql: 'CREATE TABLE IF NOT EXISTS client_errors (key TEXT, day TEXT, message TEXT, at TEXT, version TEXT, platform TEXT, times INTEGER, devices INTEGER, first INTEGER, last INTEGER, PRIMARY KEY(key, day))' },
      { sql: 'CREATE TABLE IF NOT EXISTS client_error_devices (key TEXT, day TEXT, device TEXT, PRIMARY KEY(key, day, device))' },
      { sql: 'CREATE TABLE IF NOT EXISTS client_error_marks (key TEXT PRIMARY KEY, handled INTEGER)' },
    ]).catch(error => { console.error('Error reports unavailable:', error instanceof Error ? error.message : error) }) : Promise.resolve()
  }

  /** One report; `token` is the device's game key when it sent one (only its hash is used). */
  report(body: unknown, token = ''): { ok: true } {
    const input = typeof body === 'object' && body ? body as Record<string, unknown> : {}
    const text = (value: unknown, max: number) => typeof value === 'string'
      ? value.replace(/https?:\/\/[^\s)]+/g, url => url.replace(/[?#].*$/, '')).replace(/[\r\n\t]+/g, ' ').replace(/[^\x20-\x7e֐-׿]/g, '').slice(0, max) : ''
    const message = text(input.message, 240)
    if (!message) return { ok: true }
    const at = text(input.at, 160), version = text(input.version, 20), platform = input.platform === 'android' ? 'android' : 'web'
    const now = this.now()
    this.window = this.window.filter(t => t > now - 60_000)
    if (this.window.length >= this.perMinute) return { ok: true }
    this.window.push(now)
    const key = message + '|' + at
    if ((this.seen.get(key) ?? -Infinity) <= now - this.repeatMs) {
      this.seen.set(key, now)
      if (this.seen.size > 500) for (const [k, t] of this.seen) if (t <= now - this.repeatMs) this.seen.delete(k)
      this.log(`Client error [${platform} ${version}]: ${message}${at ? ' @ ' + at : ''}`)
    }
    if (this.store) void this.record(message, at, version, platform, token, now)
    return { ok: true }
  }

  private async record(message: string, at: string, version: string, platform: string, token: string, now: number) {
    const store = this.store!
    const day = zoneDay(now), key = createHash('sha256').update(message + '|' + at).digest('hex').slice(0, 16)
    const device = createHash('sha256').update((/^[a-f0-9]{64}$/.test(token) ? token : 'anonymous:' + now) + '|' + key + '|' + day).digest('hex').slice(0, 20)
    await this.ready
    await store.transaction([
      { sql: 'INSERT OR IGNORE INTO client_error_devices(key,day,device) VALUES (?,?,?)', args: [key, day, device] },
      { sql: `INSERT INTO client_errors(key,day,message,at,version,platform,times,devices,first,last) VALUES (?,?,?,?,?,?,1,1,?,?)
        ON CONFLICT(key,day) DO UPDATE SET times=times+1, last=excluded.last, version=excluded.version,
        platform=CASE WHEN client_errors.platform=excluded.platform THEN client_errors.platform ELSE 'web, android' END,
        devices=(SELECT COUNT(*) FROM client_error_devices WHERE key=excluded.key AND day=excluded.day)`, args: [key, day, message, at, version, platform, now, now] },
      { sql: 'DELETE FROM client_errors WHERE day<?', args: [daysBack(day, 30)[0]] },
      { sql: 'DELETE FROM client_error_devices WHERE day<?', args: [daysBack(day, 2)[0]] },
    ]).catch(error => console.error('Error report write failed:', error instanceof Error ? error.message : error))
  }

  /** The errors of the last `days` days (today first), each with the owner's "handled" mark. */
  async list(days = 1): Promise<ErrorReport[]> {
    if (!this.store) return []
    await this.ready
    const from = daysBack(zoneDay(this.now()), days)[0]
    const rows = await this.store.query(`SELECT e.*, m.handled FROM client_errors e LEFT JOIN client_error_marks m ON m.key=e.key
      WHERE e.day>=? ORDER BY e.day DESC, e.devices DESC, e.last DESC LIMIT 50`, [from])
    return rows.map(r => ({ key: String(r.key), day: String(r.day), message: String(r.message), at: String(r.at ?? ''), version: String(r.version ?? ''), platform: String(r.platform ?? ''),
      times: Number(r.times), devices: Number(r.devices), first: Number(r.first), last: Number(r.last), handled: r.handled === null || r.handled === undefined ? null : Number(r.handled) }))
  }
  /** The owner's "handled": the error leaves the board until it happens again. */
  async handle(key: string) {
    if (!this.store || !/^[a-f0-9]{16}$/.test(key)) return { ok: false }
    await this.ready
    await this.store.query('INSERT INTO client_error_marks(key,handled) VALUES (?,?) ON CONFLICT(key) DO UPDATE SET handled=excluded.handled', [key, this.now()])
    return { ok: true }
  }
}

/** The board's rule: the same error on 3 or more devices in a day, not handled since it last happened. */
export const urgentErrors = (list: ErrorReport[], today: string) =>
  list.filter(e => e.day === today && e.devices >= 3 && (e.handled === null || e.handled < e.last))
