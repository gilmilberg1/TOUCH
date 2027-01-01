import { randomBytes } from 'node:crypto'
import { ACHIEVEMENT_COINS, EARN, bundle, priceToday, winsFor, shopItem, type Currency, type Level, type LedgerEntry, type ShopKind, type WalletView } from '../src/ui/shopItems'
import { zoneDay } from './clock'
import { dayBefore, restDay } from '../src/rest'
import { RoomError } from './rooms'
import type { Row, Store } from './store'

const DIGEST = /^[a-f0-9]{64}$/
const LEVELS: readonly Level[] = ['easy', 'normal', 'hard', 'expert']
const num = (value: unknown) => Number(value ?? 0)
const entry = (row: Row): LedgerEntry => ({ reason: String(row.reason), ref: String(row.ref), delta: num(row.delta), at: num(row.at),
  ...(row.currency && row.currency !== 'coins' ? { currency: String(row.currency) as Currency } : {}) })
/** The wallets column that holds each coin's balance. */
const COLUMN: Record<Currency, string> = { coins: 'coins', ace: 'ace', champion: 'champion' }
type Balances = Record<Currency, number>

/** Why coins moved. `source` is `play` or `grant` today; `iap` is reserved for coin packs, which do not exist. */
export type Reason = 'welcome' | 'computer' | 'achievement' | 'daily' | 'rated' | 'friend' | 'event' | 'event-champion' | 'champion' | 'cup' | 'buy' | 'grant' | 'login' | 'mission' | 'invite' | 'week'
/** Coins for each day of a login run; day 7 is the week's prize, then the run starts again. */
export const LOGIN_REWARDS = [2, 3, 4, 5, 6, 8, 15]
/**
 * The day's missions, each checked against what the server itself saw today. Since the store review (2.0.169) a game
 * against the computer counts too: "play" is any game (online, against the computer, or the daily deal) and "win" a
 * win that counts toward items (online, or against the computer at Normal or above).
 */
const MISSIONS: { id: string; reward: number }[] = [{ id: 'daily', reward: 3 }, { id: 'play', reward: 5 }, { id: 'win', reward: 8 }]
/** The weekly goal: coins for playing on 3 days of the week (Sunday to Saturday), and more for 5. */
export const WEEK_GOALS = [{ id: 'week3', days: 3, reward: 20 }, { id: 'week5', days: 5, reward: 30 }] as const
/** The five wave backs; after the first win the player picks one as a gift. */
export const GIFT_BACKS = ['back:silk', 'back:tealstone', 'back:amethystwave', 'back:pearl', 'back:hologram'] as const
/** The Sunday that starts a date's week (YYYY-MM-DD). */
export function weekStart(day: string) {
  const [y, m, d] = day.split('-').map(Number)
  const date = new Date(Date.UTC(y, m - 1, d))
  return new Date(Date.UTC(y, m - 1, d - date.getUTCDay())).toISOString().slice(0, 10)
}
export type InviteView = { code: string; joined: number; paid: number; reward: number; limit: number }
/** Invitation codes: no 0/O or 1/I, easy to read aloud. */
const INVITE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
export type TodayView = { day: string; login: { day: number; rewards: number[]; claimed: boolean }
  missions: { id: string; reward: number; done: boolean; claimed: boolean }[]
  week: { start: string; days: number; goals: { id: string; days: number; reward: number; claimed: boolean }[] } }
const DAILY_CAPS: Partial<Record<Reason, number>> = { computer: EARN.computerCap, rated: EARN.ratedCap }

/**
 * Each device's coins and what it bought, by device identity (the digest of its token), in the durable store.
 * Every credit is written once in a ledger keyed by (device, reason, reference), so a game, a day or an
 * achievement is never paid twice, even when the game sends it again after losing its connection.
 */
