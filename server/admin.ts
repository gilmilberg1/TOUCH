import { createHash, timingSafeEqual } from 'node:crypto'
import type { Durable } from './durable'
import type { Moderation } from './moderation'
import type { Ratings } from './ratings'
import type { ScheduledEvents } from './events'
import type { MonthlyCups } from './monthly'
import { RoomError, type Rooms } from './rooms'
import type { Settings } from './settings'
import type { Telemetry } from './telemetry'
import type { Tournaments } from './tournaments'
import type { Accounts } from './accounts'
import type { Wallet } from './wallet'
import { urgentErrors, type ClientErrors } from './clientErrors'
import { isCurrency } from '../src/ui/shopItems'
import { zoneDay } from './clock'

/** One line of the owner's activity feed. */
export type Activity = { at: number; kind: string; by: 'owner' | 'server'; detail: Record<string, unknown> }
type Deps = { events: ScheduledEvents; monthly?: MonthlyCups; settings: Settings; telemetry?: Telemetry; clientErrors?: ClientErrors; rooms: Rooms; tournaments: Tournaments; durable?: Durable; version: string; started: number
  moderation?: Moderation; ratings?: Ratings; wallet?: Wallet; accounts?: Accounts | null
  /** The owner's pre-launch reset of every player (see eraseAllPlayers), with the daily results. */
  resetPlayers?: () => Promise<void> }
