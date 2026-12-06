import { createHash, randomInt } from 'node:crypto'
import type { DatabaseSync } from 'node:sqlite'
import { chooseAction } from '../src/ai'
import { createGame, publicPosition, type GameState } from '../src/engine'
import { Session, type Screen } from '../src/ui/session'
import { isCommand } from './command'
import { RoomError } from './rooms'

const MINUTE = 60_000
export interface ClubEventView {
  starts: number
  now: number
  phase: 'registration' | 'closed' | 'semis' | 'final' | 'finished'
  joined: boolean
  full: boolean
  opponent: string
  revision: number
  winner?: 'player' | 'bot'
  board?: Screen
  message?: string
}
type Snapshot = ReturnType<Session['checkpoint']>
type Row = { owner: string; snapshot: string | null; revision: number; winner: 'player' | 'bot' | null; moved: number }

/** A short endgame with both complete decks accounted for. Tens are already on the foundations. */
export function clubDeal(): GameState {
  const foundations = Array.from({ length: 8 }, (_, suit) => Array.from({ length: 10 }, (_, rank) => suit * 13 + rank))
  const courts = foundations.flatMap(pile => [pile[9]+1, pile[9]+2, pile[9]+3])
  for (let i = courts.length - 1; i > 0; i--) {
    const j = randomInt(i + 1)
    ;[courts[i], courts[j]] = [courts[j], courts[i]]
  }
  const personal = () => ({ reserve: courts.splice(0, 4), stock: courts.splice(0, 4), waste: [], drawn: null })
  return { ...createGame(1), boundaries: {}, position: { active: 0, phase: 'preDraw', foundations,
    players: [personal(), personal()], tableau: courts.map(card => [card]) } }
}

/** A public rehearsal heat offers one human seat; the other three seats are simulated. */
export class ClubEvents {
  constructor(private db: DatabaseSync, private now = Date.now, private deal = clubDeal) {
    db.exec('CREATE TABLE IF NOT EXISTS club_heats (starts INTEGER PRIMARY KEY, owner TEXT NOT NULL, snapshot TEXT, revision INTEGER NOT NULL DEFAULT 0, winner TEXT, moved INTEGER NOT NULL DEFAULT 0)')
  }
  sweep() { this.db.prepare('DELETE FROM club_heats WHERE starts < ?').run(this.now() - 7 * 86400000) }
  handle(token: string, starts?: number, op?: string, body: Record<string, unknown> = {}): ClubEventView {
    if (!/^[0-9a-f]{64}$/.test(token)) throw new RoomError(401, 'Invalid event seat')
    const owner = createHash('sha256').update(token).digest('hex')
    const now = this.now()
    const next = (Math.floor(now / MINUTE) + 1) * MINUTE
    starts ??= next
    if (!Number.isSafeInteger(starts) || starts % MINUTE || starts > next) throw new RoomError(404, 'Unknown event')
    if (op === 'join') {
      if (starts <= now) throw new RoomError(409, 'Registration closed')
      this.db.prepare('INSERT OR IGNORE INTO club_heats(starts,owner) VALUES (?,?)').run(starts, owner)
    }
    const row = this.db.prepare('SELECT * FROM club_heats WHERE starts=?').get(starts) as Row | undefined
    const joined = row?.owner === owner
    const base = { now, starts, joined, full: !!row, revision: row?.revision ?? 0, opponent: (starts / MINUTE) % 2 ? 'Onyx' : 'Jade' }
    if (op && !joined) throw new RoomError(409, 'Seat unavailable')
    if (op && op !== 'join' && (now < starts + 8000 || row?.winner)) throw new RoomError(409, 'Final unavailable')
    if (now < starts) return { ...base, phase: 'registration' }
    if (!row || !joined) return { ...base, phase: 'closed' }
    if (now < starts + 8000) return { ...base, phase: 'semis' }
    if (row.winner) return { ...base, phase: 'finished', winner: row.winner }
    if (now >= starts + 3600000) {
      this.db.prepare("UPDATE club_heats SET winner='bot', snapshot=NULL WHERE starts=?").run(starts)
      return { ...base, phase: 'finished', winner: 'bot' }
    }
    const snapshot: Snapshot = row.snapshot ? JSON.parse(row.snapshot) : {state: this.deal()}
    const session = new Session(snapshot.state, 'local', snapshot.interruption)
    let reply = session.view()
    const board = reply.view
    if (op === 'play' || op === 'bot') {
      if (body.revision !== row.revision) throw new RoomError(409, 'Board updated')
      if (op === 'play') {
        const cmd = body.command
        if (!isCommand(cmd)) throw new RoomError(400, 'Invalid move')
        const actor = cmd.kind === 'play' ? board.position.active : board.proof?.challenger ?? board.challenger
        if (actor !== 0 || (cmd.kind === 'play' && board.proof)) throw new RoomError(409, 'Wait for your turn.')
        reply = session.execute(cmd, 10000)
      } else if (board.position.active === 1 && !board.proof && now - row.moved >= 400) {
        const choice = chooseAction(publicPosition(snapshot.state.position), 'normal', { budget: 10000, seed: row.revision })
        reply = session.execute({ kind: 'play', action: choice.action }, 10000)
      }
    }
    const checkpoint = session.checkpoint()
    if (!row.snapshot || checkpoint.state !== snapshot.state) {
      const end = checkpoint.state.end
      const winner = end?.kind === 'win' ? end.player === 0 ? 'player' : 'bot' : null
      // A tied final gets a fresh deal. A completed final cannot be played again.
      this.db.prepare('UPDATE club_heats SET snapshot=?, revision=revision+1, winner=?, moved=? WHERE starts=?')
        .run(end ? null : JSON.stringify(checkpoint), winner, now, starts)
      base.revision++
      if (winner) return { ...base, phase: 'finished', winner }
      if (end) return this.handle(token, starts)
    }
    return { ...base, phase: 'final', board: { ...reply.view, history: [] }, message: reply.message }
  }
}