export class Wallet {
  /** Called after a player's balance or owned items changed, so their open games can update live. */
  onChange: (digest: string) => void = () => {}
  private schema?: Promise<void>
  private queue: Promise<unknown> = Promise.resolve()
  /**
   * `testCoins` is for the preview server only (TOUCH_TEST_COINS): every wallet is topped up to this
   * many coins whenever it falls below half, so the owner can buy everything and watch the packs open.
   */
  constructor(private store: Store, private now = Date.now, private testCoins = 0) {}
  private ready() {
    this.schema ??= (async () => {
      await this.store.query('CREATE TABLE IF NOT EXISTS wallets (digest TEXT PRIMARY KEY, coins INTEGER NOT NULL, earned INTEGER NOT NULL, spent INTEGER NOT NULL, migrated INTEGER NOT NULL, created INTEGER NOT NULL, updated INTEGER NOT NULL)')
      await this.store.query('CREATE TABLE IF NOT EXISTS owned (digest TEXT NOT NULL, item TEXT NOT NULL, how TEXT NOT NULL, at INTEGER NOT NULL, PRIMARY KEY (digest, item))')
      await this.store.query('CREATE TABLE IF NOT EXISTS ledger (digest TEXT NOT NULL, reason TEXT NOT NULL, ref TEXT NOT NULL, delta INTEGER NOT NULL, source TEXT NOT NULL, day TEXT NOT NULL, at INTEGER NOT NULL, note TEXT, PRIMARY KEY (digest, reason, ref))')
      await this.store.query('CREATE INDEX IF NOT EXISTS ledger_day ON ledger(digest, day)')
      await this.store.query('CREATE TABLE IF NOT EXISTS invites (code TEXT PRIMARY KEY, digest TEXT NOT NULL UNIQUE, at INTEGER NOT NULL)')
      await this.store.query('CREATE TABLE IF NOT EXISTS referrals (invitee TEXT PRIMARY KEY, inviter TEXT NOT NULL, id TEXT NOT NULL, at INTEGER NOT NULL, paid INTEGER NOT NULL DEFAULT 0)')
      // Wins that open items needing them: rated and event games won against a person, and games won against the
      // computer at Normal or above. Kept apart from the ledger, because the daily pay limits do not limit them.
      await this.store.query('CREATE TABLE IF NOT EXISTS wins (digest TEXT NOT NULL, ref TEXT NOT NULL, kind TEXT NOT NULL, count INTEGER NOT NULL, at INTEGER NOT NULL, PRIMARY KEY (digest, ref))')
      // The days each player played any game (online, against the computer, the daily deal): for the missions and
      // the weekly goal, which count games the pay limits no longer pay.
      await this.store.query('CREATE TABLE IF NOT EXISTS played (digest TEXT NOT NULL, day TEXT NOT NULL, PRIMARY KEY (digest, day))')
      // The champion and ace coins came later: wallets and entries made before them read as 0 and as coins.
      for (const sql of ['ALTER TABLE wallets ADD COLUMN ace INTEGER NOT NULL DEFAULT 0', 'ALTER TABLE wallets ADD COLUMN champion INTEGER NOT NULL DEFAULT 0',
        "ALTER TABLE ledger ADD COLUMN currency TEXT NOT NULL DEFAULT 'coins'"])
        await this.store.query(sql).catch(error => { if (!/duplicate column/i.test(String(error instanceof Error ? error.message : error))) throw error })
    })().catch(error => { this.schema = undefined; throw error })
    return this.schema
  }
  /** One change at a time on this server, so a balance read before a purchase is still the balance it spends. */
  private serial<T>(work: () => Promise<T>) {
    const run = this.queue.then(work, work)
    this.queue = run.catch(() => undefined)
    return run
  }
  /** Opens a wallet on first use, with the welcome coins. */
  private async open(digest: string): Promise<Balances & { migrated: boolean }> {
    const wallet = await this.opened(digest)
    if (this.testCoins > 0 && wallet.coins < this.testCoins / 2) {
      await this.store.query('UPDATE wallets SET coins=? WHERE digest=?', [this.testCoins, digest])
      return { ...wallet, coins: this.testCoins }
    }
    return wallet
  }
  private async opened(digest: string): Promise<Balances & { migrated: boolean }> {
    const [row] = await this.store.query('SELECT coins, ace, champion, migrated FROM wallets WHERE digest=?', [digest])
    if (row) return { coins: num(row.coins), ace: num(row.ace), champion: num(row.champion), migrated: num(row.migrated) === 1 }
    const at = this.now()
    await this.store.transaction([
      { sql: 'INSERT OR IGNORE INTO wallets(digest,coins,earned,spent,migrated,created,updated) VALUES (?,?,?,0,0,?,?)', args: [digest, EARN.welcome, EARN.welcome, at, at] },
      { sql: 'INSERT OR IGNORE INTO ledger(digest,reason,ref,delta,source,day,at) VALUES (?,?,?,?,?,?,?)', args: [digest, 'welcome', 'welcome', EARN.welcome, 'play', zoneDay(at), at] },
    ])
    return { coins: EARN.welcome, ace: 0, champion: 0, migrated: false }
  }
  /** Adds coins once for (reason, ref); returns what was added (0 when already paid or over the day's limit). */
  private async add(digest: string, reason: Reason, ref: string, delta: number, source = 'play', note?: string, currency: Currency = 'coins') {
    await this.open(digest)
    const [paid] = await this.store.query('SELECT 1 AS yes FROM ledger WHERE digest=? AND reason=? AND ref=?', [digest, reason, ref])
    if (paid || !delta) return 0
    const at = this.now(), day = zoneDay(at)
    const cap = DAILY_CAPS[reason]
    if (cap !== undefined) {
      const [count] = await this.store.query('SELECT COUNT(*) AS n FROM ledger WHERE digest=? AND reason=? AND day=?', [digest, reason, day])
      if (num(count?.n) >= cap) return 0
    }
    await this.store.transaction([
      { sql: 'INSERT INTO ledger(digest,reason,ref,delta,source,day,at,note,currency) VALUES (?,?,?,?,?,?,?,?,?)', args: [digest, reason, ref, delta, source, day, at, note ?? null, currency] },
      // `earned` and `spent` count everyday coins only.
      { sql: `UPDATE wallets SET ${COLUMN[currency]}=MAX(0,${COLUMN[currency]}+?),earned=earned+?,updated=? WHERE digest=?`, args: [delta, currency === 'coins' ? Math.max(0, delta) : 0, at, digest] },
    ])
    this.onChange(digest)
    return delta
  }
  /** Server-side earnings (online games, the daily challenge, events); never throws into the game. */
  credit(digest: string, reason: Reason, ref: string, delta: number, currency: Currency = 'coins') {
    if (!DIGEST.test(digest)) return Promise.resolve(0)
    return this.serial(async () => {
      await this.ready()
      if (reason === 'daily') await this.markPlayed(digest)
      return this.add(digest, reason, ref, delta, 'play', undefined, currency)
    })
      .catch(error => { console.error('Wallet credit failed:', error instanceof Error ? error.message : error); return 0 })
  }
  /**
   * Today's return rewards, worked out from the ledger alone: the login calendar (a run of consecutive days, its
   * reward growing to day 7, then starting again) and three missions the server itself saw done today.
   */
  async today(digest: string): Promise<TodayView> {
    await this.ready()
    const now = this.now(), day = zoneDay(now)
    // Enough days back to cross a week of logins with a Shabbat and a two-day Yom Tov in it.
    const days = [day]
    while (days.length < 21) days.push(dayBefore(days[days.length - 1]))
    const week = weekStart(day)
    const rows = await this.store.query(`SELECT reason, ref, delta FROM ledger WHERE digest=? AND ((reason='login' AND ref IN (${days.map(() => '?').join(',')})) OR day=? OR (reason='week' AND ref LIKE ?))`,
      [digest, ...days, day, week + ':%'])
    const logged = new Set(rows.filter(r => r.reason === 'login').map(r => String(r.ref)))
    // The run before today: yesterday, the day before, ... while each has a login. A Shabbat or Yom Tov without
    // a login is passed over: the run waits over it instead of breaking.
    let run = 0
    for (const past of days.slice(1)) {
      if (logged.has(past)) { if (++run >= 7) break } else if (!restDay(past)) break
    }
    const claimedToday = logged.has(day)
    // Today's place in the calendar: after a claimed run of n days, today is day n+1 (1 after a full week).
    const position = (run % 7) + 1
    const playedDays = (await this.store.query('SELECT day FROM played WHERE digest=? AND day>=? AND day<=?', [digest, week, day])).map(r => String(r.day))
    const winsToday = (await this.store.query("SELECT at FROM wins WHERE digest=? AND kind!='grant' AND at>=?", [digest, now - 2 * 86_400_000]))
      .some(r => zoneDay(num(r.at)) === day)
    const done: Record<string, boolean> = {
      daily: rows.some(r => r.reason === 'daily'),
      play: playedDays.includes(day) || rows.some(r => ['rated', 'event', 'computer', 'daily'].includes(String(r.reason))),
      win: winsToday,
    }
    const missions = MISSIONS.map(m => ({ id: m.id, reward: m.reward, done: done[m.id],
      claimed: rows.some(r => r.reason === 'mission' && String(r.ref) === day + ':' + m.id) }))
    const goals = WEEK_GOALS.map(g => ({ id: g.id, days: g.days, reward: g.reward, claimed: rows.some(r => r.reason === 'week' && String(r.ref) === week + ':' + g.id) }))
    return { day, login: { day: position, rewards: LOGIN_REWARDS, claimed: claimedToday }, missions, week: { start: week, days: playedDays.length, goals } }
  }
  /** Notes that this player played a game today. */
  private markPlayed(digest: string) {
    return this.store.query('INSERT OR IGNORE INTO played(digest,day) VALUES (?,?)', [digest, zoneDay(this.now())])
  }
  /** Pays today's login reward or a finished mission, once. Returns what was added (0 if not due). */
  claim(digest: string, id: unknown) {
    return this.serial(async () => {
      await this.ready()
      const view = await this.today(digest)
      if (id === 'login') return view.login.claimed ? 0 : this.add(digest, 'login', view.day, LOGIN_REWARDS[view.login.day - 1])
      const goal = view.week.goals.find(g => g.id === id)
      if (goal) return goal.claimed || view.week.days < goal.days ? 0 : this.add(digest, 'week', view.week.start + ':' + goal.id, goal.reward)
      const mission = view.missions.find(m => m.id === id)
      if (!mission || !mission.done || mission.claimed) return 0
      return this.add(digest, 'mission', view.day + ':' + mission.id, mission.reward)
    })
  }
  /**
   * The first-win gift: after the first win that counts, the player picks one of the five wave backs, once.
   * Returns the item given, or null when no gift is due.
   */
  gift(digest: string, item: unknown) {
    return this.serial(async () => {
      await this.ready()
      if (typeof item !== 'string' || !(GIFT_BACKS as readonly string[]).includes(item)) throw new RoomError(400, 'Invalid gift')
      // Read directly: view() would wait behind this same queue.
      const owned = await this.store.query('SELECT item, how FROM owned WHERE digest=?', [digest])
      if (await this.winsOf(digest) < 1 || owned.some(r => r.how === 'gift' || r.item === item)) return null
      await this.store.query('INSERT OR IGNORE INTO owned(digest,item,how,at) VALUES (?,?,?,?)', [digest, item, 'gift', this.now()])
      this.onChange(digest)
      return item
    })
  }
  /** This player's invitation code (made on first use), how many friends joined with it and how many were paid. */
  async invite(digest: string): Promise<InviteView> {
    await this.ready()
    return this.serial(async () => {
      let [row] = await this.store.query('SELECT code FROM invites WHERE digest=?', [digest])
      if (!row) {
        for (let tries = 0; !row && tries < 5; tries++) {
          const code = Array.from(randomBytes(8), b => INVITE_ALPHABET[b % INVITE_ALPHABET.length]).join('')
          await this.store.query('INSERT OR IGNORE INTO invites(code,digest,at) VALUES (?,?,?)', [code, digest, this.now()])
          ;[row] = await this.store.query('SELECT code FROM invites WHERE digest=?', [digest])
        }
        if (!row) throw new RoomError(503, 'Try again')
      }
      const [count] = await this.store.query('SELECT COUNT(*) AS n, SUM(paid) AS paid FROM referrals WHERE inviter=?', [digest])
      return { code: String(row.code), joined: num(count?.n), paid: num(count?.paid), reward: EARN.invite, limit: EARN.inviteLimit }
    })
  }
  /**
   * A new player arrived through a friend's invitation. Only a player new to TOUCH counts (a wallet opened in the
   * last two days, no online game paid yet, not invited before), and nobody invites themselves.
   */
  async accept(invitee: string, code: unknown): Promise<boolean> {
    if (typeof code !== 'string' || !/^[A-Z2-9]{8}$/.test(code)) return false
    await this.ready()
    return this.serial(async () => {
      const [inviter] = await this.store.query('SELECT digest FROM invites WHERE code=?', [code])
      if (!inviter || String(inviter.digest) === invitee) return false
      await this.open(invitee)
      const [wallet] = await this.store.query('SELECT created FROM wallets WHERE digest=?', [invitee])
      if (this.now() - num(wallet?.created) > 2 * 86_400_000) return false
      const [played] = await this.store.query("SELECT 1 AS yes FROM ledger WHERE digest=? AND reason IN ('rated','event') LIMIT 1", [invitee])
      if (played) return false
      const id = randomBytes(8).toString('hex')
      await this.store.query('INSERT OR IGNORE INTO referrals(invitee,inviter,id,at) VALUES (?,?,?,?)', [invitee, String(inviter.digest), id, this.now()])
      const [row] = await this.store.query('SELECT inviter FROM referrals WHERE invitee=?', [invitee])
      return String(row?.inviter) === String(inviter.digest)
    })
  }
  /** A player finished an online game with a person: an invitation that brought them in pays both sides, once. */
  async played(digest: string) {
    if (!DIGEST.test(digest)) return
    try {
      await this.ready()
      await this.markPlayed(digest)
      const [ref] = await this.store.query('SELECT inviter, id FROM referrals WHERE invitee=? AND paid=0', [digest])
      if (!ref) return
      await this.store.query('UPDATE referrals SET paid=1 WHERE invitee=?', [digest])
      const inviter = String(ref.inviter), id = String(ref.id)
      await this.credit(digest, 'invite', 'joined', EARN.invite)
      const [count] = await this.store.query('SELECT COUNT(*) AS n FROM referrals WHERE inviter=? AND paid=1', [inviter])
      if (num(count?.n) <= EARN.inviteLimit) await this.credit(inviter, 'invite', id, EARN.invite)
    } catch (error) { console.error('Invitation reward failed:', error instanceof Error ? error.message : error) }
  }
  /** Records one win once, for (digest, ref); `kind` is 'rated', 'event', 'computer' or, from the owner, 'grant'. */
  private async addWin(digest: string, kind: string, ref: string, count = 1) {
    await this.store.query('INSERT OR IGNORE INTO wins(digest,ref,kind,count,at) VALUES (?,?,?,?,?)', [digest, ref, kind, count, this.now()])
  }
  /** A game won against a person (rated or a scheduled event): counts toward items that need wins. */
  win(digest: string, kind: 'rated' | 'event', ref: string) {
    return this.serial(async () => { await this.ready(); await this.addWin(digest, kind, kind + ':' + ref); this.onChange(digest) })
      .catch(error => console.error('Recording a win failed:', error instanceof Error ? error.message : error))
  }
  /** How many wins this player has toward items that need them. */
  async winsOf(digest: string) {
    await this.ready()
    const [row] = await this.store.query('SELECT COALESCE(SUM(count),0) AS n FROM wins WHERE digest=?', [digest])
    return Math.max(0, num(row?.n))
  }
  /** The owner adds (or takes back, with a negative count) wins, with a note: for checking the items that need them. */
  grantWins(digest: string, count: number, note: string) {
    return this.serial(async () => {
      await this.ready()
      const at = this.now()
      await this.addWin(digest, 'grant', 'grant:' + at + ':' + Math.random().toString(36).slice(2, 8) + ':' + note.slice(0, 40), count)
      this.onChange(digest)
      return { wins: await this.winsOf(digest) }
    })
  }
  /**
   * Whether this player has anything a switch would leave behind: coins beyond the welcome gift, an owned item or a
   * day with a game. A fresh guest has none, so signing in with a saved account can switch without asking.
   */
  async hasProgress(digest: string) {
    await this.ready()
    for (const sql of ["SELECT 1 FROM ledger WHERE digest=? AND reason<>'welcome' LIMIT 1", 'SELECT 1 FROM owned WHERE digest=? LIMIT 1', 'SELECT 1 FROM played WHERE digest=? LIMIT 1'])
      if ((await this.store.query(sql, [digest])).length) return true
    return false
  }
  /** The balance, what is owned, the latest entries, and how many games against the computer were paid today. */
  async view(digest: string): Promise<WalletView> {
    await this.ready()
    const { coins, ace, champion } = await this.serial(() => this.open(digest))
    const owned = await this.store.query('SELECT item FROM owned WHERE digest=? ORDER BY at', [digest])
    const recent = await this.store.query('SELECT reason,ref,delta,at,currency FROM ledger WHERE digest=? ORDER BY at DESC, rowid DESC LIMIT 10', [digest])
    const [today] = await this.store.query("SELECT COUNT(*) AS n FROM ledger WHERE digest=? AND reason='computer' AND day=?", [digest, zoneDay(this.now())])
    const items = owned.map(row => String(row.item))
    const wins = await this.winsOf(digest)
    const gift = wins > 0 && !(await this.store.query("SELECT 1 FROM owned WHERE digest=? AND how='gift'", [digest])).length && GIFT_BACKS.some(b => !items.includes(b))
    return { coins, ace, champion, owned: items, recent: recent.map(entry), computerToday: num(today?.n), wins, gift }
  }
  /**
   * The first sync from a device that played before the wallet: its achievements are paid once, and the
   * shop items it has in use (at most one per kind) stay its own, free.
   */
  sync(digest: string, body: Record<string, unknown>) {
    return this.serial(async () => {
      await this.ready()
      const wallet = await this.open(digest)
      if (wallet.migrated) return
      const ids = Array.isArray(body.achievements) ? body.achievements.filter((id): id is string => typeof id === 'string' && id in ACHIEVEMENT_COINS) : []
      for (const id of new Set(ids)) await this.add(digest, 'achievement', id, ACHIEVEMENT_COINS[id])
      const using = Array.isArray(body.using) ? body.using.map(id => typeof id === 'string' ? shopItem(id) : undefined) : []
      const kept = new Map<ShopKind, string>()
      for (const item of using) if (item && !item.exclusive && !kept.has(item.kind)) kept.set(item.kind, item.id)
      const at = this.now()
      await this.store.transaction([
        ...[...kept.values()].map(id => ({ sql: 'INSERT OR IGNORE INTO owned(digest,item,how,at) VALUES (?,?,?,?)', args: [digest, id, 'kept', at] })),
        { sql: 'UPDATE wallets SET migrated=1,updated=? WHERE digest=?', args: [at, digest] },
      ])
      this.onChange(digest)
    })
  }
  /** A finished game against the computer or a new achievement, reported by the game. Returns the coins added. */
  earn(digest: string, body: Record<string, unknown>) {
    return this.serial(async () => {
      await this.ready()
      if (typeof body.achievement === 'string') {
        const coins = ACHIEVEMENT_COINS[body.achievement]
        if (!coins) throw new RoomError(400, 'Invalid wallet request')
        return this.add(digest, 'achievement', body.achievement, coins)
      }
      const { id, level, result, ms } = body
      if (typeof id !== 'string' || !/^[a-f0-9]{16,32}$/.test(id) || !LEVELS.includes(level as Level) || !['win', 'loss', 'draw'].includes(result as string)
        || typeof ms !== 'number' || !Number.isFinite(ms)) throw new RoomError(400, 'Invalid wallet request')
      await this.markPlayed(digest)
      if (ms < EARN.computerMinMs) return 0
      if (result === 'win' && level !== 'easy') await this.addWin(digest, 'computer', 'computer:' + id)
      return this.add(digest, 'computer', id, result === 'win' ? EARN.computer[level as Level] : EARN.computerLoss)
    })
  }
  /**
   * The owner adds or takes coins (negative delta), with a note; returns the new balance. A deduction never
   * takes the balance below zero, and the ledger records what actually moved.
   */
  grant(digest: string, delta: number, note: string, currency: Currency = 'coins') {
    return this.serial(async () => {
      await this.ready()
      if (!DIGEST.test(digest)) throw new RoomError(400, 'Invalid player')
      const balance = (await this.open(digest))[currency]
      const moved = Math.max(-balance, delta)
      const tag = currency === 'coins' ? {} : { currency }
      if (!moved) return { coins: balance, moved: 0, ...tag }
      const at = this.now(), everyday = currency === 'coins'
      await this.store.transaction([
        { sql: 'INSERT INTO ledger(digest,reason,ref,delta,source,day,at,note,currency) VALUES (?,?,?,?,?,?,?,?,?)', args: [digest, 'grant', 'grant:' + at + ':' + Math.random().toString(36).slice(2, 8), moved, 'grant', zoneDay(at), at, note, currency] },
        { sql: `UPDATE wallets SET ${COLUMN[currency]}=${COLUMN[currency]}+?,earned=earned+?,spent=spent+?,updated=? WHERE digest=?`, args: [moved, everyday ? Math.max(0, moved) : 0, everyday ? Math.max(0, -moved) : 0, at, digest] },
      ])
      this.onChange(digest)
      return { coins: balance + moved, moved, ...tag }
    })
  }
  /** What the owner sees on a player card: the balance and totals, what is owned and how, and the latest entries. */
  async card(digest: string) {
    await this.ready()
    const [row] = await this.store.query('SELECT coins, ace, champion, earned, spent, created FROM wallets WHERE digest=?', [digest])
    if (!row) return null
    const owned = await this.store.query('SELECT item, how, at FROM owned WHERE digest=? ORDER BY at DESC', [digest])
    const recent = await this.store.query('SELECT reason,ref,delta,at,note,currency FROM ledger WHERE digest=? ORDER BY at DESC, rowid DESC LIMIT 20', [digest])
    return { coins: num(row.coins), ace: num(row.ace), champion: num(row.champion), wins: await this.winsOf(digest), earned: num(row.earned), spent: num(row.spent), created: num(row.created),
      owned: owned.map(r => ({ item: String(r.item), how: String(r.how), at: num(r.at) })),
      recent: recent.map(r => ({ ...entry(r), ...(r.note ? { note: String(r.note) } : {}) })) }
  }
  /** Coins earned and spent per day, where they came from, and the best-selling items, since a day (Israel time). */
  async stats(since: string) {
    await this.ready()
    const days = await this.store.query("SELECT day, SUM(CASE WHEN delta>0 THEN delta ELSE 0 END) AS earned, SUM(CASE WHEN reason='buy' THEN -delta ELSE 0 END) AS spent, SUM(CASE WHEN reason='buy' THEN 1 ELSE 0 END) AS sold FROM ledger WHERE day>=? AND currency='coins' GROUP BY day ORDER BY day", [since])
    const sources = await this.store.query('SELECT reason, SUM(delta) AS coins, COUNT(*) AS n FROM ledger WHERE day>=? AND reason<>? AND currency=? GROUP BY reason ORDER BY coins DESC', [since, 'buy', 'coins'])
    const items = await this.store.query("SELECT ref AS item, COUNT(*) AS n FROM ledger WHERE day>=? AND reason='buy' GROUP BY ref ORDER BY n DESC, ref LIMIT 10", [since])
    const [totals] = await this.store.query('SELECT COUNT(*) AS wallets, COALESCE(SUM(coins),0) AS coins FROM wallets')
    return {
      days: days.map(r => ({ day: String(r.day), earned: num(r.earned), spent: num(r.spent), sold: num(r.sold) })),
      sources: sources.map(r => ({ reason: String(r.reason), coins: num(r.coins), count: num(r.n) })),
      items: items.map(r => ({ item: String(r.item), count: num(r.n) })),
      wallets: num(totals?.wallets), balance: num(totals?.coins),
    }
  }
  /**
   * Buys a shop item or a bundle with coins: the price comes off the balance in the same transaction that records
   * the items. A bundle takes only the items not owned yet, for less than they cost apart; the offer of the day is
   * 20% off. `expected` is the price the player was shown: when it no longer holds, nothing is charged.
   * Returns the ids of the items added.
   */
  buy(digest: string, id: unknown, expected?: unknown) {
    return this.serial(async () => {
      await this.ready()
      if (typeof id !== 'string' || (!shopItem(id) && !bundle(id))) throw new RoomError(400, 'Invalid wallet request')
      const rows = await this.store.query('SELECT item FROM owned WHERE digest=?', [digest])
      const offer = priceToday(id, rows.map(row => String(row.item)), zoneDay(this.now()))
      if (!offer.missing.length) throw new RoomError(409, 'You already own this')
      if (typeof expected === 'number' && expected !== offer.price) throw new RoomError(409, 'The price has changed. Please look again.')
      const need = winsFor(id)
      if (need && await this.winsOf(digest) < need) throw new RoomError(403, 'Not enough wins yet')
      // Items marked with the Champion or the Ace coin are bought only with that coin.
      const currency = offer.currency, column = COLUMN[currency]
      const balance = (await this.open(digest))[currency]
      if (balance < offer.price) throw new RoomError(402, currency === 'coins' ? 'Not enough coins' : currency === 'ace' ? 'Not enough Ace coins' : 'Not enough Champion coins')
      const at = this.now()
      await this.store.transaction([
        ...offer.missing.map(item => ({ sql: 'INSERT INTO owned(digest,item,how,at) VALUES (?,?,?,?)', args: [digest, item, 'bought', at] })),
        { sql: 'INSERT INTO ledger(digest,reason,ref,delta,source,day,at,currency) VALUES (?,?,?,?,?,?,?,?)', args: [digest, 'buy', id, -offer.price, 'play', zoneDay(at), at, currency] },
        { sql: `UPDATE wallets SET ${column}=${column}-?,spent=spent+?,updated=? WHERE digest=? AND ${column}>=?`, args: [offer.price, currency === 'coins' ? offer.price : 0, at, digest, offer.price] },
      ])
      this.onChange(digest)
      return offer.missing
    })
  }

}
