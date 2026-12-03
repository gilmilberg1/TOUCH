// Load test for the online room server: simulated pairs of players in rooms, playing at human pace.
// Usage (server already running):  npx vite-node scripts/load/rooms-load.ts -- <url> <rooms> <seconds> [server pid] [warm-up seconds]
// During the warm-up, players move every ~50 ms so games reach their middle (large saved state) before measuring.
// Each player keeps one long poll open like the app does, waits 1-3 s on its turn, then sends the
// move the Easy computer would choose. Finished games start a new room so the load stays constant.
import { randomBytes } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { chooseAction } from '../../src/ai'
import type { PublicPosition } from '../../src/engine'

const [base = 'http://127.0.0.1:4196', roomsArg = '50', secondsArg = '60', pidArg, warmArg = '0'] = process.argv.slice(2).filter(a => a !== '--')
const ROOMS = Number(roomsArg), SECONDS = Number(secondsArg), WARM = Number(warmArg)
const measuring = Date.now() + WARM * 1000
const warm = () => Date.now() < measuring
const hex = (n: number) => randomBytes(n).toString('hex')
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
const until = measuring + SECONDS * 1000

type View = { position: PublicPosition; phase: string }
type Update = { self?: 0 | 1; revision: number; view?: View | null; error?: string }
const stats = { commands: [] as number[], polls: 0, errors: new Map<string, number>(), games: 0, moves: 0 }
const fail = (key: string) => stats.errors.set(key, (stats.errors.get(key) ?? 0) + 1)

async function call(id: string, token: string, op: string, body?: object, since?: number): Promise<Update> {
  const get = op === 'state'
  const res = await fetch(`${base}/api/rooms/${id}/${op}${get ? `?wait=1&since=${since}` : ''}`, {
    method: get ? 'GET' : 'POST', headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
    body: get ? undefined : JSON.stringify(body ?? {}), signal: AbortSignal.timeout(get ? 25_000 : 9_000),
  })
  const json = await res.json() as Update
  if (!res.ok) throw new Error(json.error ?? String(res.status))
  return json
}

/** One player seat: a long-poll loop plus a turn loop that acts when the board says it is our move. */
async function seat(id: string, token: string, op: 'create' | 'join', done: { ended: boolean }) {
  let state = await call(id, token, op)
  const self = state.self ?? (op === 'create' ? 0 : 1)
  let revision = state.revision, view = state.view ?? null, acting = false
  const act = async () => {
    if (acting || !view || done.ended) return
    if (view.phase === 'ended') { done.ended = true; return }
    if (view.phase === 'proof' || view.position.active !== self) return
    acting = true
    await sleep(warm() ? 30 + Math.random() * 50 : 1000 + Math.random() * 2000)
    try {
      const { action } = chooseAction(view.position, 'easy', { budget: 300, seed: revision })
      const t0 = performance.now()
      const reply = await call(id, token, 'command', { revision, command: { kind: 'play', action } })
      if (!warm()) { stats.commands.push(performance.now() - t0); stats.moves++ }
      if (reply.view && reply.revision >= revision) { revision = reply.revision; view = reply.view }
    } catch (e) { if (!warm()) fail('command: ' + (e as Error).message) }
    acting = false
    void act()
  }
  void act()
  while (!done.ended && Date.now() < until) {
    try {
      const next = await call(id, token, 'state', undefined, revision)
      if (!warm()) stats.polls++
      if (next.view && next.revision >= revision) { revision = next.revision; view = next.view; void act() }
    } catch (e) { if (!warm()) fail('poll: ' + (e as Error).message); await sleep(1500) }
  }
}

async function room() {
  while (Date.now() < until) {
    const id = hex(16), done = { ended: false }
    try {
      const host = seat(id, hex(32), 'create', done)
      host.catch(() => undefined) // reported by Promise.all below
      await sleep(300)
      await Promise.all([host, seat(id, hex(32), 'join', done)])
      if (done.ended) stats.games++
    } catch (e) { fail('room: ' + (e as Error).message); await sleep(2000) }
  }
}

function cpu(pid: string) {
  const f = readFileSync(`/proc/${pid}/stat`, 'utf8').split(') ')[1].split(' ')
  const rss = Number(readFileSync(`/proc/${pid}/status`, 'utf8').match(/VmRSS:\s+(\d+)/)![1]) / 1024
  return { ticks: Number(f[11]) + Number(f[12]), rss }
}

const pct = (a: number[], p: number) => a.length ? a.slice().sort((x, y) => x - y)[Math.min(a.length - 1, Math.floor(a.length * p))] : NaN
let startCpu: ReturnType<typeof cpu> | undefined, t0 = 0
let peakRss = 0
setTimeout(() => { startCpu = pidArg ? cpu(pidArg) : undefined; t0 = Date.now() }, Math.max(0, measuring - Date.now()))
const sampler = setInterval(() => { if (pidArg && !warm()) peakRss = Math.max(peakRss, cpu(pidArg).rss) }, 1000)
// Rooms start over the first 10 s, like players arriving.
await Promise.all(Array.from({ length: ROOMS }, (_, i) => sleep(i * 10_000 / ROOMS).then(room)))
clearInterval(sampler)
const elapsed = (Date.now() - t0) / 1000
const end = pidArg ? cpu(pidArg) : undefined
console.log(JSON.stringify({
  rooms: ROOMS, players: ROOMS * 2, seconds: +elapsed.toFixed(1),
  commandsPerSecond: +(stats.moves / elapsed).toFixed(1), pollsPerSecond: +(stats.polls / elapsed).toFixed(1),
  commandMs: { p50: +pct(stats.commands, .5).toFixed(1), p95: +pct(stats.commands, .95).toFixed(1), p99: +pct(stats.commands, .99).toFixed(1), max: +Math.max(...stats.commands).toFixed(1) },
  gamesFinished: stats.games, warmUpSeconds: WARM,
  serverCpuPercentOfOneCore: end && startCpu ? +((end.ticks - startCpu.ticks) / 100 / elapsed * 100).toFixed(1) : undefined,
  serverPeakRssMb: pidArg ? +peakRss.toFixed(0) : undefined,
  errors: Object.fromEntries(stats.errors),
}, null, 1))
process.exit(0)
