import { createHash } from 'node:crypto'
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http'
import { EventEmitter } from 'node:events'
import { createReadStream, readFileSync } from 'node:fs'
import { readFile, stat } from 'node:fs/promises'
import { resolve, sep, extname } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { Accounts, eraseAllPlayers, erasePlayer, googleKeys, googleProfile, verifyGoogle, type GoogleClaims } from './accounts'
import { Admin } from './admin'
import { Moderation, type Area } from './moderation'
import { MatchError, profileHooks, readProfile } from './matchmaking'
import { Daily } from './daily'
import { Durable } from './durable'
import { ScheduledEvents } from './events'
import { MonthlyCups } from './monthly'
import { RoomError, Rooms, type Seat } from './rooms'
import { Ratings, START } from './ratings'
import { Settings } from './settings'
import { localStore, tursoStore } from './store'
import { Telemetry } from './telemetry'
import { isBot, Tournaments } from './tournaments'
import { Wallet } from './wallet'
import { EARN } from '../src/ui/shopItems'
import { ClientErrors } from './clientErrors'
import { Live } from './live'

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
const store = process.env.TURSO_URL && process.env.TURSO_TOKEN ? tursoStore(process.env.TURSO_URL, process.env.TURSO_TOKEN) : localStore(db)
const ratings = new Ratings(store)
console.log('Ratings are stored ' + (ratings.kind === 'turso' ? 'in Turso' : 'in the local database'))
// What the owner manages (events, settings, the activity feed) is mirrored to the same durable store.
const durable = new Durable(store)
const settings = new Settings(durable)
const telemetry = new Telemetry(store)
const clientErrors = new ClientErrors()
// Public events the owner schedules (TOUCH_ADMIN_KEY); seeding reads each player's rating.
const events = new ScheduledEvents(db, tournaments, async digest => (await ratings.mine(digest))?.rating, durable)
// The monthly cup: registration in the first week, a knockout round a day, the final on the last Sunday.
const monthly = new MonthlyCups(db, (seats, profiles, tag, options) => rooms.open(seats, profiles, tag, options),
  (room, since) => rooms.seenSince(room, since), (room, seat) => rooms.decide(room, seat), durable)
monthly.onDone = (state, prize) => {
  for (const entrant of state.entrants) if (!isBot(entrant.digest)) void wallet.credit(entrant.digest, 'event', 'monthly:' + state.id, EARN.eventSeat)
  if (prize) {
    void wallet.credit(prize, 'event-champion', 'monthly:' + state.id, EARN.eventChampion)
    void wallet.credit(prize, 'champion', 'monthly:' + state.id, EARN.championCoin, 'champion')
  }
}
const version = (JSON.parse(readFileSync('package.json', 'utf8')) as { version: string }).version
// The owner's moderation: blocks are enforced below, forced names wherever a player's profile is read.
const moderation = new Moderation(durable)
profileHooks.rename = digest => moderation.nameOf(digest)
profileHooks.seen = (digest, profile) => telemetry.named(digest, profile)
const guard = (token: string, area: Area) => { if (/^[a-f0-9]{64}$/.test(token)) moderation.check(createHash('sha256').update(token).digest('hex'), area) }
// Coins earned by playing, kept by device identity next to the ratings.
// TOUCH_TEST_COINS is set on the preview server only, never in production.
const wallet = new Wallet(store, Date.now, Number(process.env.TOUCH_TEST_COINS) || 0)
const live = new Live(version)
wallet.onChange = digest => live.player(digest, 'wallet')
// Optional accounts ("Save progress with Google") when GOOGLE_CLIENT_ID and ACCOUNT_SECRET (32+ characters) are set.
const googleClient = process.env.GOOGLE_CLIENT_ID?.trim() || ''
const accounts = googleClient && (process.env.ACCOUNT_SECRET ?? '').length >= 32 ? new Accounts(store, process.env.ACCOUNT_SECRET!) : null
const signingKeys = googleKeys()
console.log('Accounts are ' + (accounts ? 'on (Google)' : 'off'))
const admin = new Admin({ events, monthly, settings, telemetry, rooms, tournaments, durable, version, started: Date.now(), moderation, ratings, wallet, accounts,
  resetPlayers: async () => { await eraseAllPlayers(store); daily.eraseAll(); telemetry.forgetNames(); ratings.forget() } })
