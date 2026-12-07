import { createHash } from 'node:crypto'
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http'
import { EventEmitter } from 'node:events'
import { createReadStream, readFileSync } from 'node:fs'
import { readFile, stat } from 'node:fs/promises'
import { resolve, sep, extname } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { Daily } from './daily'
import { ScheduledEvents } from './events'
import { RoomError, Rooms, type Seat } from './rooms'
import { Ratings, START } from './ratings'
import { localStore, tursoStore } from './store'
import { Tournaments } from './tournaments'

const db = new DatabaseSync(process.env.TOUCH_DB || 'touch-rooms.sqlite')
// Browser tests can deal a fixed position (TOUCH_DEAL names a JSON game state) to reach the end of a round quickly.
const fixture = process.env.TOUCH_DEAL
const testDeal = fixture ? () => JSON.parse(readFileSync(fixture, 'utf8')) : undefined
const rooms = new Rooms(db, testDeal)
const daily = new Daily(db)
const updates = new EventEmitter()
// Both players and any spectators wait on a room; spectators are capped per room below.
updates.setMaxListeners(0)
const watchers = new Map<string, number>()
const MAX_WATCHERS = 50
rooms.onRevision = id => { updates.emit(id) }
const tournaments = new Tournaments(db, (seats, profiles, tournament) => rooms.open(seats, profiles, tournament))
tournaments.onChange = id => { updates.emit('T' + id) }
// Ratings live in Turso when TURSO_URL and TURSO_TOKEN are set (they survive the free server's wiped disk), else in the local file.
const ratings = new Ratings(process.env.TURSO_URL && process.env.TURSO_TOKEN
  ? tursoStore(process.env.TURSO_URL, process.env.TURSO_TOKEN) : localStore(db))
