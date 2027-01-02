import { createHash, randomInt } from 'node:crypto'
import type { DatabaseSync } from 'node:sqlite'
import type { Durable } from './durable'
import { botProfiles } from './events'
import { DELETED, MatchError, readProfile, type Profile } from './matchmaking'
import { RoomError, type RoomOptions } from './rooms'
import { BOT, isBot } from './tournaments'
import {
  HOUR, NO_SHOW_MS, TABLE_ROUNDS, calendarOf, monthOf, playableHours, roundsFor, spreadSlots, tableOf, windowEnd,
} from './monthlyPlan'

/** A monthly match: two bracket seats, the hours each player marked, the agreed time, its room and its result. */
export type CupMatch = {
  /** Entrant indexes; null while an earlier match has not been decided. */
  seats: [number | null, number | null]
  hours: [number[], number[]]
  confirmed: [boolean, boolean]
  agreed?: number
  room?: string
  /** When the room opened: the no-show clock starts then. */
  opened?: number
  replays?: number
  result?: { winner: number; reason: 'played' | 'no-show' | 'no-time' | 'bots' }
}
export type CupRound = { opens: number; closes: number; matches: CupMatch[] }
export type CupStatus = 'registration' | 'running' | 'done' | 'cancelled'
export type CupState = {
  id: string; status: CupStatus; opens: number; closes: number; final: number
  entrants: { digest: string; profile: Profile }[]
  /** Each entrant's bracket slot (round 0 match = slot >> 1). */
  slots: number[]
  rounds: CupRound[]
  champion?: number
  /** Who takes the prize: the champion, or, when a bot won, the person who got furthest. */
  prize?: number
}
export type CupSeat = Profile & { bot?: boolean; you?: boolean }
/** What a player sees: the calendar, their table of 16 and their own match. */
export type CupView = {
  id: string; status: CupStatus; now: number; opens: number; closes: number; final: number
  registered: number; joined: boolean; rounds: number; round: number
  champion?: CupSeat; prize?: CupSeat
  table?: { level: number; index: number; tables: number; final: boolean; seats: (CupSeat | null)[]
    rounds: { round: number; opens: number; matches: { a: number | null; b: number | null; winner?: number | null; live?: boolean }[] }[] }
  match?: { round: number; final: boolean; opens: number; closes: number; opponent: CupSeat | null; hours: number[]; mine: number[]
    common: number[]; proposed?: number; confirmed: [boolean, boolean]; agreed?: number; room?: string; seat: 0 | 1
    result?: { won: boolean; reason: NonNullable<CupMatch['result']>['reason'] }; out?: boolean }
}

const ROOM: RoomOptions = { turnMs: 60_000, level: 'easy' }
const digestOf = (token: string) => {
  if (!/^[a-f0-9]{64}$/.test(token)) throw new RoomError(401, 'Invalid cup request')
  return createHash('sha256').update(token).digest('hex')
}
const blank = (): CupMatch => ({ seats: [null, null], hours: [[], []], confirmed: [false, false] })

/**
 * The monthly cup: registration in the first week, then a knockout round a day up to the final on the last Sunday.
 * The server keeps one cup per month; the owner can open, close and move a cup on for testing.
 */
