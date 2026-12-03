import { createHash, randomBytes, randomInt } from 'node:crypto'
import { DatabaseSync } from 'node:sqlite'
import { createGame, type GameState, type Player } from '../src/engine'
import { Session } from '../src/ui/session'
import { isCommand } from './command'

type Profile = {name:string;tag:string}
type Row = { host: string; guest: string | null; revision: number; snapshot: string | null; message: string; hostSeen:number; guestSeen:number; winner:Player|null; hostProfile:string|null; guestProfile:string|null }
const GRACE = 90_000
const MAX_ROOMS = 1_000
const DAY = 86_400_000
export class RoomError extends Error {
  constructor(readonly status: number, message: string) { super(message) }
}
export class Rooms {
  onRevision?: (id:string)=>void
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
    db.exec("PRAGMA journal_mode=WAL; PRAGMA synchronous=NORMAL; CREATE TABLE IF NOT EXISTS rooms (id TEXT PRIMARY KEY, host TEXT, guest TEXT, revision INTEGER, snapshot TEXT, message TEXT, expires INTEGER); CREATE INDEX IF NOT EXISTS room_expiry ON rooms(expires); CREATE TABLE IF NOT EXISTS matchmaking (token TEXT PRIMARY KEY, room TEXT, operation TEXT, matched INTEGER, expires INTEGER); CREATE INDEX IF NOT EXISTS matchmaking_waiting ON matchmaking(matched,expires)")
    if (!db.prepare('PRAGMA table_info(rooms)').all().some(column=>column.name==='hostSeen')) {
      db.exec('BEGIN; ALTER TABLE rooms ADD COLUMN hostSeen INTEGER; ALTER TABLE rooms ADD COLUMN guestSeen INTEGER; ALTER TABLE rooms ADD COLUMN winner INTEGER')
      const now=Date.now()
      db.prepare('UPDATE rooms SET hostSeen=?,guestSeen=?,expires=min(expires,?)').run(now,now,now+GRACE)
      db.exec('COMMIT')
    }
    if (!db.prepare('PRAGMA table_info(rooms)').all().some(column=>column.name==='hostProfile')) {
      db.exec('ALTER TABLE rooms ADD COLUMN hostProfile TEXT; ALTER TABLE rooms ADD COLUMN guestProfile TEXT')
    }
    db.exec('CREATE TRIGGER IF NOT EXISTS cleanup_room_queue AFTER DELETE ON rooms BEGIN DELETE FROM matchmaking WHERE room=OLD.id; END')
  }
  sweep() {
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
    this.db.prepare('DELETE FROM rooms WHERE expires<=?').run(Date.now())
  }
  match(token: string, input:Record<string,unknown>={}) {
    if (!/^[a-f0-9]{64}$/.test(token)) throw new RoomError(400,'Invalid matchmaking request')
    const digest = createHash('sha256').update(token).digest('hex')
    const supplied=input.profile as Record<string,unknown>|undefined
    const rawName=typeof supplied?.name==='string' ? supplied.name.normalize('NFKC').trim() : 'Player'
    const rawTag=typeof supplied?.tag==='string' ? supplied.tag.toUpperCase() : digest.slice(0,4).toUpperCase()
    if (!rawName || Array.from(rawName).length>20 || /[\p{C}]/u.test(rawName) || !/^[A-Z0-9]{4}$/.test(rawTag)) throw new RoomError(400,'Invalid player name')
    const profile:Profile={name:rawName,tag:rawTag}
    const now = Date.now()
    this.db.prepare('DELETE FROM matchmaking WHERE expires<=?').run(now)
    const existing = this.db.prepare('SELECT room,operation,matched FROM matchmaking WHERE token=?').get(digest) as {room:string;operation:'create'|'join';matched:number}|undefined
    if (existing) {
      if (!existing.matched) {
        this.db.prepare('UPDATE matchmaking SET expires=? WHERE token=?').run(now+4_000,digest)
        this.db.prepare('UPDATE rooms SET hostSeen=?,expires=? WHERE id=?').run(now,now+GRACE,existing.room)
        this.db.prepare('UPDATE rooms SET hostProfile=? WHERE id=?').run(JSON.stringify(profile),existing.room)
      }
      return existing.matched ? {room:existing.room,operation:existing.operation} : {room:null}
    }
    // A client upgrading from the former per-search token must not match its own abandoned search.
    const sameProfile=this.db.prepare("SELECT m.room FROM matchmaking m JOIN rooms r ON r.id=m.room WHERE m.matched=0 AND m.expires>? AND r.hostProfile=? LIMIT 1").get(now,JSON.stringify(profile))
    if (sameProfile) return {room:null}
    const waiting = this.db.prepare('SELECT token,room FROM matchmaking WHERE matched=0 AND token<>? AND expires>? ORDER BY rowid LIMIT 1').get(digest,now) as {token:string;room:string}|undefined
    if (waiting) {
      this.request(waiting.room,token,'join',{},-1)
      this.db.prepare('UPDATE rooms SET guestProfile=? WHERE id=?').run(JSON.stringify(profile),waiting.room)
      this.db.prepare('UPDATE matchmaking SET matched=1,expires=? WHERE token=?').run(now+DAY,waiting.token)
      this.db.prepare("INSERT INTO matchmaking VALUES (?,?,'join',1,?)").run(digest,waiting.room,now+DAY)
      return {room:waiting.room,operation:'join' as const}
    }
    const room = randomBytes(16).toString('hex')
    this.request(room,token,'create',{},-1)
    this.db.prepare('UPDATE rooms SET hostProfile=? WHERE id=?').run(JSON.stringify(profile),room)
    this.db.prepare("INSERT INTO matchmaking VALUES (?,?,'create',0,?)").run(digest,room,now+4_000)
    return {room:null}
  }
  // A synchronous read/transition/write on the single server process serializes competing moves.
  request(id: string, token: string, operation: string, body: Record<string, unknown>, since: number) {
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
    let row = db.prepare('SELECT * FROM rooms WHERE id=? AND expires>?').get(id,Date.now()) as Row | undefined
    if (operation === 'create' && !row) {
      db.prepare('DELETE FROM rooms WHERE expires<=?').run(Date.now())
      if (Number(db.prepare('SELECT COUNT(*) AS n FROM rooms').get()?.n) >= MAX_ROOMS) throw new RoomError(503,'Rooms are busy')
      db.prepare("INSERT INTO rooms(id,host,revision,message,expires,hostSeen,guestSeen) VALUES (?,?,0,'',?,?,?)").run(id,digest,now+GRACE,now,now)
      row = {host:digest,guest:null,revision:0,snapshot:null,message:'',hostSeen:now,guestSeen:now,winner:null,hostProfile:null,guestProfile:null}
    }
    if (!row) throw new RoomError(404,'Room expired')
    if (operation === 'join' && !row.guest && row.host !== digest) {
      row.guest = digest
      row.revision++
      row.snapshot = JSON.stringify({state:this.deal()})
      row.guestSeen=now
      db.prepare('UPDATE rooms SET guest=?,revision=?,snapshot=?,guestSeen=? WHERE id=?').run(digest,row.revision,row.snapshot,now,id)
      this.onRevision?.(id)
    }
    const self: Player = digest === row.host ? 0 : 1
    if (self && row.guest !== digest) throw new RoomError(403,'Seat unavailable')
    if (row.snapshot && row.winner===null && Math.min(row.hostSeen,row.guestSeen)<=now-GRACE) {
      const saved=JSON.parse(row.snapshot) as {state:GameState}
      if (!saved.state.end) {
        row.winner=row.hostSeen>row.guestSeen?0:1
        row.snapshot=JSON.stringify({state:{...saved.state,proof:undefined,end:{kind:'win',player:row.winner}}})
        row.message='Partner disconnected'
        db.prepare('UPDATE rooms SET winner=?,snapshot=?,message=?,revision=? WHERE id=?').run(row.winner,row.snapshot,row.message,++row.revision,id)
        this.onRevision?.(id)
      }
    }
    if (row.winner===null || row.winner===self) {
      const seen=self===0?'hostSeen':'guestSeen'
      db.prepare('UPDATE rooms SET '+seen+'=?,expires=? WHERE id=?').run(now,now+GRACE,id)
      row[seen]=now
    }
    if (row.guest && row.winner===null && operation!=='command') {
      const {host,guest,revision,hostSeen,guestSeen}=row
      this.presence.set(id,{host,guest,revision,hostSeen,guestSeen,dirty:false})
    }
    if (operation === 'state' && since === row.revision) return { revision: row.revision }
    if (!row.snapshot) {
      if (operation === 'command') throw new RoomError(409,'Waiting for partner')
      return {self,revision:row.revision,view:null}
    }
    const {state,interruption} = JSON.parse(row.snapshot) as {state:GameState;interruption?:GameState}
    const session = new Session(state,'local',interruption)
    let reply = session.view(row.message)
    if (operation === 'command') {
      if (body.revision !== row.revision) throw new RoomError(409,'Board updated')
      const command = body.command
      if (!isCommand(command)) throw new RoomError(400,'Invalid room request')
      const actor = command.kind === 'play' ? reply.view.position.active : reply.view.proof?.challenger ?? reply.view.challenger
      if (self !== actor || state.end || (state.proof && command.kind === 'play')) throw new RoomError(403,'Wait for your turn.')
      reply = session.execute(command,100_000)
      const next = session.checkpoint()
      if (state !== next.state) {
        row.revision++
        db.prepare('UPDATE rooms SET revision=?,snapshot=?,message=? WHERE id=?').run(row.revision,JSON.stringify(next),reply.message,id)
        this.onRevision?.(id)
      }
    }
    const parseProfile=(value:string|null):Profile|null=>value ? JSON.parse(value) as Profile : null
    return { self, revision:row.revision, view:{...reply.view,history:[]}, message:reply.message,
      players:[parseProfile(row.hostProfile),parseProfile(row.guestProfile)] }
  }
}
