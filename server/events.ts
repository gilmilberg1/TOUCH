import { createHash, randomBytes, timingSafeEqual } from 'node:crypto'
import type { DatabaseSync } from 'node:sqlite'
import { MatchError, readProfile, type Profile } from './matchmaking'
import { RoomError } from './rooms'
import { BOT, type Tournaments, type TournamentView } from './tournaments'

/** The events the owner can schedule; each has its own look and prize deck in the client. */
export const EVENT_THEMES = ['midnight', 'sapphire', 'ivory'] as const
export type EventTheme = (typeof EVENT_THEMES)[number]
export type EventStatus = 'scheduled' | 'running' | 'done' | 'cancelled'
type Registrant = { digest: string; profile: Profile }
type Row = { id: string; theme: EventTheme; size: 8 | 16; starts: number; status: EventStatus; registrants: string; tournament: string | null }
/** What a player sees of an event. Before the start nobody sees the groups: they are drawn when registration closes. */
export type EventView = {
  id: string; theme: EventTheme; size: 8 | 16; starts: number; now: number; status: EventStatus
  registered: number; joined: boolean; tournament?: TournamentView
}

/** The rating of a player with none yet, and of the Hard bots that fill an event. */
export const NEW_RATING = 1200
export const BOT_RATING = 1300
const GROUP = 4
/** Real-looking first names for the bots that fill empty seats. */
const BOT_NAMES = ['Noa', 'Daniel', 'Maya', 'Yonatan', 'Tamar', 'Itai', 'Shira', 'Omer', 'Yael', 'Eitan', 'Michal', 'Ariel',
  'Roni', 'Nadav', 'Lior', 'Adi', 'Amit', 'Gali', 'Ben', 'Hila', 'Tom', 'Dana', 'Uri', 'Neta', 'Alon', 'Keren', 'Ido', 'Liat',
  'Sarah', 'David', 'Emma', 'Lucas', 'Sofia', 'Marco', 'Elena', 'Jonas', 'Clara', 'Leo', 'Nina', 'Oscar']

const digestOf = (token: string) => {
  if (!/^[a-f0-9]{64}$/.test(token)) throw new RoomError(401, 'Invalid event request')
  return createHash('sha256').update(token).digest('hex')
}
function seeded(seed: string) {
  let s = parseInt(createHash('sha256').update(seed).digest('hex').slice(0, 8), 16) || 1
  return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 2 ** 32 }
}

/**
 * The group draw: players by rating, best first, dealt in snake order (A B C D, then D C B A, …) so the groups'
 * strength stays even; real players come before bots, so they are spread over every group before bots fill in.
 * Returns the entrant indexes of each group.
 */
export function drawGroups(players: { rating: number; bot: boolean }[], groups: number): number[][] {
  const order = players.map((p, index) => ({ ...p, index }))
    .sort((a, b) => Number(a.bot) - Number(b.bot) || b.rating - a.rating || a.index - b.index)
  const result: number[][] = Array.from({ length: groups }, () => [])
  order.forEach((p, i) => {
    const lap = Math.floor(i / groups), k = i % groups
    result[lap % 2 ? groups - 1 - k : k].push(p.index)
  })
  return result
}

/** Bots for the seats nobody took, with names unlike the players' and each other's. */
export function botProfiles(count: number, seed: string, taken: string[]): Profile[] {
  const next = seeded(seed)
  const names = BOT_NAMES.filter(name => !taken.includes(name))
  for (let i = names.length - 1; i > 0; i--) { const j = Math.floor(next() * (i + 1)); [names[i], names[j]] = [names[j], names[i]] }
  return Array.from({ length: count }, (_, i) => ({ name: names[i % names.length], tag: String(1000 + Math.floor(next() * 9000)) }))
}

/**
 * Public events the owner schedules from the admin screen. Players register until the start; then the server
 * draws balanced groups, fills the empty seats with Hard bots and runs the event as a groups tournament.
 */
export class ScheduledEvents {
  private drawing = new Set<string>()
  constructor(private db: DatabaseSync, private tournaments: Tournaments, private rating: (digest: string) => Promise<number | undefined>,
    private adminKey = process.env.TOUCH_ADMIN_KEY, private now = Date.now) {
    db.exec('CREATE TABLE IF NOT EXISTS scheduled_events (id TEXT PRIMARY KEY, theme TEXT, size INTEGER, starts INTEGER, status TEXT, registrants TEXT, tournament TEXT)')
  }
  private load(id: string) {
    if (!/^[a-f0-9]{24}$/.test(id)) throw new RoomError(400, 'Invalid event request')
    const row = this.db.prepare('SELECT * FROM scheduled_events WHERE id=?').get(id) as Row | undefined
    if (!row) throw new RoomError(404, 'Unknown event')
    return row
  }
  private view(row: Row, digest?: string): EventView {
    const registrants = JSON.parse(row.registrants) as Registrant[]
    let tournament: TournamentView | undefined
    if (row.tournament) try { tournament = this.tournaments.viewOf(row.tournament, digest) } catch { tournament = undefined }
    return { id: row.id, theme: row.theme, size: row.size, starts: row.starts, now: this.now(), status: row.status,
      registered: registrants.length, joined: !!digest && registrants.some(r => r.digest === digest), ...(tournament ? { tournament } : {}) }
  }