export class MonthlyCups {
  /** A cup crowned its champion: `prize` is the person who takes the prize (undefined if only bots were left). */
  onDone?: (state: CupState, prize?: string) => void
  onChange?: () => void
  constructor(private db: DatabaseSync, private open: (seats: [string, string], profiles: [Profile, Profile], tag: string, options: RoomOptions) => string,
    private seen: (room: string, since: number) => [boolean, boolean] | undefined, private decideRoom: (room: string, seat: 0 | 1) => void,
    private durable?: Durable, private now = Date.now) {
    db.exec('CREATE TABLE IF NOT EXISTS monthly_cups (id TEXT PRIMARY KEY, state TEXT)')
  }
  async restore() {
    if (!this.durable) return 0
    let count = 0
    for (const { value } of await this.durable.all<CupState>('monthly')) {
      const done = this.db.prepare('INSERT OR IGNORE INTO monthly_cups(id,state) VALUES (?,?)').run(value.id, JSON.stringify(value))
      count += Number(done.changes)
    }
    return count
  }
  private load(id: string) {
    const row = this.db.prepare('SELECT state FROM monthly_cups WHERE id=?').get(id) as { state: string } | undefined
    return row ? JSON.parse(row.state) as CupState : undefined
  }
  private save(state: CupState) {
    this.db.prepare('INSERT INTO monthly_cups(id,state) VALUES (?,?) ON CONFLICT(id) DO UPDATE SET state=excluded.state').run(state.id, JSON.stringify(state))
    this.durable?.put('monthly', state.id, state)
    this.onChange?.()
  }
  /** The cup players see now: this month's, else the last one that is still running. */
  current() {
    const now = this.now(), month = monthOf(now)
    let state = this.load(month)
    if (!state) {
      const { opens, closes, final } = calendarOf(month)
      if (now >= opens && now < closes) {
        state = { id: month, status: 'registration', opens, closes, final, entrants: [], slots: [], rounds: [] }
        this.save(state)
      }
    }
    if (state && state.status !== 'cancelled') return state
    const rows = this.db.prepare("SELECT state FROM monthly_cups ORDER BY id DESC LIMIT 3").all() as { state: string }[]
    return rows.map(r => JSON.parse(r.state) as CupState).find(s => s.status === 'running' || s.status === 'registration')
      ?? rows.map(r => JSON.parse(r.state) as CupState).find(s => s.status === 'done' && now - s.final < 3 * 86_400_000)
  }

  // ——— Players ———
  view(token: string, reveal = false): { cup: CupView | null } {
    const state = this.current()
    if (!state) return { cup: null }
    const digest = /^[a-f0-9]{64}$/.test(token) ? digestOf(token) : undefined
    return { cup: this.viewOf(state, digest, reveal) }
  }
  join(token: string, body: Record<string, unknown>, allowed: (digest: string) => void = () => undefined) {
    const digest = digestOf(token), state = this.current()
    if (!state || state.status !== 'registration' || this.now() >= state.closes) throw new RoomError(409, 'Registration closed')
    if (!state.entrants.some(e => e.digest === digest)) {
      allowed(digest)
      let profile: Profile
      try { profile = readProfile(body.profile, digest)! } catch (error) {
        throw error instanceof MatchError ? new RoomError(error.status, error.message) : error
      }
      state.entrants.push({ digest, profile })
      this.save(state)
    }
    return { cup: this.viewOf(state, digest) }
  }
  /** A player marks the hours they can play in their match's window; the first shared hour is proposed. */
  hours(token: string, body: Record<string, unknown>) {
    const digest = digestOf(token), state = this.current()
    const found = state && this.mine(state, digest)
    if (!state || !found) throw new RoomError(409, 'You have no match to schedule')
    const { match, seat, round } = found
    if (this.isFinal(state, state.rounds.indexOf(round))) throw new RoomError(409, 'The final has a fixed time')
    if (match.result || match.room || match.agreed !== undefined || round.closes <= this.now()) throw new RoomError(409, 'This match is already set')
    const allowed = new Set(playableHours(round.opens, round.closes, this.now()))
    const chosen = Array.isArray(body.hours) ? [...new Set(body.hours.filter((h): h is number => typeof h === 'number' && allowed.has(h)))].sort((a, b) => a - b) : []
    match.hours[seat] = chosen.slice(0, 48)
    match.confirmed = [false, false]
    this.settle(state, this.now())
    this.save(state)
    return { cup: this.viewOf(state, digest) }
  }
  /** One tap accepts the proposed hour; when both players have accepted, it is the match time. */
  confirm(token: string) {
    const digest = digestOf(token), state = this.current()
    const found = state && this.mine(state, digest)
    if (!state || !found) throw new RoomError(409, 'You have no match to schedule')
    if (this.proposal(found.match, this.now()) === undefined) throw new RoomError(409, 'There is no shared hour yet')
    found.match.confirmed[found.seat] = true
    this.settle(state, this.now())
    this.save(state)
    return { cup: this.viewOf(state, digest) }
  }

