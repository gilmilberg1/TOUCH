// Plays one online match through "Find a player" against whoever else is searching, at human pace.
// Usage: npx vite-node scripts/play/online-opponent.ts -- [server] [level] [log file] [name] [tag]
// Behind an HTTPS proxy, run it with NODE_USE_ENV_PROXY=1 (Node 22.21 or later) so fetch uses the proxy.
// Moves come from the computer player at the chosen level. Between the opponent's moves it checks
// for a missed route the way the computer does, and calls TOUCH with the proof when it finds one.
import { randomBytes } from 'node:crypto'
import { appendFileSync } from 'node:fs'
import { assessTouchViolation, chooseAction, type AiDifficulty } from '../../src/ai'
import type { Action, Move, PublicPosition } from '../../src/engine'

const args = process.argv.slice(2).filter(a => a !== '--')
const [base = 'https://touch-game-eu.onrender.com', levelArg = 'normal', logFile = 'online-opponent.log', name = 'Claude', tag = '4242'] = args
const level = levelArg as AiDifficulty
const token = randomBytes(32).toString('hex')
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
const pace = (from: number, to: number) => sleep(from + Math.random() * (to - from))
const log = (...parts: unknown[]) => {
  const line = `${new Date().toISOString().slice(11, 19)} ${parts.map(p => typeof p === 'string' ? p : JSON.stringify(p)).join(' ')}`
  console.log(line)
  appendFileSync(logFile, line + '\n')
}

type Decision = { index: number; action: Action }
type View = {
  position: PublicPosition; phase: string; challenger: 0 | 1; decisions: Decision[]; wrongCalls: [number, number]
  proof?: { challenger: 0 | 1 } | null; end?: { kind: string; player?: number; reason?: string } | null
}
type Update = { self?: 0 | 1; revision: number; view?: View | null; message?: string; players?: ({ name: string; tag: string } | null)[]; error?: string }

async function post(path: string, body: object, timeout = 60_000) {
  const res = await fetch(base + path, {
    method: 'POST', headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
    body: JSON.stringify(body), signal: AbortSignal.timeout(timeout),
  })
  const json = await res.json()
  if (!res.ok) throw new Error(json.error ?? String(res.status))
  return json
}

// 1. Find a player, exactly like the app's quick match (a request every 1.2 s keeps the search alive).
let room = '', operation = ''
const searchUntil = Date.now() + 15 * 60_000
log(`searching as ${name}#${tag} on ${base}, level ${level}`)
while (!room) {
  try {
    const found = await post('/api/matchmaking', { profile: { name, tag } }) as { room?: string | null; operation?: string }
    if (found.room && found.operation) { room = found.room; operation = found.operation; break }
  } catch (e) { log('matchmaking error:', (e as Error).message) }
  if (Date.now() > searchUntil) { log('no opponent found in 15 minutes'); process.exit(0) }
  await sleep(1200)
}
log(`matched: room ${room.slice(0, 8)}…, ${operation}`)

// 2. Play the match.
const roomPath = `/api/rooms/${room}/`
let state = await post(roomPath + operation, {}) as Update
const self = state.self ?? (operation === 'create' ? 0 : 1)
let revision = state.revision
let view: View | null = state.view ?? null
let previous: View | null = null
let message = ''
let busy = false
let reported = false
const before = new Map<number, PublicPosition>() // opponent's decision index -> public board before it
const audited = new Set<string>()
const called = new Set<number>()

