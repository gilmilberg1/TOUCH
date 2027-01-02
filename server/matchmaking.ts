import { blockedName } from '../src/nameFilter'
import { createHash, randomBytes } from 'node:crypto'

/** A player's public name at the table. */
export type Profile = { name: string; tag: string }
/** What stays of a deleted player in a bracket that was already drawn: a seat with no player behind it. */
export const DELETED = { digest: 'deleted', profile: { name: 'Deleted player', tag: '0000' } }
/** Why the last offer fell through; shown once with the next answer. */
export type Notice = 'declined' | 'expired' | 'left' | 'busy'
type Seat = { room: string; operation: 'create' | 'join' }
type Seeker = {
  profile: Profile
  seen: number
  /** Older clients pair at once without an invitation, as before. */
  auto: boolean
  offer?: string
  result?: Seat & { expires: number }
  notice?: Notice
  /** Who the notice is about: the reply may be the first time this player hears of them. */
  from?: Profile
}
type Offer = { id: string; seekers: [string, string]; accepted: [boolean, boolean]; expires: number }
/** The answer to every matchmaking request. Older clients get only `room` and `operation`. */
export type MatchReply = {
  status?: 'searching' | 'offer' | 'matched' | 'stopped' | 'cancelled'
  room: string | null
  operation?: Seat['operation']
  notice?: Notice
  from?: Profile
  offer?: { id: string; opponent: Profile; accepted: boolean; opponentAccepted: boolean; expiresIn: number }
}

/** A search that stops sending heartbeats for this long is gone. */
export const SEARCH_TTL = 4_000
/** Time both players have to accept an invitation (enough to finish a practice move). */
export const OFFER_TTL = 30_000
/** How long a pairing's room stays claimable by repeated requests or a refresh. */
const RESULT_TTL = 60_000
/** How long a stopped search ignores heartbeats unless the player searches again on purpose. */
const STOP_TTL = 15_000

export class MatchError extends Error {
  constructor(readonly status: number, message: string) { super(message) }
}

/** The owner's forced names (moderation), and an observer of the names players use (the admin's player search). */
export const profileHooks: { rename?: (digest: string) => string | undefined; seen?: (digest: string, profile: Profile) => void } = {}

export function readProfile(input: unknown, digest: string, fallback = true): Profile | null {
  const supplied = typeof input === 'object' && input !== null ? input as Record<string, unknown> : undefined
  if (!supplied && !fallback) return null
  const name = typeof supplied?.name === 'string' ? supplied.name.normalize('NFKC').trim() : 'Player'
  const tag = typeof supplied?.tag === 'string' ? supplied.tag.toUpperCase() : digest.slice(0, 4).toUpperCase()
  if (!name || Array.from(name).length > 20 || /[\p{C}]/u.test(name) || !/^[A-Z0-9]{4}$/.test(tag)) throw new MatchError(400, 'Invalid player name')
  const forced = profileHooks.rename?.(digest)
  // An owner's forced name replaces whatever the device sends; otherwise an offensive name is refused.
  if (forced === undefined && blockedName(name)) throw new MatchError(400, 'Choose another name')
  const profile = { name: forced ?? name, tag }
  if (supplied) profileHooks.seen?.(digest, profile)
  return profile
}

/**
 * Random matchmaking for a single server process. Each device searches with one stable token, so a
 * search is one entry however often it is repeated, cancelled or restarted. Two searches are paired
 * into an offer; the room is dealt only once both players accept.
 */
export class Matchmaking {
  private seekers = new Map<string, Seeker>()
  private offers = new Map<string, Offer>()
  /** Searches stopped by a decline or an unanswered invitation. A heartbeat already on its way must not restart them. */
  private stopped = new Map<string, number>()
  constructor(private open: (seats: [string, string], profiles: [Profile, Profile]) => string) {}

  /** Players looking for an opponent right now. */
  searching() { return this.seekers.size }
  handle(token: string, input: Record<string, unknown> = {}): MatchReply {
    if (!/^[a-f0-9]{64}$/.test(token)) throw new MatchError(400, 'Invalid matchmaking request')
    const digest = createHash('sha256').update(token).digest('hex')
    const now = Date.now()
    this.prune(now)
    const action = input.action ?? 'search'
    const confirm = input.confirm === true
    const answer = () => this.answer(digest, confirm, now)
    let seeker = this.seekers.get(digest)
    if (action === 'cancel') {
      if (seeker) this.drop(digest, 'left')
      return { status: 'cancelled' , room: null }
    }
    if (action === 'search' && confirm && input.restart !== true && (this.stopped.get(digest) ?? 0) > now) return answer()
    if (action === 'search') this.stopped.delete(digest)
    if (action === 'accept' || action === 'decline') {
      const offer = typeof input.offer === 'string' ? this.offers.get(input.offer) : undefined
      const side = offer ? offer.seekers.indexOf(digest) : -1
      if (!seeker || !offer || side < 0) return answer()
      seeker.seen = now
      if (action === 'decline') {
        this.dissolve(offer, side === 0 ? 1 : 0, 'declined')
        this.stop(digest, now)
        return { status: 'stopped' , room: null }
      }
      offer.accepted[side] = true
      if (offer.accepted[0] && offer.accepted[1]) this.seat(offer, now)
      return answer()
    }
    if (action !== 'search') throw new MatchError(400, 'Invalid matchmaking request')
    // A new search on purpose (after the last table) forgets the previous pairing; a repeated request still gets it.
    if (seeker?.result && confirm && input.restart === true) { this.seekers.delete(digest); seeker = undefined }
    if (seeker?.result) return answer()
    const profile = readProfile(input.profile, digest)!
    if (seeker) {
      seeker.seen = now
      seeker.profile = profile
      seeker.auto = !confirm
    } else {
      seeker = { profile, seen: now, auto: !confirm }
      this.seekers.set(digest, seeker)
    }
    if (!seeker.offer) this.pair(digest, seeker, now)
    return answer()
  }