  /**
   * A deleted player: an open registration is taken back, and the name leaves a cup already drawn. In a running cup
   * the seat stays, so the bracket holds and the player's next match ends by the no-time rule.
   */
  forget(digest: string) {
    const rows = this.db.prepare('SELECT state FROM monthly_cups WHERE state LIKE ?').all('%' + digest + '%') as { state: string }[]
    for (const row of rows) {
      const state = JSON.parse(row.state) as CupState
      if (state.status === 'registration') state.entrants = state.entrants.filter(e => e.digest !== digest)
      else for (const e of state.entrants) if (e.digest === digest) Object.assign(e, DELETED)
      this.save(state)
    }
  }

  // ——— The owner (testing) ———
  /** Opens registration now, for `minutes` minutes, in place of this month's calendar. */
  openNow(minutes = 10) {
    const now = this.now(), id = monthOf(now)
    const previous = this.load(id)
    if (previous && previous.status === 'running') throw new RoomError(409, 'This month’s cup is already running')
    const state: CupState = { id, status: 'registration', opens: now, closes: now + Math.max(1, minutes) * 60_000,
      final: Math.max(calendarOf(id).final, now + 2 * 86_400_000), entrants: previous?.entrants ?? [], slots: [], rounds: [] }
    this.save(state)
    return { cup: this.viewOf(state) }
  }
  /** Closes registration now (the bracket is drawn), or ends the current round now (by the no-time rule). */
  step() {
    const state = this.current(), now = this.now()
    if (!state) throw new RoomError(409, 'No cup')
    if (state.status === 'registration') state.closes = now
    else if (state.status === 'running') {
      const index = state.rounds.findIndex(r => r.matches.some(m => !m.result))
      if (index >= 0) {
        const round = state.rounds[index]
        // Testing: the final is played now instead of on Sunday; another round ends now and the next opens at once.
        if (this.isFinal(state, index)) { round.opens = Math.min(round.opens, now); for (const m of round.matches) m.agreed = Math.min(m.agreed ?? now, now) }
        else {
          round.closes = now
          let at = now
          for (let r = index + 1; r < state.rounds.length; r++) {
            const next = state.rounds[r]
            if (this.isFinal(state, r)) { next.opens = Math.max(at, Math.min(next.opens, at)); for (const m of next.matches) m.agreed = next.opens; next.closes = next.opens + 24 * HOUR }
            else { next.opens = at; next.closes = windowEnd(at); at = next.closes }
          }
        }
      }
    }
    this.save(state)
    this.sweep(true)
    return { cup: this.viewOf(this.current()!) }
  }
  cancel() {
    const state = this.current()
    if (!state) throw new RoomError(409, 'No cup')
    state.status = 'cancelled'
    this.save(state)
    return { ok: true }
  }
  summary() {
    const state = this.current()
    if (!state) return { cup: null }
    const view = this.viewOf(state, undefined, true)
    const round = state.rounds.findIndex(r => r.matches.some(m => !m.result))
    return { cup: { ...view, humans: state.entrants.length, size: state.slots.length ? 2 ** state.rounds.length : 0,
      open: round < 0 ? 0 : state.rounds[round].matches.filter(m => !m.result).length } }
  }

