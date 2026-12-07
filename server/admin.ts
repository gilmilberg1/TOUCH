import { createHash, timingSafeEqual } from 'node:crypto'
import type { Durable } from './durable'
import type { ScheduledEvents } from './events'
import { RoomError, type Rooms } from './rooms'
import type { Settings } from './settings'
import type { Telemetry } from './telemetry'
import type { Tournaments } from './tournaments'

/** One line of the owner's activity feed. */
export type Activity = { at: number; kind: string; by: 'owner' | 'server'; detail: Record<string, unknown> }
type Deps = { events: ScheduledEvents; settings: Settings; telemetry?: Telemetry; rooms: Rooms; tournaments: Tournaments; durable?: Durable; version: string; started: number }
type Body = () => Promise<Record<string, unknown>>

const FEED = 300
const ATTEMPTS = 5

/**
 * The owner's API (/api/admin/...). Every request carries the key set on the server as TOUCH_ADMIN_KEY; wrong
 * keys are limited per address. Every change the owner makes, and the events' milestones, go to a feed.
 */
export class Admin {
  private feed: Activity[] = []
  private misses = new Map<string, { minute: number; count: number }>()
  constructor(private deps: Deps, private key = process.env.TOUCH_ADMIN_KEY, private now = Date.now) {
    deps.events.onActivity = (kind, detail) => this.log(kind, detail, 'server')
  }
  async restore() {
    const saved = (await this.deps.durable?.all<Activity[]>('feed'))?.find(r => r.id === 'recent')?.value
    if (saved) this.feed = saved.slice(0, FEED)
  }
  log(kind: string, detail: Record<string, unknown>, by: Activity['by'] = 'owner') {
    this.feed.unshift({ at: this.now(), kind, by, detail })
    this.feed.length = Math.min(this.feed.length, FEED)
    this.deps.durable?.put('feed', 'recent', this.feed)
  }
  /** Only the owner: the right key, and at most a few wrong tries a minute from one address. */
  private admit(given: string, address: string) {
    if (!this.key) throw new RoomError(503, 'Events are not configured')
    const minute = Math.floor(this.now() / 60_000)
    const miss = this.misses.get(address)
    if (miss && miss.minute === minute && miss.count >= ATTEMPTS) throw new RoomError(429, 'Too many tries. Wait a minute.')
    const a = createHash('sha256').update(given).digest(), b = createHash('sha256').update(this.key).digest()
    if (!given || !timingSafeEqual(a, b)) {
      this.misses.set(address, { minute, count: miss?.minute === minute ? miss.count + 1 : 1 })
      if (this.misses.size > 5000) this.misses.clear()
      throw new RoomError(403, 'Wrong admin key')
    }
  }
  /** Handles /api/admin/...; returns the reply, or throws a RoomError. */
  async handle(method: string, path: string, key: string, address: string, body: Body): Promise<unknown> {
    this.admit(key, address)
    const { events, settings, rooms, tournaments, telemetry } = this.deps
    const parts = path.replace(/^\/api\/admin\/?/, '').split('/').filter(Boolean)
    const [area, id, op] = parts
    const get = method === 'GET', post = method === 'POST'
    const eventId = (value?: string) => { if (!value || !/^[a-f0-9]{24}$/.test(value)) throw new RoomError(400, 'Invalid event request'); return value }
    if (area === 'session' && get) return { ok: true, version: this.deps.version }
    if (area === 'overview' && get) {
      const next = events.next('').event
      return { server: { version: this.deps.version, started: this.deps.started, now: this.now(), store: this.deps.durable?.kind ?? 'local', storeFailing: !!this.deps.durable?.failing },
        rooms: rooms.counts(), next, settings: settings.get(), feed: this.feed.slice(0, 12),
        usage: telemetry ? await telemetry.overview().catch(() => null) : null }
    }
    if (area === 'feed' && get) return { feed: this.feed }
    if (area === 'settings') {
      if (get) return settings.get()
      if (post) {
        const result = settings.update(await body())
        if (result.changed.length) this.log('settings', { changed: result.changed })
        return result.settings
      }
    }
    if (area === 'events') {
      if (!id) {
        if (get) return events.list()
        if (post) {
          const created = events.schedule(await body())
          this.log('scheduled', { event: created.id, theme: created.theme, size: created.size, starts: created.starts, title: created.title })
          return created
        }
      } else if (!op && get) return events.detail(eventId(id))
      else if (post) {
        const target = eventId(id)
        const input = await body()
        const result = op === 'update' ? events.update(target, input)
          : op === 'cancel' ? events.cancel(target)
          : op === 'start' ? events.startNow(target)
          : op === 'extend' ? events.extend(target, Number(input.minutes ?? 10))
          : op === 'remove' ? events.removeRegistrant(target, Number(input.index))
          : undefined
        if (result === undefined) throw new RoomError(404, 'Unknown request')
        this.log(op === 'update' ? 'edited' : op === 'cancel' ? 'cancelled' : op === 'start' ? 'started-early' : op === 'extend' ? 'extended' : 'removed-player',
          { event: target, ...(op === 'extend' ? { minutes: Number(input.minutes ?? 10) } : {}), ...(op === 'remove' ? { name: (result as { removed: { name: string } }).removed.name } : {}) })
        return result
      }
    }
    if (area === 'series') {
      if (!id && get) return events.listSeries()
      if (!id && post) {
        const created = events.createSeries(await body())
        this.log('series', { series: created.id, theme: created.theme, weekday: created.weekday, minute: created.minute })
        return created
      }
      if (id && post && (op === 'pause' || op === 'resume' || op === 'delete')) {
        if (!/^[a-f0-9]{24}$/.test(id)) throw new RoomError(400, 'Invalid series')
        const result = events.setSeries(id, op)
        this.log('series-' + op, { series: id })
        return result
      }
    }
    if (area === 'live') {
      if (!id && get) return { events: events.running(), tables: rooms.counts() }
      if (id && post) {
        const target = eventId(id), cup = events.tournamentOf(target), input = await body()
        if (op === 'decide') {
          const match = String(input.match ?? ''), seat = input.seat === 0 || input.seat === 1 ? input.seat : input.seat === 'draw' ? 'draw' : undefined
          if (seat === undefined) throw new RoomError(400, 'Choose the result')
          const { room } = tournaments.decide(cup, match, seat)
          if (room) rooms.decide(room, seat)
          this.log('decided', { event: target, match, seat })
          return { ok: true }
        }
        if (op === 'replace') {
          const entrant = Number(input.entrant)
          const { from, to, rooms: open } = tournaments.substitute(cup, entrant)
          for (const room of open) rooms.substitute(room, from, to)
          this.log('replaced', { event: target, entrant })
          return { ok: true }
        }
        if (op === 'end') {
          const open = tournaments.openRooms(cup)
          const champion = tournaments.endNow(cup)
          for (const room of open) try { rooms.decide(room, 'draw') } catch { /* already over */ }
          events.finish(target)
          this.log('ended', { event: target, champion })
          return { ok: true, champion }
        }
      }
    }
    throw new RoomError(404, 'Unknown request')
  }
}
