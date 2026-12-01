import { createHash, randomInt } from 'node:crypto'
import { DatabaseSync } from 'node:sqlite'
import { createGame, type GameState, type Player } from '../src/engine'
import { Session } from '../src/ui/session'
import { isCommand } from './command'

type Row = { host: string; guest: string | null; revision: number; snapshot: string | null; message: string }
const DAY = 86_400_000
export class RoomError extends Error {
  constructor(readonly status: number, message: string) { super(message) }
}
export class Rooms {
  constructor(private db: DatabaseSync, private deal = () => createGame(() => randomInt(0x100000000) / 0x100000000)) {
    db.exec('PRAGMA journal_mode=WAL; CREATE TABLE IF NOT EXISTS rooms (id TEXT PRIMARY KEY, host TEXT, guest TEXT, revision INTEGER, snapshot TEXT, message TEXT, expires INTEGER); CREATE INDEX IF NOT EXISTS room_expiry ON rooms(expires)')
  }
  // A synchronous read/transition/write on the single server process serializes competing moves.
  request(id: string, token: string, operation: string, body: Record<string, unknown>, since: number) {
    if (!/^[a-f0-9]{32}$/.test(id) || !/^[a-f0-9]{64}$/.test(token)) throw new RoomError(400,'Invalid room request')
    const digest = createHash('sha256').update(token).digest('hex')
    const db = this.db
    let row = db.prepare('SELECT * FROM rooms WHERE id=? AND expires>?').get(id,Date.now()) as Row | undefined
    if (operation === 'create' && !row) {
      db.prepare('DELETE FROM rooms WHERE expires<=?').run(Date.now())
      if (Number(db.prepare('SELECT COUNT(*) AS n FROM rooms').get()?.n) >= 300) throw new RoomError(503,'Rooms are busy')
      db.prepare("INSERT INTO rooms VALUES (?,?,NULL,0,NULL,'',?)").run(id,digest,Date.now()+DAY)
      row = {host:digest,guest:null,revision:0,snapshot:null,message:''}
    }
    if (!row) throw new RoomError(404,'Room expired')
    if (operation === 'join' && !row.guest && row.host !== digest) {
      row.guest = digest
      row.revision++
      row.snapshot = JSON.stringify({state:this.deal()})
      db.prepare('UPDATE rooms SET guest=?,revision=?,snapshot=?,expires=? WHERE id=?').run(digest,row.revision,row.snapshot,Date.now()+DAY,id)
    }
    const self: Player = digest === row.host ? 0 : 1
    if (self && row.guest !== digest) throw new RoomError(403,'Seat unavailable')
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
        db.prepare('UPDATE rooms SET revision=?,snapshot=?,message=?,expires=? WHERE id=?').run(row.revision,JSON.stringify(next),reply.message,Date.now()+DAY,id)
      }
    }
    return { self, revision:row.revision, view:{...reply.view,history:[]}, message:reply.message }
  }
}