  // ——— The clock ———
  /** Draws the bracket when registration closes, opens rooms at agreed times, applies the no-show and no-time rules. */
  sweep(force = false) {
    const state = this.current()
    if (!state || (state.status !== 'registration' && state.status !== 'running')) return
    const now = this.now()
    let changed = force
    if (state.status === 'registration' && now >= state.closes) { this.draw(state, now); changed = true }
    if (state.status === 'running') changed = this.settle(state, now) || changed
    if (changed) this.save(state)
  }
  /** A round in a cup room ended. A draw is played again at once. */
  finished(room: string, end: { kind: 'win'; player: 0 | 1 } | { kind: 'draw' }) {
    const state = this.current()
    if (!state || state.status !== 'running') return false
    const match = state.rounds.flatMap(r => r.matches).find(m => m.room === room && !m.result)
    if (!match) return false
    if (end.kind === 'draw') {
      match.replays = (match.replays ?? 0) + 1
      match.room = this.openRoom(state, match)
    } else match.result = { winner: match.seats[end.player]!, reason: 'played' }
    this.settle(state, this.now())
    this.save(state)
    return true
  }
  isCupRoom(tag: string | undefined) { return !!tag?.startsWith('monthly:') }

  private isFinal(state: CupState, round: number) { return round === state.rounds.length - 1 }

  private draw(state: CupState, now: number) {
    const humans = state.entrants.length
    if (!humans) { state.status = 'cancelled'; return }
    const rounds = roundsFor(humans), size = 2 ** rounds
    const bots = botProfiles(size - humans, 'monthly:' + state.id, state.entrants.map(e => e.profile.name))
    bots.forEach((profile, i) => state.entrants.push({ digest: BOT + 'monthly:' + state.id + ':' + i, profile }))
    // People take the spread slots first; bots fill the rest.
    const slots = spreadSlots(size, rounds)
    state.slots = state.entrants.map((_, i) => slots[i])
    const bySlot: number[] = []
    state.slots.forEach((slot, entrant) => { bySlot[slot] = entrant })
    state.rounds = []
    let opens = now
    for (let r = 0; r < rounds; r++) {
      const final = r === rounds - 1
      const start = final ? Math.max(state.final, opens) : opens
      const closes = final ? start + 24 * HOUR : windowEnd(start)
      state.rounds.push({ opens: start, closes, matches: Array.from({ length: size >> (r + 1) }, (_, k) => ({ ...blank(),
        ...(r === 0 ? { seats: [bySlot[2 * k], bySlot[2 * k + 1]] as [number, number] } : {}), ...(final ? { agreed: start } : {}) })) })
      opens = closes
    }
    state.status = 'running'
    this.settle(state, now)
  }

  private proposal(match: CupMatch, now: number) {
    const [a, b] = match.hours
    return a.find(h => h >= now - NO_SHOW_MS && b.includes(h))
  }
  private openRoom(state: CupState, match: CupMatch) {
    const [a, b] = match.seats as [number, number]
    return this.open([state.entrants[a].digest, state.entrants[b].digest], [state.entrants[a].profile, state.entrants[b].profile], 'monthly:' + state.id, ROOM)
  }

