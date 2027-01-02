import { createHash, randomBytes } from 'node:crypto'
import type { DatabaseSync } from 'node:sqlite'
import type { AiDifficulty } from '../src/ai'
import { nextWeekly } from './clock'
import type { Durable } from './durable'
import { DELETED, MatchError, readProfile, type Profile } from './matchmaking'
import { RoomError } from './rooms'
import { BOT, isBot, type State, type Tournaments, type TournamentView } from './tournaments'

/** The events the owner can schedule; each has its own look and prize deck in the client. */
export const EVENT_THEMES = ['midnight', 'sapphire', 'ivory'] as const
export type EventTheme = (typeof EVENT_THEMES)[number]
export type EventStatus = 'scheduled' | 'running' | 'done' | 'cancelled'
type Registrant = { digest: string; profile: Profile }
/** How the owner set up an event. */
export type EventOptions = {
  /** A name of the owner's own instead of the theme's. */
  title?: string
  /** Players see which seats are bots. */
  botLabel: boolean
  /** How well the filling bots play. */
  level: Extract<AiDifficulty, 'normal' | 'hard' | 'expert'>
  /** Seconds per turn at the event's tables. */
  turn: 30 | 60 | 90
  /** Fewer real players than this at the start cancels the event. */
  minHumans: number
  /** When the lobby starts showing the event (default: as soon as it is scheduled). */
  visibleFrom?: number
  /** When the event ended (set by the server), so its result is shown only for a short while. */
  ended?: number
  /** The weekly series that created it. */
  series?: string
  /** Why the event was cancelled, for its page. */
  cancelled?: 'owner' | 'empty' | 'few'
}
type Row = { id: string; theme: EventTheme; size: 8 | 16; starts: number; status: EventStatus; registrants: string; tournament: string | null; options: string | null }
type SeriesRow = { id: string; theme: EventTheme; size: 8 | 16; weekday: number; minute: number; options: string; paused: number }
/** A weekly event: every `weekday` (0 = Sunday) at `minute` minutes past midnight, Israel time. */
export type Series = { id: string; theme: EventTheme; size: 8 | 16; weekday: number; minute: number; options: EventOptions; paused: boolean; next?: number }
/** What a player sees of an event. Before the start nobody sees the groups: they are drawn when registration closes. */
export type EventView = {
  id: string; theme: EventTheme; size: 8 | 16; starts: number; now: number; status: EventStatus
  registered: number; joined: boolean; tournament?: TournamentView; title?: string; cancelled?: EventOptions['cancelled']
}
/** What the owner sees: the player view plus the settings, the registrants and the bots. */
export type AdminEventView = EventView & { options: EventOptions; registrants: (Profile & { rating?: number })[] }

/** How long a finished event's result stays in the Club. */
export const RESULT_SHOWN_MS = 30 * 60_000
/** The rating of a player with none yet, and of the Hard bots that fill an event. */
export const NEW_RATING = 1200
export const BOT_RATING = 1300
const GROUP = 4
/** Bot strength by level, for the group draw and the bot-against-bot results. */
const BOT_RATINGS: Record<EventOptions['level'], number> = { normal: 1150, hard: 1300, expert: 1450 }
export const DEFAULT_OPTIONS: EventOptions = { botLabel: true, level: 'hard', turn: 60, minHumans: 1 }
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

/** Reads and checks the owner's event settings; anything missing keeps its current (or default) value. */
export function readOptions(body: Record<string, unknown>, base: EventOptions = DEFAULT_OPTIONS): EventOptions {
  const options: EventOptions = { ...base }
  if (typeof body.title === 'string') {
    const title = body.title.trim().replace(/\s+/g, ' ')
    if (title.length > 40) throw new RoomError(400, 'The name is too long')
    if (title) options.title = title; else delete options.title
  }
  if (typeof body.botLabel === 'boolean') options.botLabel = body.botLabel
  if (body.level !== undefined) {
    if (body.level !== 'normal' && body.level !== 'hard' && body.level !== 'expert') throw new RoomError(400, 'Invalid bot level')
    options.level = body.level
  }
  if (body.turn !== undefined) {
    if (body.turn !== 30 && body.turn !== 60 && body.turn !== 90) throw new RoomError(400, 'Invalid turn time')
    options.turn = body.turn
  }
  if (body.minHumans !== undefined) {
    const n = Number(body.minHumans)
    if (!Number.isInteger(n) || n < 1 || n > 16) throw new RoomError(400, 'Invalid minimum')
    options.minHumans = n
  }
  if (body.visibleFrom !== undefined) {
    if (body.visibleFrom === null) delete options.visibleFrom
    else if (!Number.isSafeInteger(body.visibleFrom)) throw new RoomError(400, 'Invalid time')
    else options.visibleFrom = body.visibleFrom as number
  }
  return options
}
const readSize = (value: unknown) => value === 16 ? 16 : value === 8 ? 8 : undefined
const readTheme = (value: unknown) => EVENT_THEMES.find(t => t === value)