  private answer(digest: string, confirm: boolean, now: number): MatchReply {
    const seeker = this.seekers.get(digest)
    if (!seeker) return confirm ? { status: 'stopped' , room: null } : { room: null }
    if (seeker.result) {
      const { room, operation } = seeker.result
      return confirm ? { status: 'matched' , room, operation } : { room, operation }
    }
    const { notice, from } = seeker
    delete seeker.notice
    delete seeker.from
    if (!confirm) return { room: null }
    const offer = seeker.offer ? this.offers.get(seeker.offer) : undefined
    if (!offer) return { status: 'searching' , room: null, ...(notice ? { notice, ...(from ? { from } : {}) } : {}) }
    const side = offer.seekers.indexOf(digest), other = side === 0 ? 1 : 0
    return {
      status: 'offer' , room: null,
      offer: {
        id: offer.id, opponent: this.seekers.get(offer.seekers[other])!.profile,
        accepted: offer.accepted[side], opponentAccepted: offer.accepted[other], expiresIn: Math.max(0, offer.expires - now),
      },
    }
  }

  private pair(digest: string, seeker: Seeker, now: number) {
    const same = JSON.stringify(seeker.profile)
    for (const [other, waiting] of this.seekers) {
      // The oldest free search first; never the same device, nor the same name and tag on another device.
      if (other === digest || waiting.offer || waiting.result || JSON.stringify(waiting.profile) === same) continue
      const offer: Offer = { id: randomBytes(16).toString('hex'), seekers: [other, digest], accepted: [waiting.auto, seeker.auto], expires: now + OFFER_TTL }
      this.offers.set(offer.id, offer)
      waiting.offer = seeker.offer = offer.id
      if (offer.accepted[0] && offer.accepted[1]) this.seat(offer, now)
      return
    }
  }

  /** Deals the room for an offer both players accepted. Runs once: the offer is gone afterwards. */
  private seat(offer: Offer, now: number) {
    this.offers.delete(offer.id)
    const [a, b] = offer.seekers.map(digest => this.seekers.get(digest)!)
    let room: string
    try { room = this.open(offer.seekers, [a.profile, b.profile]) } catch {
      for (const seeker of [a, b]) { delete seeker.offer; seeker.notice = 'busy'; delete seeker.from }
      return
    }
    for (const [index, seeker] of [a, b].entries()) {
      delete seeker.offer
      seeker.result = { room, operation: index ? 'join' : 'create', expires: now + RESULT_TTL }
    }
  }

  /** Ends an offer; the remaining player goes back to searching and is told why. */
  private dissolve(offer: Offer, remaining: number, notice: Notice) {
    this.offers.delete(offer.id)
    for (const digest of offer.seekers) {
      const seeker = this.seekers.get(digest)
      if (seeker) delete seeker.offer
    }
    const stay = this.seekers.get(offer.seekers[remaining])
    if (stay) { stay.notice = notice; stay.from = this.seekers.get(offer.seekers[remaining ? 0 : 1])?.profile }
  }

  private stop(digest: string, now: number) {
    this.seekers.delete(digest)
    this.stopped.set(digest, now + STOP_TTL)
  }

  private drop(digest: string, notice: Notice) {
    const seeker = this.seekers.get(digest)
    const offer = seeker?.offer ? this.offers.get(seeker.offer) : undefined
    if (offer) this.dissolve(offer, offer.seekers[0] === digest ? 1 : 0, notice)
    this.seekers.delete(digest)
  }

  prune(now = Date.now()) {
    for (const offer of [...this.offers.values()]) {
      if (offer.expires > now) continue
      // Whoever did not answer in time stops searching; whoever accepted keeps searching.
      this.offers.delete(offer.id)
      const profiles = offer.seekers.map(digest => this.seekers.get(digest)?.profile)
      for (const [side, digest] of offer.seekers.entries()) {
        const seeker = this.seekers.get(digest)
        if (!seeker) continue
        delete seeker.offer
        if (offer.accepted[side]) { seeker.notice = 'expired'; seeker.from = profiles[side ? 0 : 1] }
        else this.stop(digest, now)
      }
    }
    for (const [digest, until] of [...this.stopped]) if (until <= now) this.stopped.delete(digest)
    for (const [digest, seeker] of [...this.seekers]) {
      if (seeker.result ? seeker.result.expires <= now : seeker.seen <= now - SEARCH_TTL) this.drop(digest, 'left')
    }
  }
}