  /** Moves every open match on as far as the clock allows; returns whether anything changed. */
  private settle(state: CupState, now: number) {
    let changed = false
    for (let r = 0; r < state.rounds.length; r++) {
      const round = state.rounds[r], final = r === state.rounds.length - 1
      // Seats come from the round before.
      if (r > 0) round.matches.forEach((match, k) => {
        for (const side of [0, 1] as const) {
          const winner = state.rounds[r - 1].matches[2 * k + side].result?.winner
          if (match.seats[side] === null && winner !== undefined) { match.seats[side] = winner; changed = true }
        }
      })
      if (now < round.opens) continue
      for (const match of round.matches) {
        if (match.result) continue
        const [a, b] = match.seats
        if (a === null || b === null) continue
        const bots = [isBot(state.entrants[a].digest), isBot(state.entrants[b].digest)]
        if (bots[0] && bots[1]) { match.result = { winner: randomInt(2) ? a : b, reason: 'bots' }; changed = true; continue }
        // A bot is free at any hour and accepts at once.
        bots.forEach((bot, side) => { if (bot) { match.hours[side] = playableHours(round.opens, round.closes, round.opens); match.confirmed[side] = true } })
        if (match.agreed === undefined && match.confirmed[0] && match.confirmed[1]) {
          const proposed = this.proposal(match, now)
          if (proposed !== undefined) { match.agreed = proposed; changed = true }
        }
        if (match.agreed !== undefined && !match.room && now >= match.agreed) {
          try { match.room = this.openRoom(state, match); match.opened = now; changed = true } catch (error) { console.error('Cup room failed:', error instanceof Error ? error.message : error) }
        }
        if (match.room && match.opened !== undefined && now >= Math.max(match.agreed ?? 0, match.opened) + NO_SHOW_MS) {
          // Nobody came, or one player did not: the player who came wins; if neither came, the one who offered more hours.
          const looked = this.seen(match.room, match.opened)
          const seen = looked && looked.map((came, side) => came || bots[side]) as [boolean, boolean]
          if (seen && !(seen[0] && seen[1])) {
            const present = seen[0] ? 0 : seen[1] ? 1 : bots[0] ? 0 : bots[1] ? 1 : match.hours[0].length >= match.hours[1].length ? 0 : 1
            match.result = { winner: match.seats[present]!, reason: 'no-show' }
            try { this.decideRoom(match.room, present as 0 | 1) } catch { /* the room already ended */ }
            changed = true
            continue
          }
        }
        if (match.agreed === undefined && now >= round.closes) {
          // No time agreed by the end of the window: the player who marked more hours goes through.
          const side = match.hours[0].length === match.hours[1].length ? randomInt(2) : match.hours[0].length > match.hours[1].length ? 0 : 1
          match.result = { winner: match.seats[side]!, reason: 'no-time' }
          changed = true
        }
      }
    }
    const last = state.rounds.at(-1)?.matches[0]
    if (last?.result && state.champion === undefined) {
      state.champion = last.result.winner
      state.status = 'done'
      state.prize = this.prizeOf(state)
      this.onDone?.(state, state.prize === undefined ? undefined : state.entrants[state.prize].digest)
      changed = true
    }
    return changed
  }
  /** The champion if a person; else the person who got furthest (the latest loss), if any. */
  private prizeOf(state: CupState) {
    if (!isBot(state.entrants[state.champion!].digest)) return state.champion
    let best: number | undefined, reach = -1
    state.rounds.forEach((round, r) => round.matches.forEach(m => m.seats.forEach(seat => {
      if (seat !== null && !isBot(state.entrants[seat].digest) && r > reach) { reach = r; best = seat }
    })))
    return best
  }