const digestOf = (token: string) => createHash('sha256').update(token).digest('hex')
rooms.onGameEnd = game => {
  telemetry.game({ kind: game.tournament ? (tournaments.isEvent(game.tournament) ? 'event' : 'tournament') : game.rated ? 'rated' : 'friend',
    result: game.draw ? 'draw' : 'done' })
  // A first game with a person completes an invitation (friend tables included); bots do not count.
  if (!game.bot) for (const digest of game.seats) void wallet.played(digest)
  // A rated or scheduled-event game won against a person counts toward items that need wins.
  if (!game.bot && !game.draw && game.winner !== undefined && game.winner !== null && (game.rated || (game.tournament && tournaments.isEvent(game.tournament)))) {
    const digest = game.seats[game.winner]
    if (digest && !isBot(digest)) void wallet.win(digest, game.tournament ? 'event' : 'rated', game.room + ':' + game.round)
  }
  // Only rated rounds pay here (both players); events pay when they end. Friend tables and private cups pay nothing.
  if (game.tournament || game.bot || !game.rated) return
  const ref = game.room + ':' + game.round
  game.seats.forEach((digest, seat) => { void wallet.credit(digest, 'rated', ref, game.winner === seat ? EARN.ratedWin : EARN.ratedOther) })
}
tournaments.onDone = state => {
  // Scheduled events only: a private tournament someone opened pays nothing.
  if (!state.event) return
  const champion = state.entrants[state.champion!]?.digest
  for (const entrant of state.entrants) if (!isBot(entrant.digest)) void wallet.credit(entrant.digest, 'event', state.event, EARN.eventSeat)
  if (champion) {
    void wallet.credit(champion, 'event-champion', state.event, EARN.eventChampion)
    void wallet.credit(champion, 'champion', state.event, EARN.championCoin, 'champion')
  }
}
setInterval(()=>{ void durable.flush() },1000).unref()
setInterval(()=>{ void telemetry.flush() },60_000).unref()
// A restart loses the local disk on the free server: bring back what the owner set up, then start the event clock.
// Tables in play when the server stopped come back too (saved at shutdown), then leave the durable store.
const restoreRooms = durable.all<Record<string, unknown>>('room').then(saved => {
  const count = rooms.restoreLive(saved.map(row => row.value))
  for (const row of saved) durable.remove('room', row.id)
  if (saved.length) console.log(`Restored ${count} of ${saved.length} live tables`)
}).catch(error => console.error('Table restore failed:', error instanceof Error ? error.message : error))
const restored = Promise.all([events.restore(), settings.restore(), admin.restore(), moderation.restore(), restoreRooms, monthly.restore()])
  .then(([counts]) => console.log(`Restored ${counts.events} events and ${counts.cups} running tournaments`),
    error => console.error('Restore failed:', error instanceof Error ? error.message : error))
