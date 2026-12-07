import { createHash, randomBytes, randomInt } from 'node:crypto'
import type { DatabaseSync } from 'node:sqlite'
import { MatchError, readProfile, type Profile } from './matchmaking'
import { RoomError, type RoomOptions } from './rooms'

/** How a private tournament is played: straight knockout, or groups (everyone plays everyone) then a playoff. */
export type Format = 'knockout' | 'groups'
export type Match = {
  id: string
  stage: 'group' | 'knockout'
  /** The group of a group match. */
  group?: number
  /** Knockout round from the first (0); for group matches, always 0. */
  round: number
  /** Entrants by index; null while a knockout seat waits for an earlier match. */
  seats: [number | null, number | null]
  /** Knockout matches whose winners fill the two seats. */
  feeds?: [string, string]
  room?: string
  /** The winner (an entrant index), or null for a drawn group match. */
  result?: { winner: number | null }
  /** A knockout seat with no opponent: the other entrant goes through without playing. */
  bye?: boolean
  /** Drawn knockout rounds replayed in a new room. */
  replays?: number
  /** A match between two bots is decided by the server at this time, without a room. */
  due?: number
}
/** A bot's seat digest starts with this; it never sends requests of its own. */
export const BOT = 'bot:'
export const isBot = (digest: string) => digest.startsWith(BOT)
export type Entrant = { digest: string; profile: Profile; rating?: number }
export type State = {
  id: string; size: 4 | 8 | 16; format: Format; status: 'lobby' | 'running' | 'done'
  entrants: Entrant[]; matches: Match[]; groups?: number[][]; champion?: number; revision: number
  /** A scheduled public event: drawn by the server, nobody joins or starts it by hand. */
  event?: string
  /** An event's table settings (turn clock, bots' level), passed to every room it opens. */
  play?: RoomOptions
}
export type Standing = { entrant: number; played: number; won: number; drawn: number; lost: number; points: number }
/** What every client sees: names only, never another player's credential. */
export type TournamentView = Omit<State, 'entrants'> & {
  entrants: Profile[]; you?: number; host: number; standings?: Standing[][]; yourRoom?: string
  /** Entrants played by the server (a scheduled event's filled seats). */
  bots?: number[]
}

const LIFETIME = 12 * 60 * 60_000
const MAX_TOURNAMENTS = 200
const valid = (id: string) => /^[a-f0-9]{32}$/.test(id)
const digestOf = (token: string) => {
  if (!/^[a-f0-9]{64}$/.test(token)) throw new RoomError(401, 'Invalid tournament request')
  return createHash('sha256').update(token).digest('hex')
}
function shuffled<T>(items: T[]) {
  const list = [...items]
  for (let i = list.length - 1; i > 0; i--) { const j = randomInt(i + 1); [list[i], list[j]] = [list[j], list[i]] }
  return list
}

/** Points in a group: three for a win, one for a draw. Ties go to more wins, then to the head-to-head result, then the draw order. */
export function standings(state: Pick<State, 'groups' | 'matches'>): Standing[][] {
  return (state.groups ?? []).map((group, g) => {
    const rows = new Map(group.map(entrant => [entrant, { entrant, played: 0, won: 0, drawn: 0, lost: 0, points: 0 }]))
    for (const match of state.matches) {
      if (match.stage !== 'group' || match.group !== g || !match.result) continue
      for (const seat of match.seats) {
        const row = rows.get(seat!)!
        row.played++
        if (match.result.winner === null) { row.drawn++; row.points++ }
        else if (match.result.winner === seat) { row.won++; row.points += 3 }
        else row.lost++
      }
    }
    const beat = (a: number, b: number) => state.matches.some(m => m.stage === 'group' && m.result?.winner === a && m.seats.includes(b))
    return [...rows.values()].sort((a, b) => b.points - a.points || b.won - a.won ||
      (beat(a.entrant, b.entrant) ? -1 : beat(b.entrant, a.entrant) ? 1 : 0) || group.indexOf(a.entrant) - group.indexOf(b.entrant))
  })
}

/**
 * Private tournaments by invitation. They count for nothing beyond the tournament. The host opens one,
 * friends join through its link, and the host starts it. Each match is one round in a room of its own,
 * opened as soon as both of its players are free; results come back from the rooms.
 */