  private mine(state: CupState, digest: string) {
    const entrant = state.entrants.findIndex(e => e.digest === digest)
    if (entrant < 0 || state.status !== 'running') return undefined
    for (const round of state.rounds) for (const match of round.matches) {
      const seat = match.seats.indexOf(entrant)
      if (seat >= 0 && !match.result) return { match, seat: seat as 0 | 1, round, entrant }
    }
    return undefined
  }
  private seatOf(state: CupState, entrant: number | null, me: number, reveal = false): CupSeat | null {
    if (entrant === null) return null
    const e = state.entrants[entrant]
    return { ...e.profile, ...(reveal && isBot(e.digest) ? { bot: true } : {}), ...(entrant === me ? { you: true } : {}) }
  }
  /** `reveal` shows which seats are bots (the owner and tests); players see only names. */
  viewOf(state: CupState, digest?: string, reveal = false): CupView {
    const now = this.now(), me = digest ? state.entrants.findIndex(e => e.digest === digest) : -1
    const current = state.rounds.findIndex(r => r.matches.some(m => !m.result))
    const view: CupView = { id: state.id, status: state.status, now, opens: state.opens, closes: state.closes, final: state.final,
      registered: state.entrants.filter(e => !isBot(e.digest)).length, joined: me >= 0, rounds: state.rounds.length || roundsFor(state.entrants.length),
      round: current < 0 ? state.rounds.length - 1 : current,
      ...(state.champion !== undefined ? { champion: this.seatOf(state, state.champion, me, reveal)! } : {}),
      ...(state.prize !== undefined ? { prize: this.seatOf(state, state.prize, me, reveal)! } : {}) }
    if (!state.rounds.length) return view
    // The table to show: the one where this player's last match is (else the current round's first table).
    let round = Math.max(0, view.round), slot = 0
    if (me >= 0) {
      let reached = 0
      state.rounds.forEach((r, i) => { if (r.matches.some(m => m.seats.includes(me))) reached = i })
      round = reached
      slot = state.slots[me]
    }
    const { level, index } = tableOf(slot, round)
    const first = level * TABLE_ROUNDS, last = Math.min(state.rounds.length, first + TABLE_ROUNDS)
    const width = 2 ** (last - first), base = index * width
    // A seat at this table is the winner of a block of 2^first slots (the entrant itself at the first table).
    const occupant = (block: number): number | null => first === 0
      ? state.slots.indexOf(block) : state.rounds[first - 1].matches[block]?.result?.winner ?? null
    const seats = Array.from({ length: width }, (_, i) => occupant(base + i))
    const position = (entrant: number | null) => entrant === null ? null : seats.indexOf(entrant)
    view.table = { level, index, tables: Math.ceil(state.rounds.length / TABLE_ROUNDS), final: last === state.rounds.length,
      seats: seats.map(e => this.seatOf(state, e, me, reveal)),
      rounds: state.rounds.slice(first, last).map((r, i) => {
        const span = width >> (i + 1), offset = base >> (i + 1 + first)
        return { round: first + i, opens: r.opens, matches: r.matches.slice(offset, offset + span).map(m => ({
          a: position(m.seats[0]), b: position(m.seats[1]), ...(m.result ? { winner: position(m.result.winner) } : {}), ...(m.room && !m.result ? { live: true } : {}) })) }
      }) }
    if (me >= 0) {
      const found = this.mine(state, digest!)
      if (found) {
        const { match, seat, round: r } = found, other = match.seats[1 - seat]
        const r0 = state.rounds.indexOf(r)
        view.match = { round: r0, final: r0 === state.rounds.length - 1, opens: r.opens, closes: r.closes, seat,
          opponent: this.seatOf(state, other, me, reveal), hours: playableHours(r.opens, r.closes, now), mine: match.hours[seat],
          common: match.hours[0].filter(h => match.hours[1].includes(h) && h >= now - NO_SHOW_MS), confirmed: match.confirmed,
          ...(this.proposal(match, now) !== undefined ? { proposed: this.proposal(match, now) } : {}),
          ...(match.agreed !== undefined ? { agreed: match.agreed } : {}), ...(match.room ? { room: match.room } : {}) }
      } else {
        // Out of the cup, or waiting: the last decided match.
        const last = state.rounds.flatMap((r, i) => r.matches.map(m => ({ m, i }))).filter(x => x.m.seats.includes(me) && x.m.result).at(-1)
        if (last) {
          const seat = last.m.seats.indexOf(me) as 0 | 1
          view.match = { round: last.i, final: last.i === state.rounds.length - 1, opens: state.rounds[last.i].opens, closes: state.rounds[last.i].closes,
            seat, opponent: this.seatOf(state, last.m.seats[1 - seat], me, reveal), hours: [], mine: [], common: [], confirmed: last.m.confirmed,
            result: { won: last.m.result!.winner === me, reason: last.m.result!.reason }, out: last.m.result!.winner !== me }
        }
      }
    }
    return view
  }
}
