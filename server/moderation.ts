import type { Durable } from './durable'
import { RoomError } from './rooms'

/** What a block closes: rated matches; events and private tournaments; or everything online. */
export const SCOPES = ['rated', 'competitions', 'all'] as const
export type Scope = (typeof SCOPES)[number]
/** The online areas the server guards. */
export type Area = 'rated' | 'events' | 'tournaments' | 'rooms' | 'daily' | 'wallet'
export type Block = { scope: Scope; reason: string; at: number; until?: number; name?: string; tag?: string }

const CLOSES: Record<Scope, Area[]> = { rated: ['rated'], competitions: ['events', 'tournaments'], all: ['rated', 'events', 'tournaments', 'rooms', 'daily', 'wallet'] }
const MESSAGES: Record<Area, string> = {
  rated: 'You cannot play rated matches right now', events: 'You cannot join events right now', tournaments: 'You cannot join tournaments right now',
  rooms: 'You cannot play online right now', daily: 'You cannot submit daily results right now', wallet: 'Your wallet is closed right now',
}

/**
 * The owner's moderation: blocks (with a reason and an optional end) and forced names, by device identity
 * (the digest of the player's token). Kept in memory, mirrored to the durable store.
 */
export class Moderation {
  private blocks = new Map<string, Block>()
  private names = new Map<string, string>()
  constructor(private durable?: Durable, private now = Date.now) {}
  async restore() {
    for (const row of await this.durable?.all<Block>('block') ?? []) this.blocks.set(row.id, row.value)
    for (const row of await this.durable?.all<string>('rename') ?? []) this.names.set(row.id, row.value)
  }
  /** The active block on a device, if any (an expired one is dropped). */
  blockOf(digest: string) {
    const block = this.blocks.get(digest)
    if (block?.until && block.until <= this.now()) { this.blocks.delete(digest); this.durable?.remove('block', digest); return undefined }
    return block
  }
  /** Refuses a blocked device politely (403). */
  check(digest: string, area: Area) {
    const block = this.blockOf(digest)
    if (block && CLOSES[block.scope].includes(area)) throw new RoomError(403, MESSAGES[area])
  }
  block(digest: string, body: Record<string, unknown>, who?: { name: string; tag: string }) {
    const scope = SCOPES.find(s => s === body.scope)
    if (!scope) throw new RoomError(400, 'Choose what to block')
    const reason = typeof body.reason === 'string' ? body.reason.trim().slice(0, 200) : ''
    const until = body.until === undefined || body.until === null ? undefined : Number(body.until)
    if (until !== undefined && (!Number.isSafeInteger(until) || until <= this.now() || until > this.now() + 400 * 86_400_000)) throw new RoomError(400, 'Choose an end time in the future')
    const block: Block = { scope, reason, at: this.now(), ...(until ? { until } : {}), ...(who ? { name: who.name, tag: who.tag } : {}) }
    this.blocks.set(digest, block)
    this.durable?.put('block', digest, block)
    return block
  }
  unblock(digest: string) {
    const had = this.blocks.delete(digest)
    this.durable?.remove('block', digest)
    return had
  }
  blocked() {
    return [...this.blocks.keys()].flatMap(digest => { const block = this.blockOf(digest); return block ? [{ digest, ...block }] : [] })
  }
  /** A name the owner set for a device; the player's own name is replaced wherever the server reads it. */
  nameOf(digest: string) { return this.names.get(digest) }
  rename(digest: string, name: string | null) {
    if (name === null) { this.names.delete(digest); this.durable?.remove('rename', digest); return }
    this.names.set(digest, name)
    this.durable?.put('rename', digest, name)
  }
}