let sweeping = false
void restored.then(() => setInterval(()=>{ if (sweeping) return; sweeping = true; try { monthly.sweep() } catch (error) { console.error('Cup sweep failed:', error instanceof Error ? error.message : error) }; events.sweep().finally(()=>{ sweeping = false }) },1000).unref())
for (const signal of ['SIGTERM', 'SIGINT'] as const) process.once(signal, () => {
  live.closeAll()
  // Keep the tables in play: a deploy or a restart should not end anyone's game.
  try {
    const live = rooms.saveLive()
    for (const row of live) durable.put('room', String(row.id), row)
    if (live.length) console.log(`Saving ${live.length} live tables`)
  } catch (error) { console.error('Table save failed:', error instanceof Error ? error.message : error) }
  Promise.all([durable.flush(), telemetry.flush()]).finally(() => process.exit(0))
  setTimeout(() => process.exit(0), 5000).unref()
})
rooms.onRoundEnd = (room, info, end) => {
  if (monthly.isCupRoom(info.tournament)) monthly.finished(room, end)
  else if (info.tournament) tournaments.finished(info.tournament, room, end)
  else if (info.rated) ratings.record(info.seats, info.profiles, end)
    .then(change => { rooms.rated(room, info.round, change); for (const digest of info.seats) live.player(digest, 'rating') }, error => console.error('Rating update failed:', error instanceof Error ? error.message : error))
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
/** The wallet's store: refusals (no coins, owned already) pass through; a store failure is a temporary 503. */
async function coins<T>(work: () => Promise<T>) {
  try { return await work() } catch (error) {
    if (error instanceof RoomError) throw error
    console.error('Wallet unavailable:', error instanceof Error ? error.message : error)
    throw new RoomError(503, 'Wallet unavailable')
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
async function bodyOf(req:IncomingMessage, limit=2048) {
  const chunks:Buffer[]=[]
  let size=0
  for await (const chunk of req) {
    size+=chunk.length
    if (size>limit) throw new RoomError(413,'Invalid room request')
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
    const json = (value: unknown) => { res.setHeader('Content-Type','application/json'); res.end(JSON.stringify(value)) }
    const bearer = req.headers.authorization?.replace(/^Bearer /,'') || ''
    if (url.pathname === '/api/config') {
      if (req.method !== 'GET') throw new RoomError(405,'Invalid request')
      // The version lets an outside check confirm which build this server runs.
      return json({ ...settings.publicConfig(), version, account: accounts ? { google: googleClient } : null })
    }
    if (url.pathname === '/api/updates') {
      // The live channel: one open stream per game, keyed by the player's token like the wallet.
      if (req.method !== 'GET') throw new RoomError(405,'Invalid request')
      if (!/^[a-f0-9]{64}$/.test(bearer)) throw new RoomError(401,'Invalid live request')
      live.open(req, res, digestOf(bearer))
      return
    }
    // Whatever changes shared state is announced on the live channel once it has succeeded.
    if (req.method === 'POST') res.once('finish', () => {
      if (res.statusCode >= 300) return
      if (url.pathname.startsWith('/api/admin')) { live.all('config'); live.all('events') }
      else if (/^\/api\/(events|monthly|tournaments)\b/.test(url.pathname)) live.all('events')
    })
    if (url.pathname === '/api/hello' || url.pathname === '/api/stat') {
      if (req.method !== 'POST') throw new RoomError(405,'Invalid request')
      const body = await bodyOf(req)
      return json(url.pathname === '/api/hello' ? await telemetry.hello(bearer, body) : telemetry.report(bearer, body))
    }
    if (url.pathname === '/api/error') {
      if (req.method !== 'POST') throw new RoomError(405,'Invalid request')
      return json(clientErrors.report(await bodyOf(req, 1024)))
    }
    if (url.pathname.startsWith('/api/admin/') || url.pathname === '/api/admin') {
      if (req.method !== 'GET' && req.method !== 'POST') throw new RoomError(405,'Invalid request')
      const address = String(req.headers['x-forwarded-for'] ?? '').split(',')[0].trim() || req.socket.remoteAddress || ''
      return json(await admin.handle(req.method, url.pathname, bearer, address, () => bodyOf(req, 8192)))
    }
    if (url.pathname === '/api/matchmaking') {
      if (req.method !== 'POST') throw new RoomError(405,'Invalid matchmaking request')
      settings.gate('matchmaking')
      const token = req.headers.authorization?.replace(/^Bearer /,'') || ''
      res.setHeader('Content-Type','application/json')
      const body = await bodyOf(req)
      // A heartbeat without an action is a search too.
      if ((body.action ?? 'search') === 'search') guard(token, 'rated')
      res.end(JSON.stringify(rooms.match(token,body)))
      return
    }
    const day = /^\/api\/daily\/(\d{4}-\d{2}-\d{2})$/.exec(url.pathname)
    if (day) {
      const token = req.headers.authorization?.replace(/^Bearer /,'') || ''
      if (req.method !== 'GET' && req.method !== 'POST') throw new RoomError(405,'Invalid daily request')
      if (req.method === 'POST') { settings.gate('daily'); guard(token, 'daily') }
      const body = req.method === 'POST' ? await bodyOf(req) : {}
      const board = req.method === 'POST' ? daily.submit(day[1],token,body) : daily.board(day[1],token)
      if (req.method === 'POST') { telemetry.game({ kind: 'daily', result: 'done' }); void wallet.credit(digestOf(token), 'daily', day[1], board.you?.won ? EARN.dailyWin : EARN.dailyPlayed) }
      res.setHeader('Content-Type','application/json')
      res.end(JSON.stringify(board))
      return
    }
    const event = /^\/api\/events\/(next|[a-f0-9]{24})(?:\/(join))?$/.exec(url.pathname)
    if (event) {
      const [, id, op] = event
      if (req.method !== (op ? 'POST' : 'GET') || (id === 'next' && op)) throw new RoomError(405, 'Invalid event request')
      const token = req.headers.authorization?.replace(/^Bearer /, '') || ''
      if (op) settings.gate('events')
      const result = id === 'next' ? (settings.open('events') ? events.next(token) : { event: null })
        : op ? events.join(id, token, await bodyOf(req), digest => moderation.check(digest, 'events')) : events.get(id, token)
      res.setHeader('Content-Type', 'application/json')
      res.end(JSON.stringify(result))
      return
    }
    const month = /^\/api\/monthly(?:\/(join|hours|confirm))?$/.exec(url.pathname)
    if (month) {
      const [, op] = month
      if (req.method !== (op ? 'POST' : 'GET')) throw new RoomError(405, 'Invalid cup request')
      const token = req.headers.authorization?.replace(/^Bearer /, '') || ''
      if (op) settings.gate('events')
      const body = op ? await bodyOf(req) : {}
      const result = !op ? (settings.open('events') ? monthly.view(token) : { cup: null })
        : op === 'join' ? monthly.join(token, body, digest => moderation.check(digest, 'events'))
        : op === 'hours' ? monthly.hours(token, body) : monthly.confirm(token)
      res.setHeader('Content-Type', 'application/json')
      res.end(JSON.stringify(result))
      return
    }
    const cup = /^\/api\/tournaments(?:\/([a-f0-9]{32})(?:\/(join|leave|start))?)?$/.exec(url.pathname)
    if (cup) {
      const [,id,op] = cup
      const token = req.headers.authorization?.replace(/^Bearer /,'') || ''
      let result
      if (req.method === 'POST' && op !== 'leave') { settings.gate('tournaments'); if (op !== 'start') guard(token, 'tournaments') }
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
    const purse = /^\/api\/wallet(?:\/(sync|earn|buy|today|claim|invite|invited|gift))?$/.exec(url.pathname)
    if (purse) {
      const [, op] = purse
      if (req.method !== (op && op !== 'today' && op !== 'invite' ? 'POST' : 'GET')) throw new RoomError(405, 'Invalid wallet request')
      const token = req.headers.authorization?.replace(/^Bearer /,'') || ''
      if (!/^[a-f0-9]{64}$/.test(token)) throw new RoomError(401, 'Invalid wallet request')
      const digest = digestOf(token)
      if (op) guard(token, 'wallet')
      const body = op && op !== 'today' && op !== 'invite' ? await bodyOf(req) : {}
      // The wallet lives in Turso: a failure there is a temporary 503; the game keeps unsent coins and tries again.
      const result = await coins(async () => {
        if (op === 'today') return wallet.today(digest)
        if (op === 'invite') return wallet.invite(digest)
        if (op === 'invited') return { accepted: await wallet.accept(digest, body.code) }
        if (op === 'claim') { const added = await wallet.claim(digest, body.id); return { ...await wallet.view(digest), added, today: await wallet.today(digest) } }
        if (op === 'sync') await wallet.sync(digest, body)
        if (op === 'gift') { const given = await wallet.gift(digest, body.item); return { ...await wallet.view(digest), given } }
        const added = op === 'earn' ? await wallet.earn(digest, body) : 0
        const bought = op === 'buy' ? await wallet.buy(digest, body.item, body.price) : undefined
        return { ...await wallet.view(digest), ...(op === 'earn' ? { added } : {}), ...(bought ? { bought } : {}) }
      })
      json(result)
      return
    }
    // A player's chosen name (the name step or Settings): checked like every profile, then kept for the leaderboard,
    // the owner's player list and a Google sign-in on another device.
    if (url.pathname === '/api/profile') {
      if (req.method !== 'POST') throw new RoomError(405, 'Invalid request')
      if (!/^[a-f0-9]{64}$/.test(bearer)) throw new RoomError(401, 'Invalid player')
      guard(bearer, 'wallet')
      const body = await bodyOf(req)
      const digest = digestOf(bearer)
      let profile: ReturnType<typeof readProfile>
      try { profile = readProfile(body.profile, digest, false) } catch (error) {
        throw error instanceof MatchError ? new RoomError(error.status, error.message) : error
      }
      if (!profile) throw new RoomError(400, 'Invalid player name')
      await ratings.rename(digest, profile.name)
      return json({ profile })
    }
    const account = /^\/api\/account(?:\/(google|delete))?$/.exec(url.pathname)
    if (account) {
      const [, op] = account
      if (req.method !== (op ? 'POST' : 'GET')) throw new RoomError(405, 'Invalid request')
      if (!/^[a-f0-9]{64}$/.test(bearer)) throw new RoomError(401, 'Invalid player')
      if (op === 'delete') {
        daily.erase(bearer)
        return json(await coins(() => accounts ? accounts.erase(bearer) : erasePlayer(store, digestOf(bearer))))
      }
      if (!op) return json(accounts ? await coins(() => accounts.status(bearer)) : { linked: false, provider: null })
      if (!accounts) throw new RoomError(503, 'Saving progress is not available')
      guard(bearer, 'wallet')
      const body = await bodyOf(req)
      // One line per attempt (no ids or tokens), so a failed sign-in on a phone can be traced in the server log.
      let result: Awaited<ReturnType<Accounts['signIn']>>, claims: GoogleClaims
      try {
        claims = await verifyGoogle(String(body.credential ?? ''), googleClient, signingKeys)
        result = await coins(() => accounts.signIn(bearer, claims, body.adopt === true))
      } catch (error) {
        console.log('Account sign-in failed: ' + (error instanceof Error ? error.message : String(error)))
        throw error
      }
      console.log('Account sign-in: ' + result.status)
      // Whether this device's guest has anything to leave behind; the game asks before switching only then.
      if (result.status === 'exists') return json({ ...result, progress: await wallet.hasProgress(digestOf(bearer)).catch(() => true) })
      // A device that takes over a saved player also gets that player's name, so the lobby shows it at once. A player
      // with no name yet is named after their Google account (the game keeps a name the player already chose).
      if (result.status === 'switched') {
        // The newest name that player chose (seen with every profile the server reads), else their rated name.
        const device = await telemetry.device(digestOf(result.token)).catch(() => null)
        const mine = device?.name && device.tag ? device : await ratings.mine(digestOf(result.token)).catch(() => null)
        return json({ ...result, profile: mine?.name && mine.tag ? { name: mine.name, tag: mine.tag } : googleProfile(claims) })
      }
      if (result.status !== 'saved') return json(result)
      const named = googleProfile(claims)
      telemetry.namedIfUnnamed(digestOf(bearer), named)
      return json({ ...result, profile: named })
    }
    if (url.pathname === '/api/live') {
      if (req.method !== 'GET') throw new RoomError(405,'Invalid room request')
      res.setHeader('Content-Type','application/json')
      res.end(JSON.stringify(settings.open('watch') ? rooms.live() : { games: [] }))
      return
    }
    if (url.pathname.startsWith('/api/')) {
      // Right after a restart, wait until the saved tables are back, so a player is not told their table expired.
      await restoreRooms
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
        settings.gate('watch')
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
      // Maintenance closes new friend tables; tables already in play go on.
      if ((op === 'create' || op === 'join') && settings.get().maintenance) throw new RoomError(503,'TOUCH is under maintenance')
      if (op === 'create' || op === 'join') guard(token, 'rooms')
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
void restored.then(() => server.listen(Number(process.env.PORT || 4184),process.env.HOST || '127.0.0.1'))