console.log('Ratings are stored ' + (ratings.kind === 'turso' ? 'in Turso' : 'in the local database'))
// Public events the owner schedules (TOUCH_ADMIN_KEY); seeding reads each player's rating.
const events = new ScheduledEvents(db, tournaments, async digest => (await ratings.mine(digest))?.rating)
let sweeping = false
setInterval(()=>{ if (sweeping) return; sweeping = true; events.sweep().finally(()=>{ sweeping = false }) },1000).unref()
rooms.onRoundEnd = (room, info, end) => {
  if (info.tournament) tournaments.finished(info.tournament, room, end)
  else if (info.rated) ratings.record(info.seats, info.profiles, end)
    .then(change => rooms.rated(room, info.round, change), error => console.error('Rating update failed:', error instanceof Error ? error.message : error))
}
rooms.onRatedOpen = (room, seats) => {
  Promise.all(seats.map(digest => ratings.mine(digest)))
    .then(rows => rooms.seated(room, [0, 1].map(i => ({ rating: rows[i]?.rating ?? START, tier: rows[i]?.tier ?? null })) as [Seat, Seat]),
      error => console.error('Rating lookup failed:', error instanceof Error ? error.message : error))
}
/** The ratings read from Turso; a failure there is a temporary 503, never a crash. */
async function rating<T>(work: () => Promise<T>) {
  try { return await work() } catch (error) {
    console.error('Ratings unavailable:', error instanceof Error ? error.message : error)
    throw new RoomError(503, 'Ratings unavailable')
  }
}
/** Holds a long poll until the room changes (true) or 15 s pass or the client goes away (false). */
function changeOf(id:string, res:ServerResponse) {
  return new Promise<boolean>(resolve=>{
    function finish(changed:boolean) {
      clearTimeout(timer)
      updates.off(id,wake)
      res.off('close',closed)
      resolve(changed)
    }
    const wake=()=>finish(true)
    const closed=()=>finish(false)
    const timer=setTimeout(closed,15_000)
    updates.once(id,wake)
    res.once('close',closed)
  })
}
setInterval(()=>rooms.sweep(),1000).unref()
setInterval(()=>{ tournaments.sweep() },60_000).unref()
const root = resolve('dist')
const types: Record<string,string> = {'.js':'application/javascript','.css':'text/css','.svg':'image/svg+xml','.webp':'image/webp','.html':'text/html','.apk':'application/vnd.android.package-archive'}
async function bodyOf(req:IncomingMessage) {
  const chunks:Buffer[]=[]
  let size=0
  for await (const chunk of req) {
    size+=chunk.length
    if (size>2048) throw new RoomError(413,'Invalid room request')
    chunks.push(chunk)
  }
  try {
    const body=JSON.parse(Buffer.concat(chunks).toString() || '{}')
    if (!body || typeof body!=='object' || Array.isArray(body)) throw new Error()
    return body as Record<string,unknown>
  } catch { throw new RoomError(400,'Invalid room request') }
}
const server = createServer(async (req,res) => {
  res.setHeader('Cache-Control','no-store')
  res.setHeader('Referrer-Policy','no-referrer')
  res.setHeader('X-Content-Type-Options','nosniff')
  try {
    const url = new URL(req.url || '/', 'http://localhost')
    const origin = req.headers.origin
    // The game's own sites: GitHub Pages and, during the move, Cloudflare.
    if (origin === 'https://gilmilberg1.github.io' || origin === 'https://touch.gilmilberg1.workers.dev') {
      res.setHeader('Access-Control-Allow-Origin',origin)
      res.setHeader('Access-Control-Allow-Headers','authorization,content-type')
      res.setHeader('Access-Control-Allow-Methods','GET,POST,OPTIONS')
      res.setHeader('Vary','Origin')
    }
    if (req.method === 'OPTIONS') { res.writeHead(204).end(); return }
    if (url.pathname === '/api/matchmaking') {
      if (req.method !== 'POST') throw new RoomError(405,'Invalid matchmaking request')
      const token = req.headers.authorization?.replace(/^Bearer /,'') || ''
      res.setHeader('Content-Type','application/json')
      res.end(JSON.stringify(rooms.match(token,await bodyOf(req))))
      return
    }
    const day = /^\/api\/daily\/(\d{4}-\d{2}-\d{2})$/.exec(url.pathname)
    if (day) {
      const token = req.headers.authorization?.replace(/^Bearer /,'') || ''
      if (req.method !== 'GET' && req.method !== 'POST') throw new RoomError(405,'Invalid daily request')
      const board = req.method === 'POST' ? daily.submit(day[1],token,await bodyOf(req)) : daily.board(day[1],token)
      res.setHeader('Content-Type','application/json')
      res.end(JSON.stringify(board))
      return
    }
    const admin = /^\/api\/admin\/events(?:\/([a-f0-9]{24})\/cancel)?$/.exec(url.pathname)
    if (admin) {
      const key = req.headers.authorization?.replace(/^Bearer /, '') || ''
      const result = admin[1] ? (req.method === 'POST' ? events.cancel(key, admin[1]) : null)
        : req.method === 'GET' ? events.list(key) : req.method === 'POST' ? events.schedule(key, await bodyOf(req)) : null
      if (!result) throw new RoomError(405, 'Invalid event request')
      res.setHeader('Content-Type', 'application/json')
      res.end(JSON.stringify(result))
      return
    }
    const event = /^\/api\/events\/(next|[a-f0-9]{24})(?:\/(join))?$/.exec(url.pathname)
    if (event) {
      const [, id, op] = event
      if (req.method !== (op ? 'POST' : 'GET') || (id === 'next' && op)) throw new RoomError(405, 'Invalid event request')
      const token = req.headers.authorization?.replace(/^Bearer /, '') || ''
      const result = id === 'next' ? events.next(token) : op ? events.join(id, token, await bodyOf(req)) : events.get(id, token)
      res.setHeader('Content-Type', 'application/json')
      res.end(JSON.stringify(result))
      return
    }
    const cup = /^\/api\/tournaments(?:\/([a-f0-9]{32})(?:\/(join|leave|start))?)?$/.exec(url.pathname)
    if (cup) {
      const [,id,op] = cup
      const token = req.headers.authorization?.replace(/^Bearer /,'') || ''
      let result
      if (!id) {
        if (req.method !== 'POST') throw new RoomError(405,'Invalid tournament request')
        result = tournaments.create(token,await bodyOf(req))
      } else if (op) {
        if (req.method !== 'POST') throw new RoomError(405,'Invalid tournament request')
        const body = await bodyOf(req)
        result = op === 'join' ? tournaments.join(id,token,body) : op === 'leave' ? tournaments.leave(id,token) : tournaments.start(id,token)
      } else {
        if (req.method !== 'GET') throw new RoomError(405,'Invalid tournament request')
        const since = Number(url.searchParams.get('since') ?? -1)
        result = tournaments.get(id,token,since)
        if (url.searchParams.get('wait')==='1' && result.revision===since) {
          const changed = await changeOf('T'+id,res)
          if (res.destroyed) return
          if (changed) result = tournaments.get(id,token,since)
        }
      }
      res.setHeader('Content-Type','application/json')
      res.end(JSON.stringify(result))
      return
    }
    if (url.pathname === '/api/rating' || url.pathname === '/api/leaderboard') {
      if (req.method !== 'GET') throw new RoomError(405,'Invalid rating request')
      let result
      if (url.pathname === '/api/leaderboard') result = await rating(() => ratings.leaderboard())
      else {
        const token = req.headers.authorization?.replace(/^Bearer /,'') || ''
        if (!/^[a-f0-9]{64}$/.test(token)) throw new RoomError(401,'Invalid rating request')
        const digest = createHash('sha256').update(token).digest('hex')
        result = { player: await rating(() => ratings.mine(digest)) }
      }
      res.setHeader('Content-Type','application/json')
      res.end(JSON.stringify(result))
      return
    }
    if (url.pathname === '/api/live') {
      if (req.method !== 'GET') throw new RoomError(405,'Invalid room request')
      res.setHeader('Content-Type','application/json')
      res.end(JSON.stringify(rooms.live()))
      return
    }
    if (url.pathname.startsWith('/api/')) {
      const match = /^\/api\/rooms\/([a-f0-9]{32})\/(create|join|state|command|info|rematch|leave|watch)$/.exec(url.pathname)
      if (!match) throw new RoomError(404,'Room expired')
      const [,id,op] = match
      if (req.method !== (op === 'state' || op === 'info' || op === 'watch' ? 'GET' : 'POST')) throw new RoomError(405,'Invalid room request')
      if (op === 'info') {
        res.setHeader('Content-Type','application/json')
        res.end(JSON.stringify(rooms.info(id)))
        return
      }
      if (op === 'watch') {
        const since = Number(url.searchParams.get('since') ?? -1)
        let result = rooms.watch(id,since)
        if (url.searchParams.get('wait')==='1' && result.revision===since) {
          const count = watchers.get(id) ?? 0
          if (count >= MAX_WATCHERS) throw new RoomError(503,'Too many spectators')
          watchers.set(id,count+1)
          const changed = await changeOf(id,res).finally(()=>{
            const left=(watchers.get(id) ?? 1)-1
            if (left>0) watchers.set(id,left); else watchers.delete(id)
          })
          if (res.destroyed) return
          if (changed) result=rooms.watch(id,since)
        }
        res.setHeader('Content-Type','application/json')
        res.end(JSON.stringify({...result,waitSupported:true}))
        return
      }
      const body=await bodyOf(req)
      const token = req.headers.authorization?.replace(/^Bearer /,'') || ''
      const since = Number(url.searchParams.get('since') ?? -1)
      let result = rooms.request(id,token,op,body,since)
      if (op==='state' && url.searchParams.get('wait')==='1' && result.revision===since) {
        // Register synchronously after the revision check so no intervening move is lost.
        const changed = await changeOf(id,res)
        if (res.destroyed) return
        if (changed) result=rooms.request(id,token,'state',{},since)
      }
      res.setHeader('Content-Type','application/json')
      res.end(JSON.stringify({...result,waitSupported:true}))
      return
    }
    if (url.pathname === '/') { res.writeHead(302,{Location:'/TOUCH/'}).end(); return }
    if (req.method !== 'GET' || !url.pathname.startsWith('/TOUCH/')) throw new RoomError(404,'Not found')
    const path = resolve(root,'.'+decodeURIComponent(url.pathname.slice(6)))
    if (path === root) {
      const html = await readFile(resolve(root,'index.html'),'utf8')
      res.setHeader('Content-Type','text/html; charset=utf-8')
      res.end(html.replace('</head>','<meta name="touch-rooms" content="enabled"></head>'))
      return
    }
    if (!path.startsWith(root+sep) || !(await stat(path).catch(()=>null))?.isFile()) throw new RoomError(404,'Not found')
    res.setHeader('Content-Type',types[extname(path)] ?? 'application/octet-stream')
    if (url.pathname.startsWith('/TOUCH/assets/')) res.setHeader('Cache-Control','public, max-age=31536000, immutable')
    createReadStream(path).on('error',()=>res.destroy()).pipe(res)
  } catch (error) {
    const known = error instanceof RoomError
    res.writeHead(known ? error.status : 500,{'Content-Type':'application/json'})
    res.end(JSON.stringify({error:known ? error.message : 'Room service unavailable'}))
  }
})
server.requestTimeout = 10_000
server.listen(Number(process.env.PORT || 4184),process.env.HOST || '127.0.0.1')
