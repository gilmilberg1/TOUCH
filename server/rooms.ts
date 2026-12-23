import { onlineClosed } from '../src/rest'
import { createHash, randomBytes, randomInt } from 'node:crypto'
import { DatabaseSync } from 'node:sqlite'
import { chooseAction, type AiDifficulty } from '../src/ai'
import { awaitingTurn, createGame, publicPosition, skipTurn, type GameState, type Player } from '../src/engine'
import { Session, type Screen } from '../src/ui/session'
import { isCommand } from './command'
import { MatchError, Matchmaking, readProfile, type Profile } from './matchmaking'
import type { RatingChange, Tier } from './ratings'
import { isBot } from './tournaments'
/** A seated player's rating as the table shows it (tier null while still provisional). */
export type Seat = { rating: number; tier: Tier | null }

type Pair<T> = [T, T]
/**
 * The turn clock of an online table: when the current turn started (`turn` names it), and how many turns
 * in a row each player let run out. It runs only until the active player's first action of the turn.
 */
type Clock = { turn: string; at: number; missed: Pair<number> }
type Snapshot = { state: GameState; interruption?: GameState; clock?: Clock }
/** Turns in a row a player may let run out; the next one loses the round. */
export const MISSED_TURNS = 3
/**
 * How long a bot waits before its next action, paced like a person rather than a metronome: a longer, uneven look
 * at the table when its turn starts, uneven gaps between moves, an occasional hesitation, and a quicker hand once
 * half the turn clock is gone, so it never runs out of time.
 */
export function botWait(fresh: boolean, elapsed: number, turnMs: number, pause: { turn: [number, number]; step: number }, random: () => number) {
  const [low, high] = pause.turn
  if (fresh) {
    // Now and then a longer think before the first move.
    const think = low + random() * (high - low)
    return Math.round(random() < 0.15 ? think + random() * (high - low) : think)
  }
  if (elapsed > turnMs / 2) return Math.round(pause.step * (0.4 + random() * 0.3))
  const gap = pause.step * (0.7 + random() * 1.2)
  // About one move in eight gets a pause, as if weighing another option.
  return Math.round(random() < 0.12 ? gap + pause.step * (1.5 + random() * 2) : gap)
}