const RANGES = [7, 30, 90]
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
    if (area === 'overview' && get) return this.overview()
    if (area === 'board' && get) {
      // Everything the board page shows, in one reply.
      const errors = await this.deps.clientErrors?.list(1).catch(() => []) ?? []
      const [overview, stats] = await Promise.all([this.overview(), this.stats(7).catch(() => null)])
      return { ...overview, stats, monthly: this.deps.monthly?.summary() ?? null, series: events.listSeries().series, events: events.list().events,
        errors: urgentErrors(errors, zoneDay(this.now())) }
    }
    if (area === 'errors') {
      const reports = this.deps.clientErrors
      if (!reports) throw new RoomError(503, 'Error reports are not available')
      if (!id && get) return { errors: await reports.list(7) }
      if (id && op === 'handle' && post) {
        const result = await reports.handle(id)
        if (result.ok) this.log('error-handled', { key: id })
        return result
      }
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
    if (area === 'monthly' && this.deps.monthly) {
      const cups = this.deps.monthly
      if (get) return cups.summary()
      if (post) {
        const input = await body()
        const op = String(input.op ?? '')
        const result = op === 'open' ? cups.openNow(Number(input.minutes) || 10) : op === 'step' ? cups.step() : op === 'cancel' ? cups.cancel() : undefined
        if (result === undefined) throw new RoomError(400, 'Unknown request')
        this.log('monthly', { op })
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
    if (area === 'players') return this.players(method, id, op, body)
    if (area === 'stats' && get) return this.stats(Number(id ?? 30))
    throw new RoomError(404, 'Unknown request')
  }
  /** Player search, the player card and moderation: block, unblock, rename, reset the rating. */
  private async players(method: string, id: string | undefined, op: string | undefined, body: Body) {
    const { moderation, ratings, telemetry, events, wallet } = this.deps
    if (!moderation || !ratings) throw new RoomError(503, 'Players are not available')
    if (!id && method === 'GET') {
      const [top, recent] = await Promise.all([ratings.top(20).catch(() => []), telemetry?.recent(40).catch(() => []) ?? []])
      const digests = [...top, ...recent].map(p => String(p.digest))
      const saved = await this.deps.accounts?.linked(digests).catch(() => new Set<string>()) ?? new Set<string>()
      const flag = <T extends { digest: string }>(rows: T[]) => rows.map(p => ({ ...p, account: saved.has(String(p.digest)) }))
      return { top: flag(top), recent: flag(recent), blocked: moderation.blocked() }
    }
    if (id === 'reset-all' && method === 'POST') {
      if (!this.deps.resetPlayers) throw new RoomError(503, 'Players are not available')
      if ((await body()).confirm !== 'RESET') throw new RoomError(400, 'Type RESET to confirm')
      await this.deps.resetPlayers()
      this.log('players-reset', {})
      return { ok: true }
    }
    if (id === 'search' && method === 'GET') {
      const text = decodeURIComponent(op ?? '').trim().slice(0, 30)
      if (text.replace('#', '').length < 2) return { players: [] }
      const [devices, rated] = await Promise.all([telemetry?.find(text).catch(() => []) ?? [], ratings.find(text).catch(() => [])])
      const found = new Map<string, Record<string, unknown>>()
      for (const d of devices) found.set(d.digest, { ...d })
      for (const r of rated) found.set(r.digest, { ...found.get(r.digest), ...r })
      const players = [...found.values()].slice(0, 30)
      const saved = await this.deps.accounts?.linked(players.map(p => String(p.digest))).catch(() => new Set<string>()) ?? new Set<string>()
      return { players: players.map(p => ({ ...p, blocked: !!moderation.blockOf(String(p.digest)), account: saved.has(String(p.digest)) })) }
    }
    if (!id || !/^[a-f0-9]{64}$/.test(id)) throw new RoomError(400, 'Invalid player')
    const digest = id
    if (!op && method === 'GET') {
      const [device, rating] = await Promise.all([telemetry?.device(digest).catch(() => null) ?? null, ratings.byDigest(digest).catch(() => null)])
      return { digest, device, rating, block: moderation.blockOf(digest) ?? null, forcedName: moderation.nameOf(digest) ?? null, events: events.historyOf(digest),
        wallet: wallet ? await wallet.card(digest).catch(() => null) : null,
        account: this.deps.accounts ? (await this.deps.accounts.linked([digest]).catch(() => new Set<string>())).has(digest) : false }
    }
    if (method !== 'POST') throw new RoomError(404, 'Unknown request')
    const input = await body()
    const [rating, device] = await Promise.all([ratings.byDigest(digest).catch(() => null), telemetry?.device(digest).catch(() => null) ?? null])
    const who = { name: moderation.nameOf(digest) ?? rating?.name ?? device?.name ?? 'Player', tag: rating?.tag ?? device?.tag ?? digest.slice(0, 4).toUpperCase() }
    if (op === 'block') {
      const block = moderation.block(digest, input, who)
      this.log('blocked', { name: who.name, tag: who.tag, scope: block.scope, reason: block.reason, until: block.until })
      return { block }
    }
    if (op === 'unblock') {
      moderation.unblock(digest)
      this.log('unblocked', { name: who.name, tag: who.tag })
      return { ok: true }
    }
    if (op === 'rename') {
      const name = input.name === null ? null : typeof input.name === 'string' ? input.name.normalize('NFKC').trim() : ''
      if (name !== null && (!name || Array.from(name).length > 20 || /[\p{C}]/u.test(name))) throw new RoomError(400, 'Invalid player name')
      moderation.rename(digest, name)
      if (name) await ratings.rename(digest, name).catch(() => undefined)
      this.log('renamed', { from: who.name, tag: who.tag, to: name })
      return { ok: true }
    }
    if (op === 'coins') {
      if (!wallet) throw new RoomError(503, 'The wallet is not available')
      const delta = input.delta, reason = typeof input.reason === 'string' ? input.reason.normalize('NFKC').trim() : ''
      if (typeof delta !== 'number' || !Number.isInteger(delta) || !delta || Math.abs(delta) > 100_000) throw new RoomError(400, 'Enter a whole number of coins')
      if (!reason || Array.from(reason).length > 120 || /[\p{C}]/u.test(reason)) throw new RoomError(400, 'Write a reason')
      const currency = input.currency ?? 'coins'
      if (!isCurrency(currency)) throw new RoomError(400, 'Invalid coin')
      const result = await wallet.grant(digest, delta, reason, currency)
      this.log('coins', { name: who.name, tag: who.tag, delta: result.moved, reason, coins: result.coins, ...(currency !== 'coins' ? { currency } : {}) })
      return result
    }
    if (op === 'wins') {
      if (!wallet) throw new RoomError(503, 'The wallet is not available')
      const count = input.count, reason = typeof input.reason === 'string' ? input.reason.normalize('NFKC').trim() : ''
      if (typeof count !== 'number' || !Number.isInteger(count) || !count || Math.abs(count) > 1000) throw new RoomError(400, 'Enter a whole number of wins')
      if (!reason || Array.from(reason).length > 120 || /[\p{C}]/u.test(reason)) throw new RoomError(400, 'Write a reason')
      const result = await wallet.grantWins(digest, count, reason)
      this.log('wins', { name: who.name, tag: who.tag, count, reason, wins: result.wins })
      return result
    }
    if (op === 'reset') {
      await ratings.reset(digest)
      this.log('rating-reset', { name: who.name, tag: who.tag })
      return { ok: true }
    }
    throw new RoomError(404, 'Unknown request')
  }
  private async overview() {
    const { events, settings, rooms, telemetry } = this.deps
    return { server: { version: this.deps.version, started: this.deps.started, now: this.now(), store: this.deps.durable?.kind ?? 'local', storeFailing: !!this.deps.durable?.failing },
      rooms: rooms.counts(), next: events.next('').event, settings: settings.get(), feed: this.feed.slice(0, 12),
      usage: telemetry ? await telemetry.overview().catch(() => null) : null }
  }
  /** Everything the statistics screens show, for the last 7, 30 or 90 days. */
  private async stats(range: number) {
    const { telemetry, ratings, events, wallet } = this.deps
    if (!RANGES.includes(range)) throw new RoomError(400, 'Choose 7, 30 or 90 days')
    if (!telemetry) throw new RoomError(503, 'Statistics are not available')
    const since = this.now() - range * 86_400_000
    const [usage, ratingSpread, coins] = await Promise.all([telemetry.stats(range), ratings?.distribution().catch(() => null) ?? null,
      wallet?.stats(zoneDay(since + 86_400_000)).catch(() => null) ?? null])
    const fill = events.list().events.filter(e => e.starts >= since && (e.status === 'done' || e.status === 'running' || e.status === 'cancelled'))
      .map(e => ({ id: e.id, theme: e.theme, title: e.title, starts: e.starts, size: e.size, status: e.status, cancelled: e.cancelled, registered: e.registered, humans: e.humans }))
    return { ...usage, online: telemetry.online(), ratings: ratingSpread, events: fill, coins }
  }
}