export class Tournaments {
  onChange?: (id: string) => void
  /** An event's tournament was saved (the server mirrors it so a restart does not lose the event). */
  onSave?: (state: State) => void
  /** A tournament crowned its champion (once per tournament on this server; payments are idempotent anyway). */
  onDone?: (state: State) => void
  private crowned = new Set<string>()
  constructor(private db: DatabaseSync, private open: (seats: [string, string], profiles: [Profile, Profile], tournament: string, options?: RoomOptions) => string) {
    db.exec('CREATE TABLE IF NOT EXISTS tournaments (id TEXT PRIMARY KEY, state TEXT, expires INTEGER)')
  }
  sweep() { this.db.prepare('DELETE FROM tournaments WHERE expires<=?').run(Date.now()) }
  private load(id: string): State {
    if (!valid(id)) throw new RoomError(400, 'Invalid tournament request')
    const row = this.db.prepare('SELECT state FROM tournaments WHERE id=? AND expires>?').get(id, Date.now()) as { state: string } | undefined
    if (!row) throw new RoomError(404, 'Tournament expired')
    return JSON.parse(row.state) as State
  }
  private save(state: State) {
    state.revision++
    this.db.prepare('UPDATE tournaments SET state=?,expires=? WHERE id=?').run(JSON.stringify(state), Date.now() + LIFETIME, state.id)
    if (state.event) this.onSave?.(state)
    if (state.status === 'done' && state.champion !== undefined && !this.crowned.has(state.id)) { this.crowned.add(state.id); this.onDone?.(state) }
    this.onChange?.(state.id)
  }
  private profile(input: unknown, digest: string) {
    try { return readProfile(input, digest)! } catch (error) {
      throw error instanceof MatchError ? new RoomError(error.status, error.message) : error
    }
  }
  create(token: string, body: Record<string, unknown>) {
    const digest = digestOf(token)
    const size = body.size === 8 ? 8 : 4
    const format: Format = body.format === 'groups' ? 'groups' : 'knockout'
    this.sweep()
    if (Number(this.db.prepare('SELECT COUNT(*) AS n FROM tournaments').get()?.n) >= MAX_TOURNAMENTS) throw new RoomError(503, 'Tournaments are busy')
    const id = randomBytes(16).toString('hex')
    const state: State = { id, size, format, status: 'lobby', entrants: [{ digest, profile: this.profile(body.profile, digest) }], matches: [], revision: 0 }
    this.db.prepare('INSERT INTO tournaments(id,state,expires) VALUES (?,?,?)').run(id, JSON.stringify(state), Date.now() + LIFETIME)
    return this.view(state, digest)
  }
  /** Joining twice is harmless; a full or started tournament takes no one new. */
  /**
   * A scheduled event's tournament, already drawn: `groups` lists entrant indexes, and it starts at once.
   * Bots are entrants whose digest starts with BOT.
   */
  createEvent(event: string, entrants: Entrant[], groups: number[][], now = Date.now(), play?: RoomOptions) {
    const id = randomBytes(16).toString('hex')
    const state: State = { id, size: entrants.length as 8 | 16, format: 'groups', status: 'running', entrants, matches: [], groups, revision: 0, event, ...(play ? { play } : {}) }
    // Each group plays round by round (1–4 and 2–3, then 1–3 and 2–4, then 1–2 and 3–4), so nobody waits a whole group.
    const rounds = [[0, 3], [1, 2], [0, 2], [1, 3], [0, 1], [2, 3]]
    for (const pair of rounds) groups.forEach((group, g) => {
      const [a, b] = pair.map(i => group[i])
      if (a !== undefined && b !== undefined) state.matches.push({ id: 'g' + g + '-' + state.matches.length, stage: 'group', group: g, round: 0, seats: [a, b] })
    })
    this.db.prepare('INSERT INTO tournaments(id,state,expires) VALUES (?,?,?)').run(id, JSON.stringify(state), Date.now() + LIFETIME)
    this.advance(state, now)
    this.save(state)
    return id
  }
  /** Decides the bot-against-bot matches that are due, by rating with a chance of an upset (and of a draw in a group). */
  tick(id: string, now = Date.now(), random = Math.random) {
    let state: State
    try { state = this.load(id) } catch { return }
    if (state.status !== 'running') return
    const due = state.matches.filter(m => m.due !== undefined && m.due <= now && !m.result)
    if (!due.length) return
    for (const match of due) {
      const [a, b] = match.seats as [number, number]
      const expected = 1 / (1 + 10 ** (((state.entrants[b].rating ?? 1300) - (state.entrants[a].rating ?? 1300)) / 400))
      const roll = random()
      match.result = { winner: match.stage === 'group' && roll < 0.12 ? null : random() < expected ? a : b }
      match.due = undefined
    }
    this.advance(state, now)
    this.save(state)
  }
  join(id: string, token: string, body: Record<string, unknown>) {
    const digest = digestOf(token), state = this.load(id)
    if (!state.entrants.some(e => e.digest === digest)) {
      if (state.status !== 'lobby' || state.event) throw new RoomError(409, 'The tournament has started')
      if (state.entrants.length >= state.size) throw new RoomError(409, 'The tournament is full')
      state.entrants.push({ digest, profile: this.profile(body.profile, digest) })
      this.save(state)
    }
    return this.view(state, digest)
  }
  /** A player who joined may leave before the start; the host cannot (the tournament would lose its organizer). */
  leave(id: string, token: string) {
    const digest = digestOf(token), state = this.load(id)
    const index = state.entrants.findIndex(e => e.digest === digest)
    if (index > 0 && state.status === 'lobby') { state.entrants.splice(index, 1); this.save(state) }
    return this.view(state, digest)
  }
  start(id: string, token: string) {
    const digest = digestOf(token), state = this.load(id)
    if (state.entrants[0].digest !== digest) throw new RoomError(403, 'Only the organizer can start')
    if (state.status !== 'lobby') return this.view(state, digest)
    const players = state.entrants.length
    if (players < (state.format === 'groups' ? 3 : 2)) throw new RoomError(409, 'Waiting for more players')
    const order = shuffled(state.entrants.map((_, i) => i))
    if (state.format === 'groups') {
      // Up to five players play one group; more play two, and the top two of each go to the playoff.
      const count = players <= 5 ? 1 : 2
      state.groups = Array.from({ length: count }, (_, g) => order.filter((_, i) => i % count === g))
      state.groups.forEach((group, g) => group.forEach((a, i) => group.slice(i + 1).forEach(b =>
        state.matches.push({ id: 'g' + g + '-' + state.matches.length, stage: 'group', group: g, round: 0, seats: [a, b] }))))
    } else this.bracket(state, order)
    state.status = 'running'
    this.advance(state)
    this.save(state)
    return this.view(state, digest)
  }
  /** A knockout bracket for these entrants, in this order; byes go to the first seeds so two byes never meet. */
  private bracket(state: State, order: number[]) {
    const size = 2 ** Math.ceil(Math.log2(order.length))
    const slots: (number | null)[] = [...order, ...Array(size - order.length).fill(null)]
    let previous: Match[] = []
    for (let round = 0, count = size / 2; count >= 1; round++, count /= 2) {
      const matches: Match[] = Array.from({ length: count }, (_, k) => round === 0
        ? { id: 'k0-' + k, stage: 'knockout', round, seats: [slots[k], slots[size - 1 - k]] }
        : { id: 'k' + round + '-' + k, stage: 'knockout', round, seats: [null, null], feeds: [previous[2 * k].id, previous[2 * k + 1].id] })
      state.matches.push(...matches)
      previous = matches
    }
    for (const match of state.matches) if (match.round === 0 && match.seats.includes(null)) {
      match.bye = true
      match.result = { winner: match.seats[0] ?? match.seats[1] }
    }
  }
  /** Fills seats from finished matches, builds the playoff after the groups, opens rooms for free players, and crowns the champion. */
  private advance(state: State, now = Date.now()) {
    for (let changed = true; changed;) {
      changed = false
      for (const match of state.matches) {
        if (!match.feeds || match.result) continue
        match.feeds.forEach((feed, seat) => {
          const winner = state.matches.find(m => m.id === feed)?.result?.winner
          if (winner !== undefined && winner !== null && match.seats[seat] === null) { match.seats[seat] = winner; changed = true }
        })
      }
    }
    const groupsDone = state.groups && state.matches.every(m => m.stage !== 'group' || m.result)
    if (groupsDone && !state.matches.some(m => m.stage === 'knockout')) {
      const table = standings(state)
      if (table.length === 1) state.matches.push({ id: 'k0-0', stage: 'knockout', round: 0, seats: [table[0][0].entrant, table[0][1].entrant] })
      else if (table.length === 4) {
        // Four groups: quarterfinals A1–B2, B1–A2, C1–D2, D1–C2; group winners of A and B meet only in the final.
        const q = (id: string, x: number, y: number): Match => ({ id, stage: 'knockout', round: 0, seats: [table[x][0].entrant, table[y][1].entrant] })
        state.matches.push(q('k0-0', 0, 1), q('k0-1', 1, 0), q('k0-2', 2, 3), q('k0-3', 3, 2),
          { id: 'k1-0', stage: 'knockout', round: 1, seats: [null, null], feeds: ['k0-0', 'k0-2'] },
          { id: 'k1-1', stage: 'knockout', round: 1, seats: [null, null], feeds: ['k0-1', 'k0-3'] },
          { id: 'k2-0', stage: 'knockout', round: 2, seats: [null, null], feeds: ['k1-0', 'k1-1'] })
      } else {
        state.matches.push({ id: 'k0-0', stage: 'knockout', round: 0, seats: [table[0][0].entrant, table[1][1]?.entrant ?? null] },
          { id: 'k0-1', stage: 'knockout', round: 0, seats: [table[1][0].entrant, table[0][1]?.entrant ?? null] },
          { id: 'k1-0', stage: 'knockout', round: 1, seats: [null, null], feeds: ['k0-0', 'k0-1'] })
      }
    }
    const final = state.matches.filter(m => m.stage === 'knockout').at(-1)
    if (final?.result && final.result.winner !== null) { state.champion = final.result.winner; state.status = 'done'; return }
    // One match at a time per player, in order: a group plays its rounds, a bracket its rounds.
    const busy = new Set(state.matches.filter(m => (m.room || m.due !== undefined) && !m.result).flatMap(m => m.seats))
    for (const match of state.matches) {
      const [a, b] = match.seats
      if (match.result || match.room || match.due !== undefined || a === null || b === null || busy.has(a) || busy.has(b)) continue
      if (isBot(state.entrants[a].digest) && isBot(state.entrants[b].digest)) {
        // Two bots play out of sight; the result arrives after about the length of a short game.
        match.due = now + 25_000 + randomInt(35_000)
        busy.add(a).add(b)
        continue
      }
      match.room = this.open([state.entrants[a].digest, state.entrants[b].digest], [state.entrants[a].profile, state.entrants[b].profile], state.id, state.play)
      busy.add(a).add(b)
    }
  }
  /** A round in a tournament room ended (a win, a draw, or a player who left). */
  finished(id: string, room: string, end: { kind: 'win'; player: 0 | 1 } | { kind: 'draw' }) {
    let state: State
    try { state = this.load(id) } catch { return }
    if (state.status !== 'running') return
    const match = state.matches.find(m => m.room === room && !m.result)
    if (!match) return
    if (end.kind === 'draw' && match.stage === 'knockout') {
      // A knockout match needs a winner: the drawn round is replayed in a new room.
      match.replays = (match.replays ?? 0) + 1
      match.room = undefined
    } else match.result = { winner: end.kind === 'win' ? match.seats[end.player] : null }
    this.advance(state)
    this.save(state)
  }
  /**
   * Brings back an event's tournament after a restart wiped the local copy. Matches whose rooms were lost
   * start again in new rooms; bot matches keep their time.
   */
  restore(saved: State) {
    if (this.db.prepare('SELECT 1 AS n FROM tournaments WHERE id=?').get(saved.id)) return false
    const state: State = { ...saved, matches: saved.matches.map(m => m.room && !m.result ? { ...m, room: undefined } : m) }
    this.db.prepare('INSERT INTO tournaments(id,state,expires) VALUES (?,?,?)').run(state.id, JSON.stringify(state), Date.now() + LIFETIME)
    if (state.status === 'running') this.advance(state)
    this.save(state)
    return true
  }
  /**
   * The owner settles a match: a bot match or a match still waiting is decided here; a match in a room is
   * returned so the room ends its round (and reports back through `finished`).
   */
  decide(id: string, matchId: string, seat: 0 | 1 | 'draw'): { room?: string } {
    const state = this.load(id)
    const match = state.matches.find(m => m.id === matchId)
    if (!match || match.result || state.status !== 'running') throw new RoomError(409, 'The match is not in play')
    if (match.seats.includes(null)) throw new RoomError(409, 'The match has no players yet')
    if (seat === 'draw' && match.stage === 'knockout') throw new RoomError(400, 'A playoff match needs a winner')
    if (match.room) return { room: match.room }
    match.result = { winner: seat === 'draw' ? null : match.seats[seat] }
    match.due = undefined
    this.advance(state)
    this.save(state)
    return {}
  }
  /** A bot takes over an entrant's place for the rest of the event; returns the seat's old and new credentials and the open rooms. */
  substitute(id: string, entrant: number) {
    const state = this.load(id)
    const player = state.entrants[entrant]
    if (!player || state.status !== 'running') throw new RoomError(409, 'The event is not in play')
    if (isBot(player.digest)) throw new RoomError(409, 'Already a bot')
    const from = player.digest, to = BOT + (state.event ?? state.id) + ':s' + entrant
    player.digest = to
    const rooms = state.matches.filter(m => m.room && !m.result && m.seats.includes(entrant)).map(m => m.room!)
    this.save(state)
    return { from, to, rooms }
  }
  /** Ends a running tournament now: the entrant with the most points (wins 3, draws 1), then the higher rating, is champion. */
  endNow(id: string) {
    const state = this.load(id)
    if (state.status !== 'running') throw new RoomError(409, 'The event is not in play')
    const points = state.entrants.map((_, i) => state.matches.reduce((sum, m) => !m.result || !m.seats.includes(i) || m.bye ? sum
      : m.result.winner === i ? sum + 3 : m.result.winner === null ? sum + 1 : sum, 0))
    const order = state.entrants.map((e, i) => i).sort((a, b) => points[b] - points[a] || (state.entrants[b].rating ?? 0) - (state.entrants[a].rating ?? 0))
    state.champion = order[0]
    state.status = 'done'
    for (const match of state.matches) match.due = undefined
    this.save(state)
    return order[0]
  }
  /** Whether a tournament belongs to a scheduled event (for the statistics). */
  isEvent(id: string) { try { return !!this.load(id).event } catch { return false } }
  /** The champion's device identity, for the owner's player card. */
  championOf(id: string) { try { const state = this.load(id); return state.champion === undefined ? undefined : state.entrants[state.champion].digest } catch { return undefined } }
  /** The open rooms of a tournament (to settle them when the event ends early). */
  openRooms(id: string) { return this.load(id).matches.filter(m => m.room && !m.result).map(m => m.room!) }
  /** The tournament as a given player sees it, for a scheduled event's page. */
  viewOf(id: string, digest?: string) { return this.view(this.load(id), digest) }
  get(id: string, token: string | undefined, since: number): TournamentView | { revision: number } {
    const state = this.load(id)
    if (since === state.revision) return { revision: state.revision }
    return this.view(state, token && /^[a-f0-9]{64}$/.test(token) ? digestOf(token) : undefined)
  }
  private view(state: State, digest?: string): TournamentView {
    const you = state.entrants.findIndex(e => e.digest === digest)
    const yourRoom = you < 0 ? undefined : state.matches.find(m => m.room && !m.result && m.seats.includes(you))?.room
    const bots = state.entrants.flatMap((e, i) => isBot(e.digest) ? [i] : [])
    return { ...state, entrants: state.entrants.map(e => e.profile), host: 0, you: you < 0 ? undefined : you, yourRoom,
      standings: state.groups ? standings(state) : undefined, ...(bots.length ? { bots } : {}) }
  }
}