/**
 * Public events the owner schedules from the admin screen. Players register until the start; then the server
 * draws balanced groups, fills the empty seats with bots and runs the event as a groups tournament.
 * The local database is the working copy; `durable` mirrors events, series and running tournaments to Turso.
 */
export class ScheduledEvents {
  private drawing = new Set<string>()
  /** Something happened worth the owner's activity feed. */
  onActivity?: (kind: string, detail: Record<string, unknown>) => void
  constructor(private db: DatabaseSync, private tournaments: Tournaments, private rating: (digest: string) => Promise<number | undefined>,
    private durable?: Durable, private now = Date.now) {
    db.exec('CREATE TABLE IF NOT EXISTS scheduled_events (id TEXT PRIMARY KEY, theme TEXT, size INTEGER, starts INTEGER, status TEXT, registrants TEXT, tournament TEXT)')
    const columns = (db.prepare('PRAGMA table_info(scheduled_events)').all() as { name: string }[]).map(c => c.name)
    if (!columns.includes('options')) db.exec('ALTER TABLE scheduled_events ADD COLUMN options TEXT')
    db.exec('CREATE TABLE IF NOT EXISTS event_series (id TEXT PRIMARY KEY, theme TEXT, size INTEGER, weekday INTEGER, minute INTEGER, options TEXT, paused INTEGER)')
    tournaments.onSave = state => { this.durable?.put('cup', state.id, state) }
  }
  /** After a restart: brings back events, series and running tournaments the local disk lost. */
  async restore() {
    if (!this.durable) return { events: 0, cups: 0 }
    const [events, series, cups] = await Promise.all([this.durable.all<Row>('event'), this.durable.all<SeriesRow>('series'), this.durable.all<State>('cup')])
    let restored = 0, revived = 0
    for (const { value: row } of events) {
      const done = this.db.prepare('INSERT OR IGNORE INTO scheduled_events(id,theme,size,starts,status,registrants,tournament,options) VALUES (?,?,?,?,?,?,?,?)')
        .run(row.id, row.theme, row.size, row.starts, row.status, row.registrants, row.tournament, row.options)
      restored += Number(done.changes)
    }
    for (const { value: row } of series) this.db.prepare('INSERT OR IGNORE INTO event_series(id,theme,size,weekday,minute,options,paused) VALUES (?,?,?,?,?,?,?)')
      .run(row.id, row.theme, row.size, row.weekday, row.minute, row.options, row.paused)
    for (const { value: state } of cups) {
      const row = state.event ? this.db.prepare('SELECT status FROM scheduled_events WHERE id=?').get(state.event) as { status: string } | undefined : undefined
      if (row?.status === 'running') { if (this.tournaments.restore(state)) revived++ }
      else this.durable.remove('cup', state.id)
    }
    return { events: restored, cups: revived }
  }