  /** Only the owner, with the key set on the server (TOUCH_ADMIN_KEY). */
  private admit(key: string) {
    if (!this.adminKey) throw new RoomError(503, 'Events are not configured')
    const a = createHash('sha256').update(key).digest(), b = createHash('sha256').update(this.adminKey).digest()
    if (!key || !timingSafeEqual(a, b)) throw new RoomError(403, 'Wrong admin key')
  }
  list(key: string) {
    this.admit(key)
    const rows = this.db.prepare("SELECT * FROM scheduled_events WHERE status!='cancelled' AND starts>? ORDER BY starts").all(this.now() - 2 * 86_400_000) as Row[]
    return { events: rows.map(row => this.view(row)) }
  }
  schedule(key: string, body: Record<string, unknown>) {
    this.admit(key)
    const theme = EVENT_THEMES.find(t => t === body.theme)
    const size = body.size === 16 ? 16 : body.size === 8 ? 8 : undefined
    const starts = Number(body.starts)
    if (!theme || !size || !Number.isSafeInteger(starts)) throw new RoomError(400, 'Invalid event')
    if (starts < this.now() + 5_000 || starts > this.now() + 60 * 86_400_000) throw new RoomError(400, 'Choose a start time in the next 60 days')
    if (Number(this.db.prepare("SELECT COUNT(*) AS n FROM scheduled_events WHERE status='scheduled'").get()?.n) >= 20) throw new RoomError(409, 'Too many scheduled events')
    const id = randomBytes(12).toString('hex')
    this.db.prepare("INSERT INTO scheduled_events(id,theme,size,starts,status,registrants) VALUES (?,?,?,?,'scheduled','[]')").run(id, theme, size, starts)
    return this.view(this.load(id))
  }
  cancel(key: string, id: string) {
    this.admit(key)
    const row = this.load(id)
    if (row.status !== 'scheduled') throw new RoomError(409, 'Only a scheduled event can be cancelled')
    this.db.prepare("UPDATE scheduled_events SET status='cancelled' WHERE id=?").run(id)
    return this.view({ ...row, status: 'cancelled' })
  }

  /** The event the lobby shows: one in play, else the next one scheduled, else one that ended within the hour. */
  next(token: string) {
    const digest = /^[a-f0-9]{64}$/.test(token) ? digestOf(token) : undefined
    const now = this.now()
    const row = (this.db.prepare("SELECT * FROM scheduled_events WHERE status='running' ORDER BY starts LIMIT 1").get()
      ?? this.db.prepare("SELECT * FROM scheduled_events WHERE status='scheduled' ORDER BY starts LIMIT 1").get()
      ?? this.db.prepare("SELECT * FROM scheduled_events WHERE status='done' AND starts>? ORDER BY starts DESC LIMIT 1").get(now - 6 * 3_600_000)) as Row | undefined
    return { event: row ? this.view(row, digest) : null }
  }
  get(id: string, token: string) {
    return this.view(this.load(id), /^[a-f0-9]{64}$/.test(token) ? digestOf(token) : undefined)
  }
  /** Registering twice is harmless; registration closes at the start, and a full event takes no one new. */
  join(id: string, token: string, body: Record<string, unknown>) {
    const digest = digestOf(token), row = this.load(id)
    const registrants = JSON.parse(row.registrants) as Registrant[]
    if (!registrants.some(r => r.digest === digest)) {
      if (row.status !== 'scheduled' || this.now() >= row.starts) throw new RoomError(409, 'Registration closed')
      if (registrants.length >= row.size) throw new RoomError(409, 'The event is full')
      let profile: Profile
      try { profile = readProfile(body.profile, digest)! } catch (error) {
        throw error instanceof MatchError ? new RoomError(error.status, error.message) : error
      }
      registrants.push({ digest, profile })
      row.registrants = JSON.stringify(registrants)
      this.db.prepare('UPDATE scheduled_events SET registrants=? WHERE id=?').run(row.registrants, id)
    }
    return this.view(row, digest)
  }

  /** Closes registration on time, draws the groups and keeps running events moving (bot matches, the champion). */
  async sweep() {
    const now = this.now()
    const due = this.db.prepare("SELECT * FROM scheduled_events WHERE status='scheduled' AND starts<=?").all(now) as Row[]
    for (const row of due) if (!this.drawing.has(row.id)) {
      this.drawing.add(row.id)
      try { await this.start(row) } catch (error) { console.error('Event draw failed:', error instanceof Error ? error.message : error) }
      finally { this.drawing.delete(row.id) }
    }
    const running = this.db.prepare("SELECT * FROM scheduled_events WHERE status='running'").all() as Row[]
    for (const row of running) {
      if (!row.tournament) continue
      this.tournaments.tick(row.tournament, now)
      let status: string | undefined
      try { status = this.tournaments.viewOf(row.tournament).status } catch { status = 'done' }
      if (status === 'done') this.db.prepare("UPDATE scheduled_events SET status='done' WHERE id=?").run(row.id)
    }
  }
  private async start(row: Row) {
    const registrants = JSON.parse(row.registrants) as Registrant[]
    // Nobody came: there is no event to play.
    if (!registrants.length) { this.db.prepare("UPDATE scheduled_events SET status='cancelled' WHERE id=?").run(row.id); return }
    const ratings = await Promise.all(registrants.map(r => this.rating(r.digest).catch(() => undefined)))
    const humans = registrants.map((r, i) => ({ digest: r.digest, profile: r.profile, rating: ratings[i] ?? NEW_RATING }))
    const bots = botProfiles(row.size - humans.length, row.id, humans.map(h => h.profile.name))
      .map((profile, i) => ({ digest: BOT + row.id + ':' + i, profile, rating: BOT_RATING }))
    const entrants = [...humans, ...bots]
    const groups = drawGroups(entrants.map(e => ({ rating: e.rating, bot: e.digest.startsWith(BOT) })), row.size / GROUP)
    const tournament = this.tournaments.createEvent(row.id, entrants, groups, this.now())
    this.db.prepare("UPDATE scheduled_events SET status='running', tournament=? WHERE id=? AND status='scheduled'").run(tournament, row.id)
  }
}