function accept(next: Update) {
  if (!next.view || next.revision < revision) return
  revision = next.revision
  const fresh = next.view
  if (!reported && next.players) {
    const them = next.players[self ? 0 : 1]
    if (them) { log(`opponent: ${them.name}#${them.tag}; I am seat ${self}`); reported = true }
  }
  // Remember the board before each of the opponent's decisions this turn (the TOUCH baseline).
  if (previous && fresh.decisions.length === previous.decisions.length + 1 && previous.challenger === fresh.challenger &&
      previous.decisions.every((d, i) => d.index === fresh.decisions[i].index) && previous.phase !== 'proof' && fresh.phase !== 'proof') {
    before.set(fresh.decisions.at(-1)!.index, previous.position)
  }
  if (fresh.proof && !previous?.proof) log(fresh.proof.challenger === self ? 'proof started' : 'the opponent called TOUCH on me')
  if (next.message && next.message !== message) log('table:', next.message)
  message = next.message ?? ''
  previous = fresh
  view = fresh
}

const movesOf = (action: Action): Move[] | null => action.kind === 'move' ? [action.move] : action.kind === 'chain' ? null : []

/** The computer's TOUCH check, from the boards seen before each of the opponent's decisions. */
function missedRoute(v: View): { baseline: number; route: readonly Move[] } | null {
  const entries = v.decisions
  for (let i = entries.length - 1; i >= 0; i--) {
    const suffix = entries.slice(i)
    const moves = suffix.map(e => movesOf(e.action))
    if (moves.some(m => m === null)) continue
    if (moves.some(m => m!.length === 0) && suffix.length !== 1) continue
    const start = before.get(suffix[0].index)
    if (!start || called.has(suffix[0].index)) continue
    const assessment = assessTouchViolation(start, moves.flatMap(m => m!), level, { seed: suffix[0].index, budget: 15_000 })
    if (assessment.kind === 'violation') return { baseline: suffix[0].index, route: assessment.proof.route }
  }
  return null
}

async function command(command: object) {
  const reply = await post(roomPath + 'command', { revision, command }, 15_000) as Update
  accept(reply)
  return reply
}

async function think() {
  if (busy || !view || view.end || view.phase === 'ended') return
  busy = true
  try {
    const v = view
    if (v.phase !== 'proof' && v.challenger === self && v.decisions.length && v.wrongCalls[self] < 3) {
      const key = revision + ':' + v.decisions.map(d => d.index).join(',')
      if (!audited.has(key)) {
        audited.add(key)
        await pace(1200, 2200)
        const found = view && view === v ? missedRoute(v) : null
        if (found) {
          called.add(found.baseline)
          log(`calling TOUCH: route of ${found.route.length} move(s)`)
          await command({ kind: 'call', baseline: found.baseline })
          for (const move of found.route) { await pace(700, 1100); await command({ kind: 'prove', move }) }
          await pace(600, 900)
          await command({ kind: 'finish' })
        }
      }
    } else if (v.phase !== 'proof' && v.position.active === self) {
      await pace(1500, 3200)
      if (view === v) {
        const { action } = chooseAction(v.position, level, { seed: revision })
        const slot = (s: Move['from']) => 'index' in s ? `${s.kind}-${s.index}` : `${s.kind}-${s.player}`
        log('my move:', action.kind === 'move' ? `${slot(action.move.from)} → ${slot(action.move.to)}` : action.kind)
        await command({ kind: 'play', action })
      }
    }
  } catch (e) {
    log('command refused:', (e as Error).message)
  }
  busy = false
  if (view?.end) return
  setTimeout(() => void think(), 50)
}

accept(state)
void think()
while (!view?.end && view?.phase !== 'ended') {
  try {
    const res = await fetch(`${base}${roomPath}state?wait=1&since=${revision}`, {
      headers: { Authorization: 'Bearer ' + token }, signal: AbortSignal.timeout(25_000),
    })
    const next = await res.json() as Update
    if (!res.ok) {
      log('room error:', next.error)
      if (next.error === 'Room expired' || next.error === 'Seat unavailable') process.exit(1)
      await sleep(1500)
      continue
    }
    accept(next)
    void think()
  } catch (e) { log('connection:', (e as Error).message); await sleep(1500) }
}
const end = view?.end
log('game over:', end?.kind === 'win' ? (end.player === self ? 'I won' : 'you won') : `draw (${end?.reason ?? ''})`, message)
process.exit(0)