  private load(id: string) {
    if (!/^[a-f0-9]{24}$/.test(id)) throw new RoomError(400, 'Invalid event request')
    const row = this.db.prepare('SELECT * FROM scheduled_events WHERE id=?').get(id) as Row | undefined
    if (!row) throw new RoomError(404, 'Unknown event')
    return row
  }
  private optionsOf(row: Row): EventOptions { return { ...DEFAULT_OPTIONS, ...(row.options ? JSON.parse(row.options) as Partial<EventOptions> : {}) } }
  private write(row: Row) {
    this.db.prepare('INSERT INTO scheduled_events(id,theme,size,starts,status,registrants,tournament,options) VALUES (?,?,?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET theme=excluded.theme, size=excluded.size, starts=excluded.starts, status=excluded.status, registrants=excluded.registrants, tournament=excluded.tournament, options=excluded.options')
      .run(row.id, row.theme, row.size, row.starts, row.status, row.registrants, row.tournament, row.options)
    this.durable?.put('event', row.id, row)
  }
  private view(row: Row, digest?: string): EventView {
    const registrants = JSON.parse(row.registrants) as Registrant[]
    const options = this.optionsOf(row)
    let tournament: TournamentView | undefined
    if (row.tournament) try { tournament = this.tournaments.viewOf(row.tournament, digest) } catch { tournament = undefined }
    // With the label off, players cannot tell which seats are bots.
    if (tournament && !options.botLabel) { const { bots: _hidden, ...rest } = tournament; tournament = rest }
    return { id: row.id, theme: row.theme, size: row.size, starts: row.starts, now: this.now(), status: row.status,
      registered: registrants.length, joined: !!digest && registrants.some(r => r.digest === digest),
      ...(tournament ? { tournament } : {}), ...(options.title ? { title: options.title } : {}), ...(options.cancelled ? { cancelled: options.cancelled } : {}) }
  }

  /** A deleted player: their place in events still open is given up, and their name leaves the ones already drawn. */
  forget(digest: string) {
    const rows = this.db.prepare('SELECT * FROM scheduled_events WHERE registrants LIKE ?').all('%' + digest + '%') as Row[]
    for (const row of rows) {
      const registrants = JSON.parse(row.registrants) as Registrant[]
      const kept = row.status === 'scheduled' ? registrants.filter(r => r.digest !== digest)
        : registrants.map(r => r.digest === digest ? DELETED : r)
      this.write({ ...row, registrants: JSON.stringify(kept) })
    }
  }

