import { randomBytes } from 'node:crypto'
import type { Durable } from './durable'
import { RoomError } from './rooms'

/** The online features the owner can switch off one by one. */
export const FEATURES = ['matchmaking', 'tournaments', 'daily', 'events', 'watch', 'medallion'] as const
export type Feature = (typeof FEATURES)[number]
/** A message across the top of the lobby, in both languages, until it expires. */
export type Banner = { id: string; he: string; en: string; style: 'info' | 'event' | 'important'; event?: string; expires?: number }
/** While set, the online features are closed with this message; play against the computer goes on. */
export type Maintenance = { he: string; en: string }
/** One step on the owner's list before launch. */
export type LaunchStep = { id: string; he: string; en: string; done: boolean }
export type SettingsState = { features: Record<Feature, boolean>; banner: Banner | null; maintenance: Maintenance | null; launch?: LaunchStep[]; updated: number }
/** What every client reads when the app opens. */
export type PublicConfig = { features: Record<Feature, boolean>; banner: Banner | null; maintenance: Maintenance | null }

const fresh = (): SettingsState => ({ features: Object.fromEntries(FEATURES.map(f => [f, true])) as Record<Feature, boolean>, banner: null, maintenance: null, updated: 0 })
const text = (value: unknown, max: number, field: string) => {
  if (typeof value !== 'string') throw new RoomError(400, 'Invalid ' + field)
  const clean = value.trim().replace(/\s+/g, ' ')
  if (clean.length > max) throw new RoomError(400, 'The ' + field + ' is too long')
  return clean
}
const MESSAGES: Record<Feature, string> = {
  matchmaking: 'Find a player is paused for now', tournaments: 'Private tournaments are paused for now', daily: 'The daily challenge is paused for now',
  events: 'Events are paused for now', watch: 'Watching games is paused for now', medallion: 'Events are paused for now',
}

/** The lobby and feature switches, kept in memory and mirrored to the durable store. */
export class Settings {
  private state = fresh()
  constructor(private durable?: Durable, private now = Date.now) {}
  async restore() {
    const saved = (await this.durable?.all<SettingsState>('settings'))?.find(r => r.id === 'main')?.value
    if (saved) this.state = { ...fresh(), ...saved, features: { ...fresh().features, ...saved.features } }
  }
  get() { return this.state }
  publicConfig(): PublicConfig {
    const banner = this.state.banner && (!this.state.banner.expires || this.state.banner.expires > this.now()) ? this.state.banner : null
    return { features: this.state.features, banner, maintenance: this.state.maintenance }
  }
  /** A feature is open unless switched off or the site is in maintenance; a closed one answers 503 with a plain reason. */
  gate(feature: Feature) {
    if (this.state.maintenance) throw new RoomError(503, 'TOUCH is under maintenance')
    if (!this.state.features[feature]) throw new RoomError(503, MESSAGES[feature])
  }
  open(feature: Feature) { return !this.state.maintenance && this.state.features[feature] }
  /** Changes what the body names: `features` (some or all), `banner` (or null), `maintenance` (or null). Returns what changed. */
  update(body: Record<string, unknown>) {
    const next: SettingsState = structuredClone(this.state)
    const changed: string[] = []
    if (body.features && typeof body.features === 'object') {
      for (const [name, on] of Object.entries(body.features as Record<string, unknown>)) {
        if (!FEATURES.includes(name as Feature) || typeof on !== 'boolean') throw new RoomError(400, 'Invalid feature')
        if (next.features[name as Feature] !== on) { next.features[name as Feature] = on; changed.push((on ? '+' : '-') + name) }
      }
    }
    if (body.banner !== undefined) {
      if (body.banner === null) next.banner = null
      else if (typeof body.banner === 'object') {
        const input = body.banner as Record<string, unknown>
        const he = text(input.he ?? '', 280, 'message'), en = text(input.en ?? '', 280, 'message')
        if (!he && !en) throw new RoomError(400, 'Write the message')
        const style = input.style === 'event' || input.style === 'important' ? input.style : 'info'
        const expires = input.expires === undefined || input.expires === null ? undefined : Number(input.expires)
        if (expires !== undefined && (!Number.isSafeInteger(expires) || expires <= this.now())) throw new RoomError(400, 'Choose a later end time')
        const event = typeof input.event === 'string' && /^[a-f0-9]{24}$/.test(input.event) ? input.event : undefined
        next.banner = { id: randomBytes(6).toString('hex'), he: he || en, en: en || he, style, ...(event ? { event } : {}), ...(expires ? { expires } : {}) }
      } else throw new RoomError(400, 'Invalid message')
      changed.push(next.banner ? 'banner' : '-banner')
    }
    if (body.maintenance !== undefined) {
      if (body.maintenance === null) next.maintenance = null
      else if (typeof body.maintenance === 'object') {
        const input = body.maintenance as Record<string, unknown>
        const he = text(input.he ?? '', 200, 'message'), en = text(input.en ?? '', 200, 'message')
        next.maintenance = { he: he || en || 'TOUCH בתחזוקה קצרה. המשחק מול המחשב פתוח.', en: en || he || 'TOUCH is under short maintenance. Play against the computer meanwhile.' }
      } else throw new RoomError(400, 'Invalid maintenance')
      changed.push(next.maintenance ? 'maintenance' : '-maintenance')
    }
    if (body.launch !== undefined) {
      if (!Array.isArray(body.launch) || body.launch.length > 20) throw new RoomError(400, 'Invalid launch list')
      next.launch = body.launch.map((item, i) => {
        const input = (item && typeof item === 'object' ? item : {}) as Record<string, unknown>
        const he = text(input.he ?? '', 120, 'step'), en = text(input.en ?? '', 120, 'step')
        if (!he && !en) throw new RoomError(400, 'Write the step')
        const id = typeof input.id === 'string' && /^[a-z0-9-]{1,24}$/.test(input.id) ? input.id : 'step-' + (i + 1)
        return { id, he: he || en, en: en || he, done: input.done === true }
      })
      changed.push('launch')
    }
    next.updated = this.now()
    this.state = next
    this.durable?.put('settings', 'main', next)
    return { settings: next, changed }
  }
}