/** An event table's own settings: its turn clock and its bots' level. */
export type RoomOptions = { turnMs?: number; level?: AiDifficulty }
/** Rounds won by each seat at this table, and drawn rounds. */
export type Score = { wins: Pair<number>; draws: number }
/** A room answer. A long poll whose revision did not change carries only `revision`. */
export type RoomReply = {
  revision: number; self?: Player; view?: Screen | null; message?: string; players?: (Profile | null)[]
  round?: number; score?: Score; rematch?: Pair<boolean>; departed?: Pair<boolean>
  /** The private tournament this table's match belongs to (one round, no rematch). */
  tournament?: string
  /** A seat at this table is a bot filling an event. */
  bot?: boolean
  /** A table found through "Find a player": its rounds change both players' ratings. */
  rated?: boolean
  /** Both players' ratings after the current round, once recorded (host first). */
  rating?: [RatingChange, RatingChange]
  /** While the active player has not acted yet: the time left to start the turn, and turns each player let run out in a row. */
  turnClock?: { remaining: number; missed: Pair<number> }
  /** Both players' current ratings at a rated table (host first), once read. */
  standings?: [Seat, Seat]
}
type Row = {
  id?: string
  host: string; guest: string | null; revision: number; snapshot: string | null; message: string; hostSeen: number; guestSeen: number
  winner: Player | null; hostProfile: string | null; guestProfile: string | null
  round: number | null; score: string | null; rematch: string | null; departed: string | null
  tournament?: string | null
  /** Per-table settings of an event match: the turn clock and the bots' level. */
  options?: string | null
  public?: number | null
  rating?: string | null
}
/** Where a finished round goes: a tournament records the result, a rated table the players' ratings. */
export type RoundInfo = { tournament?: string; rated: boolean; seats: [string, string]; profiles: [Profile | null, Profile | null]; round: number }
const GRACE = 90_000
const MAX_ROOMS = 1_000
export class RoomError extends Error {
  constructor(readonly status: number, message: string) { super(message) }
}
export class Rooms {
  onRevision?: (id:string)=>void
  /** A round ended at a table (by its last move, or because a player left); tournaments and ratings record it. */
  onRoundEnd?: (id:string, info:RoundInfo, end:{kind:'win';player:Player}|{kind:'draw'})=>void
  /** A rated table opened; the server looks up both players' ratings and passes them to `seated`. */
  onRatedOpen?: (id:string, seats:[string,string])=>void
  /** Any table's round ended (statistics). */
  onGameEnd?: (game:{room:string;round:number;seats:[string,string];winner?:Player;tournament?:string;rated:boolean;bot:boolean;draw:boolean})=>void
  /** Both players' current ratings at rated tables (host first), kept in memory for a day. */
  private seats = new Map<string,{at:number;value:[Seat,Seat]}>()
  /** How long a player has to start a turn at an online table. */
  turnMs = Number(process.env.TOUCH_TURN_MS) || 60_000
  /** Each table's turn deadline (Infinity while no clock runs) and missed turns, kept in step with its snapshot. */
  private clocks = new Map<string,{deadline:number;missed:Pair<number>}>()
  /** Tables with their own settings (event matches), read back from the table after a restart. */
  private settings = new Map<string,RoomOptions>()
  private optionsOf(id:string):RoomOptions {
    let options=this.settings.get(id)
    if (!options) {
      const row=this.db.prepare('SELECT options FROM rooms WHERE id=?').get(id) as {options:string|null}|undefined
      options=row?.options ? JSON.parse(row.options) as RoomOptions : {}
      this.settings.set(id,options)
    }
    return options
  }
  private turnOf(id:string) { return this.optionsOf(id).turnMs ?? this.turnMs }
  /** Restarts or keeps the turn clock for a new snapshot; `acted` is the player whose command produced it. */
  private stamp(id:string, snap:Snapshot, previous:Clock|undefined, now:number, acted?:Player): Snapshot {
    const missed:Pair<number>=previous ? [...previous.missed] as Pair<number> : [0,0]
    if (acted!==undefined) missed[acted]=0
    if (snap.interruption || !awaitingTurn(snap.state)) {
      this.clocks.set(id,{deadline:Infinity,missed})
      return {...snap,clock:{turn:'',at:now,missed}}
    }
    const turn=snap.state.turnStart+':'+snap.state.position.active
    const at=previous?.turn===turn ? previous.at : now
    this.clocks.set(id,{deadline:at+this.turnOf(id),missed})
    return {...snap,clock:{turn,at,missed}}
  }
  private dealt(id:string, now:number) { return JSON.stringify(this.stamp(id,{state:this.deal()},undefined,now)) }
  /** The active player let the turn run out: the turn passes, or after too many in a row the opponent wins. */
  private expire(id:string, now:number) {
    this.flush(id)
    this.presence.delete(id)
    const row=this.db.prepare('SELECT * FROM rooms WHERE id=? AND expires>?').get(id,now) as Row|undefined
    if (!row?.snapshot || !row.guest || row.winner!==null) { this.clocks.delete(id); return }
    const snap=JSON.parse(row.snapshot) as Snapshot
    const clock=this.stamp(id,snap,snap.clock,now).clock!
    if (!clock.turn || now<clock.at+this.turnOf(id)) return
    const state=snap.state
    const player=state.position.active
    const missed:Pair<number>=[...clock.missed] as Pair<number>
    missed[player]++
    const next:GameState=missed[player]>=MISSED_TURNS ? {...state,end:{kind:'win',player:player?0:1}} : skipTurn(state)
    const saved=this.stamp(id,{state:next},{...clock,missed},now)
    const score:Score=row.score ? JSON.parse(row.score) : {wins:[0,0],draws:0}
    const end=next.end
    if (end) {
      if (end.kind==='win') score.wins[end.player]++
      else score.draws++
    }
    row.snapshot=JSON.stringify(saved)
    row.message=missed[player]>=MISSED_TURNS ? 'Three turns ran out in a row: technical win' : 'Time ran out: the turn passed'
    row.revision++
    this.db.prepare('UPDATE rooms SET revision=?,snapshot=?,message=?,score=? WHERE id=?').run(row.revision,row.snapshot,row.message,JSON.stringify(score),id)
    this.onRevision?.(id)
    if (end) this.roundEnd(id,row,end.kind==='win' ? {kind:'win',player:end.player} : {kind:'draw'})
    else this.wakeBot(id,row,true)
  }
  /** How long a bot waits before its first action of a turn, and between actions (see botWait). */
  botPause = { turn: [2200, 4800] as [number, number], step: 1100 }
  private bots = new Map<string, ReturnType<typeof setTimeout>>()
  /** When each bot's current turn began, so its pace can quicken before the turn clock runs out. */
  private botTurns = new Map<string, number>()
  private lastBotCheck = 0
  /** Plans the bot's next action at a table where a bot holds a seat. */
  private wakeBot(id: string, row: Pick<Row, 'host' | 'guest' | 'snapshot' | 'winner'>, fresh: boolean) {
    const seat: Player | undefined = isBot(row.host) ? 0 : row.guest && isBot(row.guest) ? 1 : undefined
    if (seat === undefined || !row.snapshot || row.winner !== null || this.bots.has(id)) return
    const { state } = JSON.parse(row.snapshot) as Snapshot
    if (state.end || state.proof || state.position.active !== seat) return
    const now = Date.now()
    if (fresh || !this.botTurns.has(id)) this.botTurns.set(id, now)
    const wait = botWait(fresh, now - this.botTurns.get(id)!, this.turnOf(id), this.botPause, () => randomInt(1_000_000) / 1_000_000)
    const timer = setTimeout(() => { this.bots.delete(id); this.botAct(id, seat) }, wait)
    timer.unref?.()
    this.bots.set(id, timer)
  }
  /** One action by the bot in `seat`, chosen from the public cards like a player would see them, at Hard level. */
  private botAct(id: string, seat: Player) {
    this.flush(id)
    this.presence.delete(id)
    const now = Date.now()
    const row = this.db.prepare('SELECT * FROM rooms WHERE id=? AND expires>?').get(id, now) as Row | undefined
    if (!row?.snapshot || row.winner !== null) return
    const snap = JSON.parse(row.snapshot) as Snapshot
    const state = snap.state
    if (state.end || state.proof || state.position.active !== seat) return
    const session = new Session(state, 'local', snap.interruption)
    const choice = chooseAction(publicPosition(state.position), this.optionsOf(id).level ?? 'hard', { budget: 20_000, seed: row.revision })
    const reply = session.execute({ kind: 'play', action: choice.action }, 20_000)
    const next = session.checkpoint()
    if (next.state === state) return
    const score: Score = row.score ? JSON.parse(row.score) : { wins: [0, 0], draws: 0 }
    const end = next.state.end
    if (end) {
      if (end.kind === 'win') score.wins[end.player]++
      else score.draws++
    }
    const turnEnded = next.state.position.active !== seat
    if (turnEnded || end) this.botTurns.delete(id)
    row.snapshot = JSON.stringify(this.stamp(id, next, snap.clock, now, seat))
    row.message = reply.message
    row.revision++
    // The bot is always at the table: its acting keeps the room alive.
    this.db.prepare('UPDATE rooms SET revision=?,snapshot=?,message=?,score=?,expires=max(expires,?) WHERE id=?')
      .run(row.revision, row.snapshot, row.message, JSON.stringify(score), now + GRACE, id)
    this.onRevision?.(id)
    if (end) this.roundEnd(id, row, end.kind === 'win' ? { kind: 'win', player: end.player } : { kind: 'draw' })
    else this.wakeBot(id, row, turnEnded)
  }
  private matchmaking: Matchmaking
  // Single-process room ownership. Cache only seat credentials (hashed), revision and presence.
  private presence = new Map<string, Pick<Row,'host'|'guest'|'revision'|'hostSeen'|'guestSeen'> & {dirty:boolean}>()
  private lastFlush = Date.now()
  private flush(id:string) {
    const p=this.presence.get(id)
    if (!p?.dirty) return
    this.db.prepare('UPDATE rooms SET hostSeen=?,guestSeen=?,expires=? WHERE id=?')
      .run(p.hostSeen,p.guestSeen,Math.max(p.hostSeen,p.guestSeen)+GRACE,id)
    p.dirty=false
  }
  constructor(private db: DatabaseSync, private deal = () => createGame(() => randomInt(0x100000000) / 0x100000000)) {
    db.exec("PRAGMA journal_mode=WAL; PRAGMA synchronous=NORMAL; CREATE TABLE IF NOT EXISTS rooms (id TEXT PRIMARY KEY, host TEXT, guest TEXT, revision INTEGER, snapshot TEXT, message TEXT, expires INTEGER); CREATE INDEX IF NOT EXISTS room_expiry ON rooms(expires)")
    const columns=()=>db.prepare('PRAGMA table_info(rooms)').all().map(column=>column.name)
    if (!columns().includes('hostSeen')) {
      db.exec('BEGIN; ALTER TABLE rooms ADD COLUMN hostSeen INTEGER; ALTER TABLE rooms ADD COLUMN guestSeen INTEGER; ALTER TABLE rooms ADD COLUMN winner INTEGER')
      const now=Date.now()
      db.prepare('UPDATE rooms SET hostSeen=?,guestSeen=?,expires=min(expires,?)').run(now,now,now+GRACE)
      db.exec('COMMIT')
    }
    if (!columns().includes('hostProfile')) db.exec('ALTER TABLE rooms ADD COLUMN hostProfile TEXT; ALTER TABLE rooms ADD COLUMN guestProfile TEXT')
    if (!columns().includes('round')) db.exec('ALTER TABLE rooms ADD COLUMN round INTEGER; ALTER TABLE rooms ADD COLUMN score TEXT; ALTER TABLE rooms ADD COLUMN rematch TEXT; ALTER TABLE rooms ADD COLUMN departed TEXT')
    // Tables dealt through "Find a player" are listed for spectators; a friend's table stays private.
    if (!columns().includes('public')) db.exec('ALTER TABLE rooms ADD COLUMN public INTEGER')
    if (!columns().includes('tournament')) db.exec('ALTER TABLE rooms ADD COLUMN tournament TEXT')
    if (!columns().includes('rating')) db.exec('ALTER TABLE rooms ADD COLUMN rating TEXT')
    if (!columns().includes('options')) db.exec('ALTER TABLE rooms ADD COLUMN options TEXT')
    // The former matchmaking queue lived in the database; it is in memory now.
    db.exec('DROP TRIGGER IF EXISTS cleanup_room_queue; DROP TABLE IF EXISTS matchmaking')
    this.matchmaking = new Matchmaking((seats,profiles)=>this.open(seats,profiles))
  }
  sweep() {
    this.matchmaking.prune()
    const now=Date.now()
    for (const [id,clock] of this.clocks) if (clock.deadline<=now) this.expire(id,now)
    if (Date.now()-this.lastFlush>=5_000) {
      this.db.exec('BEGIN')
      try {
        for (const id of this.presence.keys()) this.flush(id)
        this.db.exec('COMMIT')
      } catch(error) { this.db.exec('ROLLBACK'); throw error }
      this.lastFlush=Date.now()
    }
    for (const [id,p] of this.presence) {
      if (Math.max(p.hostSeen,p.guestSeen)<=Date.now()-GRACE) this.presence.delete(id)
    }
    // A tournament match nobody came back to still needs a result: the player seen last wins, or either one if neither came.
    const lost=this.db.prepare('SELECT * FROM rooms WHERE expires<=? AND tournament IS NOT NULL AND winner IS NULL AND guest IS NOT NULL').all(Date.now()) as Row[]
    for (const row of lost) {
      const saved=row.snapshot ? (JSON.parse(row.snapshot) as Snapshot).state : undefined
      if (saved?.end) continue
      const winner:Player=Math.abs(row.hostSeen-row.guestSeen)>5_000 ? (row.hostSeen>row.guestSeen ? 0 : 1) : randomInt(2) as Player
      this.db.prepare('UPDATE rooms SET winner=? WHERE id=?').run(winner,row.id!)
      this.clocks.delete(row.id!)
      this.roundEnd(row.id!,row,{kind:'win',player:winner})
    }
    // Bots pick up their tables again after a restart.
    if (now-this.lastBotCheck>=5_000) {
      this.lastBotCheck=now
      const seated=this.db.prepare("SELECT id,host,guest,snapshot,winner FROM rooms WHERE winner IS NULL AND expires>? AND (host LIKE 'bot:%' OR guest LIKE 'bot:%')").all(now) as (Pick<Row,'host'|'guest'|'snapshot'|'winner'>&{id:string})[]
      for (const row of seated) this.wakeBot(row.id,row,true)
    }
    this.db.prepare('DELETE FROM rooms WHERE expires<=?').run(Date.now())
    const live=this.db.prepare('SELECT 1 AS n FROM rooms WHERE id=?')
    for (const [id,clock] of this.clocks) if (!Number.isFinite(clock.deadline) && !live.get(id)) this.clocks.delete(id)
  }
  /** The live tables, row by row, to keep through a restart (the free server's disk is wiped on every deploy). */
  saveLive(): Record<string, unknown>[] {
    return this.db.prepare('SELECT * FROM rooms WHERE expires>?').all(Date.now()) as Record<string, unknown>[]
  }
  /** Puts saved tables back after a restart; a table that exists already or has expired is skipped. */
  restoreLive(rows: Record<string, unknown>[]) {
    const columns = new Set((this.db.prepare('PRAGMA table_info(rooms)').all() as { name: string }[]).map(c => c.name))
    let restored = 0
    for (const row of rows) {
      if (typeof row.id !== 'string' || !(Number(row.expires) > Date.now())) continue
      const keys = Object.keys(row).filter(k => columns.has(k))
      const result = this.db.prepare(`INSERT OR IGNORE INTO rooms(${keys.join(',')}) VALUES (${keys.map(() => '?').join(',')})`)
        .run(...keys.map(k => row[k] as string | number | null))
      restored += Number(result.changes)
    }
    return restored
  }
  match(token: string, input:Record<string,unknown>={}) {
    try { return this.matchmaking.handle(token,input) } catch (error) {
      if (error instanceof MatchError) throw new RoomError(error.status,error.message)
      throw error
    }
  }
  /** Opens a dealt room for two matched players (seat digests), host first; a tournament's match room is not listed as a live game. */
  open(seats:[string,string],profiles:[Profile,Profile],tournament?:string,options?:RoomOptions) {
    const now=Date.now()
    this.db.prepare('DELETE FROM rooms WHERE expires<=?').run(now)
    if (Number(this.db.prepare('SELECT COUNT(*) AS n FROM rooms').get()?.n) >= MAX_ROOMS) throw new RoomError(503,'Rooms are busy')
    const id=randomBytes(16).toString('hex')
    if (options) this.settings.set(id,options)
    this.db.prepare("INSERT INTO rooms(id,host,guest,revision,snapshot,message,expires,hostSeen,guestSeen,hostProfile,guestProfile,round,public,tournament,options) VALUES (?,?,?,1,?,'',?,?,?,?,?,1,?,?,?)")
      .run(id,seats[0],seats[1],this.dealt(id,now),now+GRACE,now,now,JSON.stringify(profiles[0]),JSON.stringify(profiles[1]),tournament ? 0 : 1,tournament ?? null,options ? JSON.stringify(options) : null)
    for (const [room,entry] of this.seats) if (now-entry.at>86_400_000) this.seats.delete(room)
    if (!tournament) this.onRatedOpen?.(id,seats)
    const row=this.db.prepare('SELECT host,guest,snapshot,winner FROM rooms WHERE id=?').get(id) as Pick<Row,'host'|'guest'|'snapshot'|'winner'>
    this.wakeBot(id,row,true)
    return id
  }
  /** Shows both players their new ratings once a rated round is recorded, if the table is still on that round. */
  rated(id:string, round:number, change:[RatingChange,RatingChange]) {
    this.flush(id)
    this.presence.delete(id)
    const row=this.db.prepare('SELECT revision,round FROM rooms WHERE id=? AND expires>?').get(id,Date.now()) as {revision:number;round:number|null}|undefined
    if (!row || (row.round ?? 1)!==round) return
    this.seats.set(id,{at:Date.now(),value:[{rating:change[0].rating,tier:change[0].tier},{rating:change[1].rating,tier:change[1].tier}]})
    this.db.prepare('UPDATE rooms SET revision=?,rating=? WHERE id=?').run(row.revision+1,JSON.stringify({round,change}),id)
    this.onRevision?.(id)
  }
  /** Shows both players each other's current rating once it is read. */
  seated(id:string, value:[Seat,Seat]) {
    if (this.seats.has(id)) return
    this.seats.set(id,{at:Date.now(),value})
    this.flush(id)
    this.presence.delete(id)
    const row=this.db.prepare('SELECT revision FROM rooms WHERE id=? AND expires>?').get(id,Date.now()) as {revision:number}|undefined
    if (!row) return
    this.db.prepare('UPDATE rooms SET revision=? WHERE id=?').run(row.revision+1,id)
    this.onRevision?.(id)
  }
  /** What an invitation link shows before the friend takes a seat: who is waiting, and whether the seat is free. */
  info(id:string) {
    if (!/^[a-f0-9]{32}$/.test(id)) throw new RoomError(400,'Invalid room request')
    const row=this.db.prepare('SELECT hostProfile,guest FROM rooms WHERE id=? AND expires>?').get(id,Date.now()) as {hostProfile:string|null;guest:string|null}|undefined
    if (!row) throw new RoomError(404,'Room expired')
    return {host:parse(row.hostProfile),open:!row.guest}
  }
  /**
   * What a spectator sees: the same public table both players see (no hidden card), the names and the
   * score, without a seat. Watching keeps no one's seat and does not keep the room alive.
   */
  watch(id:string, since:number): RoomReply {
    if (!/^[a-f0-9]{32}$/.test(id)) throw new RoomError(400,'Invalid room request')
    const row=this.db.prepare('SELECT revision,snapshot,message,hostProfile,guestProfile,round,score,departed FROM rooms WHERE id=? AND expires>?')
      .get(id,Date.now()) as Pick<Row,'revision'|'snapshot'|'message'|'hostProfile'|'guestProfile'|'round'|'score'|'departed'>|undefined
    if (!row) throw new RoomError(404,'Room expired')
    if (since===row.revision) return {revision:row.revision}
    const table={round:row.round ?? 1,score:row.score ? JSON.parse(row.score) as Score : {wins:[0,0],draws:0} as Score,
      departed:row.departed ? JSON.parse(row.departed) as Pair<boolean> : [false,false] as Pair<boolean>,
      players:[parse(row.hostProfile),parse(row.guestProfile)]}
    if (!row.snapshot) return {revision:row.revision,view:null,...table}
    const {state,interruption}=JSON.parse(row.snapshot) as {state:GameState;interruption?:GameState}
    const reply=new Session(state,'local',interruption).view(row.message)
    return {revision:row.revision,view:{...reply.view,history:[]},message:reply.message,...table}
  }
  /** Tables in play from "Find a player", newest first, for the lobby's list of live games. */
  /** The owner ends a table's round: a win for `player`, or a draw. */
  /** Whether each seat has looked at its table since `since` (a cup match checks who came). */
  seenSince(id:string, since:number):[boolean,boolean]|undefined {
    const p=this.presence.get(id) ?? this.db.prepare('SELECT hostSeen,guestSeen FROM rooms WHERE id=?').get(id) as {hostSeen:number;guestSeen:number}|undefined
    return p ? [p.hostSeen>since+1000, p.guestSeen>since+1000] : undefined
  }
  decide(id:string, outcome:Player|'draw') {
    this.flush(id)
    this.presence.delete(id)
    const row=this.db.prepare('SELECT * FROM rooms WHERE id=?').get(id) as Row|undefined
    if (!row?.snapshot || !row.guest || row.winner!==null) throw new RoomError(409,'The table has no round in play')
    const snap=JSON.parse(row.snapshot) as Snapshot
    if (snap.state.end) throw new RoomError(409,'The round is over')
    const end=outcome==='draw' ? {kind:'draw' as const} : {kind:'win' as const,player:outcome}
    const score:Score=row.score ? JSON.parse(row.score) : {wins:[0,0],draws:0}
    if (end.kind==='win') score.wins[end.player]++
    else score.draws++
    row.snapshot=JSON.stringify({...snap,state:{...snap.state,end}})
    row.message='The organizer decided this round'
    row.revision++
    this.clocks.delete(id)
    this.db.prepare('UPDATE rooms SET revision=?,snapshot=?,message=?,score=?,winner=? WHERE id=?').run(row.revision,row.snapshot,row.message,JSON.stringify(score),end.kind==='win' ? end.player : null,id)
    this.onRevision?.(id)
    this.roundEnd(id,row,end)
  }
  /** A seat changes hands (a player who did not come is replaced by a bot), keeping the position on the table. */
  substitute(id:string, from:string, to:string) {
    this.flush(id)
    this.presence.delete(id)
    const row=this.db.prepare('SELECT * FROM rooms WHERE id=?').get(id) as Row|undefined
    if (!row) return
    const column=row.host===from ? 'host' : row.guest===from ? 'guest' : undefined
    if (!column) return
    this.db.prepare(`UPDATE rooms SET ${column}=?,revision=revision+1,expires=max(expires,?) WHERE id=?`).run(to,Date.now()+GRACE,id)
    this.onRevision?.(id)
    const next=this.db.prepare('SELECT host,guest,snapshot,winner FROM rooms WHERE id=?').get(id) as Pick<Row,'host'|'guest'|'snapshot'|'winner'>
    this.wakeBot(id,next,true)
  }
  /** What the owner's dashboard shows: tables in play, and players looking for a match. */
  counts() {
    const now=Date.now()
    const tables=Number(this.db.prepare('SELECT COUNT(*) AS n FROM rooms WHERE guest IS NOT NULL AND winner IS NULL AND expires>?').get(now)?.n)
    const rated=Number(this.db.prepare('SELECT COUNT(*) AS n FROM rooms WHERE guest IS NOT NULL AND winner IS NULL AND expires>? AND public=1').get(now)?.n)
    const events=Number(this.db.prepare('SELECT COUNT(*) AS n FROM rooms WHERE guest IS NOT NULL AND winner IS NULL AND expires>? AND tournament IS NOT NULL').get(now)?.n)
    return {tables,rated,events,searching:this.matchmaking.searching()}
  }
  live() {
    const rows=this.db.prepare("SELECT id,hostProfile,guestProfile,round,score FROM rooms WHERE public=1 AND guest IS NOT NULL AND winner IS NULL AND expires>? AND (departed IS NULL OR departed NOT LIKE '%true%') ORDER BY rowid DESC LIMIT 20")
      .all(Date.now()) as {id:string;hostProfile:string|null;guestProfile:string|null;round:number|null;score:string|null}[]
    return {games:rows.map(r=>({id:r.id,players:[parse(r.hostProfile),parse(r.guestProfile)],round:r.round ?? 1,
      score:r.score ? JSON.parse(r.score) as Score : {wins:[0,0],draws:0}}))}
  }
  private roundEnd(id:string,row:Row,end:{kind:'win';player:Player}|{kind:'draw'}) {
    const rated=row.public===1 && !row.tournament
    this.onGameEnd?.({room:id,round:row.round ?? 1,seats:[row.host,row.guest ?? ''],winner:end.kind==='win' ? end.player : undefined,
      tournament:row.tournament ?? undefined,rated,bot:isBot(row.host) || (!!row.guest && isBot(row.guest)),draw:end.kind==='draw'})
    if (!rated && !row.tournament) return
    this.onRoundEnd?.(id,{tournament:row.tournament ?? undefined,rated,seats:[row.host,row.guest!],
      profiles:[parse(row.hostProfile),parse(row.guestProfile)],round:row.round ?? 1},end)
  }
  // A synchronous read/transition/write on the single server process serializes competing moves.
  request(id: string, token: string, operation: string, body: Record<string, unknown>, since: number): RoomReply {
    if (!/^[a-f0-9]{32}$/.test(id) || !/^[a-f0-9]{64}$/.test(token)) throw new RoomError(400,'Invalid room request')
    const digest = createHash('sha256').update(token).digest('hex')
    const db = this.db
    const now = Date.now()
    const cached=this.presence.get(id)
    if (cached && operation==='state' && since===cached.revision &&
        Math.min(cached.hostSeen,cached.guestSeen)>now-GRACE) {
      if (cached.host===digest) cached.hostSeen=now
      else if (cached.guest===digest) cached.guestSeen=now
      else throw new RoomError(403,'Seat unavailable')
      cached.dirty=true
      return {revision:cached.revision}
    }
    this.flush(id)
    this.presence.delete(id)
    let profile:Profile|null=null
    if (operation==='create' || operation==='join') {
      try { profile=readProfile(body.profile,digest,false) } catch { profile=null }
    }
    let row = db.prepare('SELECT * FROM rooms WHERE id=? AND expires>?').get(id,Date.now()) as Row | undefined
    if (operation === 'create' && !row) {
      db.prepare('DELETE FROM rooms WHERE expires<=?').run(Date.now())
      if (Number(db.prepare('SELECT COUNT(*) AS n FROM rooms').get()?.n) >= MAX_ROOMS) throw new RoomError(503,'Rooms are busy')
      const hostProfile=profile ? JSON.stringify(profile) : null
      db.prepare("INSERT INTO rooms(id,host,revision,message,expires,hostSeen,guestSeen,hostProfile,round) VALUES (?,?,0,'',?,?,?,?,1)").run(id,digest,now+GRACE,now,now,hostProfile)
      row = {host:digest,guest:null,revision:0,snapshot:null,message:'',hostSeen:now,guestSeen:now,winner:null,hostProfile,guestProfile:null,round:1,score:null,rematch:null,departed:null}
    }
    if (!row) throw new RoomError(404,'Room expired')
    // A bot never leaves the table.
    if (isBot(row.host)) row.hostSeen=now
    if (row.guest && isBot(row.guest)) row.guestSeen=now
    if (operation === 'join' && !row.guest && row.host !== digest) {
      row.guest = digest
      row.revision++
      row.snapshot = this.dealt(id,now)
      row.guestSeen=now
      row.guestProfile=profile ? JSON.stringify(profile) : null
      db.prepare('UPDATE rooms SET guest=?,revision=?,snapshot=?,guestSeen=?,guestProfile=? WHERE id=?').run(digest,row.revision,row.snapshot,now,row.guestProfile,id)
      this.onRevision?.(id)
    }
    const self: Player = digest === row.host ? 0 : 1
    if (self && row.guest !== digest) throw new RoomError(403,'Seat unavailable')
    const other:Player = self ? 0 : 1
    const round=row.round ?? 1
    const score:Score=row.score ? JSON.parse(row.score) : {wins:[0,0],draws:0}
    const rematch:Pair<boolean>=row.rematch ? JSON.parse(row.rematch) : [false,false]
    const departed:Pair<boolean>=row.departed ? JSON.parse(row.departed) : [false,false]
    const ended=()=>!!row!.snapshot && !!(JSON.parse(row!.snapshot) as {state:GameState}).state.end
    /** Saves the table's round state with a new revision and wakes both players. */
    const publish=()=>{
      row!.revision++
      db.prepare('UPDATE rooms SET revision=?,snapshot=?,message=?,winner=?,round=?,score=?,rematch=?,departed=? WHERE id=?')
        .run(row!.revision,row!.snapshot,row!.message,row!.winner,row!.round,JSON.stringify(score),JSON.stringify(rematch),JSON.stringify(departed),id)
      this.onRevision?.(id)
    }
    if (row.snapshot && row.winner===null && Math.min(row.hostSeen,row.guestSeen)<=now-GRACE) {
      const saved=JSON.parse(row.snapshot) as {state:GameState}
      const away:Player=row.hostSeen>row.guestSeen?1:0
      if (!saved.state.end) {
        row.winner=away?0:1
        row.snapshot=JSON.stringify({state:{...saved.state,proof:undefined,end:{kind:'win',player:row.winner}}})
        this.clocks.delete(id)
        row.message='Partner disconnected'
        score.wins[row.winner]++
        departed[away]=true
        publish()
        this.roundEnd(id,row,{kind:'win',player:row.winner})
      } else if (!departed[away]) {
        // A finished round: the player who stopped coming back has left the table.
        departed[away]=true
        rematch[away]=false
        publish()
      }
    }
    if (row.winner===null || row.winner===self) {
      const seen=self===0?'hostSeen':'guestSeen'
      db.prepare('UPDATE rooms SET '+seen+'=?,expires=? WHERE id=?').run(now,now+GRACE,id)
      row[seen]=now
    }
    // Shabbat or Yom Tov is about to start for a player in Israel: the round stops with no result, no rating and no coins.
    if (operation==='rest') {
      if (!onlineClosed(now)) throw new RoomError(409,'Online play is open')
      if (!row.tournament && row.snapshot && !ended()) {
        const snap=JSON.parse(row.snapshot) as Snapshot
        row.snapshot=JSON.stringify({...snap,state:{...snap.state,end:{kind:'draw'}}})
        row.message='Stopped for Shabbat · no result'
        departed[self]=true
        this.clocks.delete(id)
        publish()
      }
    }
    if (operation==='leave') {
      if (row.snapshot && !ended()) throw new RoomError(409,'Finish the round first')
      if (!departed[self]) { departed[self]=true; rematch[self]=false; publish() }
    }
    // Only for the round the player saw end; a repeated request, or one for a round already replaced, changes nothing.
    if (operation==='rematch' && body.round===round) {
      if (!row.snapshot || !ended() || departed[self] || row.tournament) throw new RoomError(409,'No round to repeat')
      if (departed[other]) throw new RoomError(409,'Partner left')
      if (!rematch[self]) {
        rematch[self]=true
        if (rematch[other]) {
          row.snapshot=this.dealt(id,now)
          row.round=round+1
          row.message=''
          row.winner=null
          rematch[0]=rematch[1]=false
        }
        publish()
      }
    }
    if (row.guest && row.winner===null && !isBot(row.host) && !isBot(row.guest) && !['command','rematch','leave'].includes(operation)) {
      const {host,guest,revision,hostSeen,guestSeen}=row
      this.presence.set(id,{host,guest,revision,hostSeen,guestSeen,dirty:false})
    }
    if (operation === 'state' && since === row.revision) return { revision: row.revision }
    const recorded=row.rating ? JSON.parse(row.rating) as {round:number;change:[RatingChange,RatingChange]} : null
    const table={round:row.round ?? 1,score,rematch,departed,...(row.tournament ? {tournament:row.tournament} : {}),...(isBot(row.host) || (row.guest && isBot(row.guest)) ? {bot:true} : {}),
      ...(row.public===1 && !row.tournament ? {rated:true,...(this.seats.has(id) ? {standings:this.seats.get(id)!.value} : {})} : {}),...(recorded && recorded.round===(row.round ?? 1) ? {rating:recorded.change} : {})}
    if (!row.snapshot) {
      if (operation === 'command') throw new RoomError(409,'Waiting for partner')
      return {self,revision:row.revision,view:null,...table,players:[parse(row.hostProfile),parse(row.guestProfile)]}
    }
    const {state,interruption,clock} = JSON.parse(row.snapshot) as Snapshot
    // After a server restart the table's clock is read back from its snapshot.
    if (!this.clocks.has(id) && row.guest && row.winner===null) this.stamp(id,{state,interruption},clock,now)
    const session = new Session(state,'local',interruption)
    let reply = session.view(row.message)
    if (operation === 'command') {
      const command = body.command
      if (!isCommand(command)) throw new RoomError(400,'Invalid room request')
      // A first TOUCH call disputes the turn as the server holds it, so a call that crossed the
      // opponent's next placement still counts while its caller may challenge.
      const opening = command.kind === 'call' && command.baseline === undefined && !state.proof
      if (body.revision !== row.revision && !opening) throw new RoomError(409,'Board updated')
      const actor = command.kind === 'play' ? reply.view.position.active : reply.view.proof?.challenger ?? reply.view.challenger
      if (opening && self !== actor && !state.end) throw new RoomError(403,'TOUCH window closed')
      if (self !== actor || state.end || (state.proof && command.kind === 'play')) throw new RoomError(403,'Wait for your turn.')
      reply = session.execute(command,100_000)
      const next = session.checkpoint()
      if (state !== next.state) {
        // The round's result is counted once, at the move that ends it.
        const end=next.state.end
        if (end && !state.end) {
          if (end.kind==='win') score.wins[end.player]++
          else score.draws++
        }
        row.snapshot=JSON.stringify(this.stamp(id,next,clock,now,self))
        row.message=reply.message
        publish()
        if (end && !state.end) this.roundEnd(id,row,end.kind==='win' ? {kind:'win',player:end.player} : {kind:'draw'})
        else this.wakeBot(id,row,true)
      }
    }
    const timer=this.clocks.get(id)
    const turnClock=timer && Number.isFinite(timer.deadline) && row.winner===null ? {turnClock:{remaining:Math.max(0,timer.deadline-now),missed:timer.missed}} : {}
    return { self, revision:row.revision, view:{...reply.view,history:[]}, message:reply.message,
      players:[parse(row.hostProfile),parse(row.guestProfile)], ...table, ...turnClock }
  }
}
const parse=(value:string|null):Profile|null=>value ? JSON.parse(value) as Profile : null