  // ——— The owner (the admin router checks the key) ———
  list() {
    const rows = this.db.prepare('SELECT * FROM scheduled_events WHERE starts>? ORDER BY starts DESC LIMIT 200').all(this.now() - 90 * 86_400_000) as Row[]
    return { events: rows.map(row => ({ ...this.adminSummary(row) })) }
  }
  private adminSummary(row: Row) {
    let tournament: TournamentView | undefined
    if (row.tournament) try { tournament = this.tournaments.viewOf(row.tournament) } catch { tournament = undefined }
    const champion = tournament?.champion !== undefined ? { ...tournament.entrants[tournament.champion], bot: !!tournament.bots?.includes(tournament.champion) } : undefined
    return { ...this.view(row), tournament: undefined, options: this.optionsOf(row), ...(champion ? { champion } : {}),
      ...(tournament ? { humans: tournament.entrants.length - (tournament.bots?.length ?? 0) } : {}) }
  }
  /** For the owner's player card: the events a device registered for (the last 90 days), and the ones it won. */
  historyOf(digest: string) {
    const rows = this.db.prepare('SELECT * FROM scheduled_events WHERE starts>? AND registrants LIKE ? ORDER BY starts DESC LIMIT 50')
      .all(this.now() - 90 * 86_400_000, '%' + digest + '%') as Row[]
    return rows.filter(row => (JSON.parse(row.registrants) as Registrant[]).some(r => r.digest === digest)).map(row => ({
      id: row.id, theme: row.theme, title: this.optionsOf(row).title, starts: row.starts, status: row.status,
      champion: !!row.tournament && this.tournaments.championOf(row.tournament) === digest }))
  }
  async detail(id: string): Promise<AdminEventView> {
    const row = this.load(id)
    const registrants = JSON.parse(row.registrants) as Registrant[]
    const ratings = await Promise.all(registrants.map(r => this.rating(r.digest).catch(() => undefined)))
    let tournament: TournamentView | undefined
    if (row.tournament) try { tournament = this.tournaments.viewOf(row.tournament) } catch { tournament = undefined }
    return { ...this.view(row), ...(tournament ? { tournament } : {}), options: this.optionsOf(row),
      registrants: registrants.map((r, i) => ({ ...r.profile, ...(ratings[i] !== undefined ? { rating: ratings[i] } : {}) })) }
  }
  schedule(body: Record<string, unknown>, series?: string) {
    const theme = readTheme(body.theme), size = readSize(body.size), starts = Number(body.starts)
    if (!theme || !size || !Number.isSafeInteger(starts)) throw new RoomError(400, 'Invalid event')
    if (starts < this.now() + 5_000 || starts > this.now() + 60 * 86_400_000) throw new RoomError(400, 'Choose a start time in the next 60 days')
    if (Number(this.db.prepare("SELECT COUNT(*) AS n FROM scheduled_events WHERE status='scheduled'").get()?.n) >= 30) throw new RoomError(409, 'Too many scheduled events')
    const options = readOptions(body)
    if (series) options.series = series
    const row: Row = { id: randomBytes(12).toString('hex'), theme, size, starts, status: 'scheduled', registrants: '[]', tournament: null, options: JSON.stringify(options) }
    this.write(row)
    return this.view(row)
  }
  /** Changes a scheduled event; the size cannot drop below the players already registered. */
  update(id: string, body: Record<string, unknown>) {
    const row = this.load(id)
    if (row.status !== 'scheduled') throw new RoomError(409, 'Only a scheduled event can be changed')
    const registered = (JSON.parse(row.registrants) as Registrant[]).length
    if (body.theme !== undefined) {
      const theme = readTheme(body.theme)
      if (!theme) throw new RoomError(400, 'Invalid event')
      row.theme = theme
    }
    if (body.size !== undefined) {
      const size = readSize(body.size)
      if (!size || size < registered) throw new RoomError(400, 'Invalid size')
      row.size = size
    }
    if (body.starts !== undefined) {
      const starts = Number(body.starts)
      if (!Number.isSafeInteger(starts) || starts < this.now() + 5_000 || starts > this.now() + 60 * 86_400_000) throw new RoomError(400, 'Choose a start time in the next 60 days')
      row.starts = starts
    }
    row.options = JSON.stringify(readOptions(body, this.optionsOf(row)))
    this.write(row)
    return this.view(row)
  }
  /** Closes registration now: the next sweep draws the groups. */
  startNow(id: string) {
    const row = this.load(id)
    if (row.status !== 'scheduled') throw new RoomError(409, 'Only a scheduled event can start')
    row.starts = this.now()
    this.write(row)
    return this.view(row)
  }
  /** More time to register. */
  extend(id: string, minutes: number) {
    const row = this.load(id)
    if (row.status !== 'scheduled') throw new RoomError(409, 'Only a scheduled event can be extended')
    if (!Number.isInteger(minutes) || minutes < 1 || minutes > 24 * 60) throw new RoomError(400, 'Invalid extension')
    row.starts = Math.max(row.starts, this.now()) + minutes * 60_000
    this.write(row)
    return this.view(row)
  }
  cancel(id: string) {
    const row = this.load(id)
    if (row.status !== 'scheduled') throw new RoomError(409, 'Only a scheduled event can be cancelled')
    row.status = 'cancelled'
    row.options = JSON.stringify({ ...this.optionsOf(row), cancelled: 'owner' })
    this.write(row)
    return this.view(row)
  }
  /** Takes a registered player off a scheduled event (by their place in the registration list). */
  removeRegistrant(id: string, index: number) {
    const row = this.load(id)
    if (row.status !== 'scheduled') throw new RoomError(409, 'Registration has closed')
    const registrants = JSON.parse(row.registrants) as Registrant[]
    if (!Number.isInteger(index) || !registrants[index]) throw new RoomError(400, 'Unknown player')
    const [gone] = registrants.splice(index, 1)
    row.registrants = JSON.stringify(registrants)
    this.write(row)
    return { removed: gone.profile }
  }
  /** The running event's tournament, for live controls. */
  tournamentOf(id: string) {
    const row = this.load(id)
    if (row.status !== 'running' || !row.tournament) throw new RoomError(409, 'The event is not in play')
    return row.tournament
  }
  /** Running events with their tournaments, for the live screen. */
  running() {
    return (this.db.prepare("SELECT * FROM scheduled_events WHERE status='running' ORDER BY starts").all() as Row[]).flatMap(row => {
      try { return [{ ...this.view(row), options: this.optionsOf(row), tournament: this.tournaments.viewOf(row.tournament!) }] } catch { return [] }
    })
  }
  /** The event ended (or was ended early): done. */
  finish(id: string) {
    const row = this.load(id)
    row.status = 'done'
    row.options = JSON.stringify({ ...(row.options ? JSON.parse(row.options) as Partial<EventOptions> : {}), ended: this.now() })
    this.write(row)
    if (row.tournament) this.durable?.remove('cup', row.tournament)
  }

  // ——— Weekly series ———
  private seriesOf(row: SeriesRow): Series {
    const series: Series = { id: row.id, theme: row.theme, size: row.size, weekday: row.weekday, minute: row.minute,
      options: { ...DEFAULT_OPTIONS, ...JSON.parse(row.options) as Partial<EventOptions> }, paused: !!row.paused }
    const next = this.db.prepare("SELECT starts FROM scheduled_events WHERE status='scheduled' AND options LIKE ? ORDER BY starts LIMIT 1").get(`%"series":"${row.id}"%`) as { starts: number } | undefined
    return next ? { ...series, next: next.starts } : series
  }
  private writeSeries(row: SeriesRow) {
    this.db.prepare('INSERT INTO event_series(id,theme,size,weekday,minute,options,paused) VALUES (?,?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET theme=excluded.theme, size=excluded.size, weekday=excluded.weekday, minute=excluded.minute, options=excluded.options, paused=excluded.paused')
      .run(row.id, row.theme, row.size, row.weekday, row.minute, row.options, row.paused)
    this.durable?.put('series', row.id, row)
  }
  listSeries() { return { series: (this.db.prepare('SELECT * FROM event_series ORDER BY weekday, minute').all() as SeriesRow[]).map(row => this.seriesOf(row)) } }
  createSeries(body: Record<string, unknown>) {
    const theme = readTheme(body.theme), size = readSize(body.size), weekday = Number(body.weekday), minute = Number(body.minute)
    if (!theme || !size || !Number.isInteger(weekday) || weekday < 0 || weekday > 6 || !Number.isInteger(minute) || minute < 0 || minute >= 1440) throw new RoomError(400, 'Invalid series')
    if (Number(this.db.prepare('SELECT COUNT(*) AS n FROM event_series').get()?.n) >= 10) throw new RoomError(409, 'Too many series')
    const row: SeriesRow = { id: randomBytes(12).toString('hex'), theme, size, weekday, minute, options: JSON.stringify(readOptions(body)), paused: 0 }
    this.writeSeries(row)
    this.plan()
    return this.seriesOf(row)
  }
  setSeries(id: string, op: 'pause' | 'resume' | 'delete') {
    const row = this.db.prepare('SELECT * FROM event_series WHERE id=?').get(id) as SeriesRow | undefined
    if (!row) throw new RoomError(404, 'Unknown series')
    if (op === 'delete') {
      this.db.prepare('DELETE FROM event_series WHERE id=?').run(id)
      this.durable?.remove('series', id)
      return { deleted: id }
    }
    row.paused = op === 'pause' ? 1 : 0
    this.writeSeries(row)
    if (!row.paused) this.plan()
    return this.seriesOf(row)
  }
  /** Each active series keeps its next event scheduled (up to a week ahead), so players can register early. */
  private plan() {
    const now = this.now()
    for (const row of this.db.prepare('SELECT * FROM event_series WHERE paused=0').all() as SeriesRow[]) {
      const upcoming = this.db.prepare("SELECT 1 AS n FROM scheduled_events WHERE status IN ('scheduled','running') AND options LIKE ?").get(`%"series":"${row.id}"%`)
      if (upcoming) continue
      const starts = nextWeekly(now + 60_000, row.weekday, row.minute)
      try { this.schedule({ ...JSON.parse(row.options) as object, theme: row.theme, size: row.size, starts }, row.id) } catch (error) {
        console.error('Series planning failed:', error instanceof Error ? error.message : error)
      }
    }
  }

  // ——— Players ———
  /**
   * The event the lobby shows: one in play, else the next one scheduled (once visible), else one that ended in the last
   * half hour. With none of them, `after` is the theme of the last event played, so the Club's picture for the next
   * event goes round the themes.
   */
  next(token: string): { event: EventView | null; after?: EventTheme } {
    const digest = /^[a-f0-9]{64}$/.test(token) ? digestOf(token) : undefined
    const now = this.now()
    const scheduled = (this.db.prepare("SELECT * FROM scheduled_events WHERE status='scheduled' ORDER BY starts").all() as Row[])
      .find(row => (this.optionsOf(row).visibleFrom ?? 0) <= now)
    const row = (this.db.prepare("SELECT * FROM scheduled_events WHERE status='running' ORDER BY starts LIMIT 1").get() as Row | undefined)
      ?? scheduled
      ?? (this.db.prepare("SELECT * FROM scheduled_events WHERE status='done' AND starts>? ORDER BY starts DESC LIMIT 5").all(now - 2 * 86_400_000) as Row[])
        .find(done => (this.optionsOf(done).ended ?? 0) > now - RESULT_SHOWN_MS)
    if (row) return { event: this.view(row, digest) }
    const last = this.db.prepare("SELECT theme FROM scheduled_events WHERE status='done' ORDER BY starts DESC LIMIT 1").get() as Pick<Row, 'theme'> | undefined
    return { event: null, ...(last ? { after: last.theme } : {}) }
  }
  get(id: string, token: string) {
    return this.view(this.load(id), /^[a-f0-9]{64}$/.test(token) ? digestOf(token) : undefined)
  }
  /** Registering twice is harmless; registration closes at the start, and a full event takes no one new. */
  join(id: string, token: string, body: Record<string, unknown>, allowed: (digest: string) => void = () => undefined) {
    const digest = digestOf(token), row = this.load(id)
    const registrants = JSON.parse(row.registrants) as Registrant[]
    if (!registrants.some(r => r.digest === digest)) {
      if (row.status !== 'scheduled' || this.now() >= row.starts) throw new RoomError(409, 'Registration closed')
      if (registrants.length >= row.size) throw new RoomError(409, 'The event is full')
      allowed(digest)
      let profile: Profile
      try { profile = readProfile(body.profile, digest)! } catch (error) {
        throw error instanceof MatchError ? new RoomError(error.status, error.message) : error
      }
      registrants.push({ digest, profile })
      row.registrants = JSON.stringify(registrants)
      this.write(row)
      this.onActivity?.('registered', { event: row.id, name: profile.name, tag: profile.tag, registered: registrants.length, size: row.size })
    }
    return this.view(row, digest)
  }

  /** Closes registration on time, draws the groups and keeps running events moving (bot matches, the champion). */
  async sweep() {
    const now = this.now()
    this.plan()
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
      let view: TournamentView | undefined
      try { view = this.tournaments.viewOf(row.tournament) } catch { view = undefined }
      if (!view || view.status === 'done') {
        this.finish(row.id)
        if (view?.champion !== undefined) this.onActivity?.('champion', { event: row.id, name: view.entrants[view.champion].name,
          tag: view.entrants[view.champion].tag, bot: !!view.bots?.includes(view.champion) })
      }
    }
  }
  private async start(row: Row) {
    const options = this.optionsOf(row)
    const registrants = JSON.parse(row.registrants) as Registrant[]
    // Nobody came, or too few to play: there is no event.
    if (registrants.length < Math.max(1, options.minHumans)) {
      const reason = registrants.length ? 'few' : 'empty'
      this.write({ ...row, status: 'cancelled', options: JSON.stringify({ ...options, cancelled: reason }) })
      this.onActivity?.('cancelled', { event: row.id, reason, registered: registrants.length })
      return
    }
    const ratings = await Promise.all(registrants.map(r => this.rating(r.digest).catch(() => undefined)))
    const humans = registrants.map((r, i) => ({ digest: r.digest, profile: r.profile, rating: ratings[i] ?? NEW_RATING }))
    const bots = botProfiles(row.size - humans.length, row.id, humans.map(h => h.profile.name))
      .map((profile, i) => ({ digest: BOT + row.id + ':' + i, profile, rating: BOT_RATINGS[options.level] ?? BOT_RATING }))
    const entrants = [...humans, ...bots]
    const groups = drawGroups(entrants.map(e => ({ rating: e.rating, bot: isBot(e.digest) })), row.size / GROUP)
    // The owner may have cancelled or changed it while the ratings were read.
    const fresh = this.load(row.id)
    if (fresh.status !== 'scheduled') return
    const tournament = this.tournaments.createEvent(row.id, entrants, groups, this.now(), { turnMs: options.turn * 1000, level: options.level })
    this.write({ ...fresh, status: 'running', tournament })
    this.onActivity?.('started', { event: row.id, humans: humans.length, bots: bots.length })
  }
}
