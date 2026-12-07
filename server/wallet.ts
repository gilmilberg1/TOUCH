import { ACHIEVEMENT_COINS, EARN, currencyOf, shopItem, type Currency, type Level, type LedgerEntry, type ShopKind, type WalletView } from '../src/ui/shopItems'
import { zoneDay } from './clock'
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
export type Reason = 'welcome' | 'computer' | 'achievement' | 'daily' | 'rated' | 'friend' | 'event' | 'event-champion' | 'champion' | 'cup' | 'buy' | 'grant'
const DAILY_CAPS: Partial<Record<Reason, number>> = { computer: EARN.computerCap, rated: EARN.ratedCap }

/**
 * Each device's coins and what it bought, by device identity (the digest of its token), in the durable store.
 * Every credit is written once in a ledger keyed by (device, reason, reference), so a game, a day or an
 * achievement is never paid twice, even when the game sends it again after losing its connection.
 */
export class Wallet {
  private schema?: Promise<void>
  private queue: Promise<unknown> = Promise.resolve()
  constructor(private store: Store, private now = Date.now) {}
  private ready() {
    this.schema ??= (async () => {
      await this.store.query('CREATE TABLE IF NOT EXISTS wallets (digest TEXT PRIMARY KEY, coins INTEGER NOT NULL, earned INTEGER NOT NULL, spent INTEGER NOT NULL, migrated INTEGER NOT NULL, created INTEGER NOT NULL, updated INTEGER NOT NULL)')
      await this.store.query('CREATE TABLE IF NOT EXISTS owned (digest TEXT NOT NULL, item TEXT NOT NULL, how TEXT NOT NULL, at INTEGER NOT NULL, PRIMARY KEY (digest, item))')
      await this.store.query('CREATE TABLE IF NOT EXISTS ledger (digest TEXT NOT NULL, reason TEXT NOT NULL, ref TEXT NOT NULL, delta INTEGER NOT NULL, source TEXT NOT NULL, day TEXT NOT NULL, at INTEGER NOT NULL, note TEXT, PRIMARY KEY (digest, reason, ref))')
      await this.store.query('CREATE INDEX IF NOT EXISTS ledger_day ON ledger(digest, day)')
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
    return delta
  }
  /** Server-side earnings (online games, the daily challenge, events); never throws into the game. */
  credit(digest: string, reason: Reason, ref: string, delta: number, currency: Currency = 'coins') {
    if (!DIGEST.test(digest)) return Promise.resolve(0)
    return this.serial(async () => { await this.ready(); return this.add(digest, reason, ref, delta, 'play', undefined, currency) })
      .catch(error => { console.error('Wallet credit failed:', error instanceof Error ? error.message : error); return 0 })
  }
  /** The balance, what is owned, the latest entries, and how many games against the computer were paid today. */
  async view(digest: string): Promise<WalletView> {
    await this.ready()
    const { coins, ace, champion } = await this.serial(() => this.open(digest))
    const owned = await this.store.query('SELECT item FROM owned WHERE digest=? ORDER BY at', [digest])
    const recent = await this.store.query('SELECT reason,ref,delta,at,currency FROM ledger WHERE digest=? ORDER BY at DESC, rowid DESC LIMIT 10', [digest])
    const [today] = await this.store.query("SELECT COUNT(*) AS n FROM ledger WHERE digest=? AND reason='computer' AND day=?", [digest, zoneDay(this.now())])
    return { coins, ace, champion, owned: owned.map(row => String(row.item)), recent: recent.map(entry), computerToday: num(today?.n) }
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
      if (ms < EARN.computerMinMs) return 0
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
    return { coins: num(row.coins), ace: num(row.ace), champion: num(row.champion), earned: num(row.earned), spent: num(row.spent), created: num(row.created),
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
  /** Buys a shop item: the price comes off the balance in the same transaction that records the item. */
  buy(digest: string, id: unknown) {
    return this.serial(async () => {
      await this.ready()
      const item = typeof id === 'string' ? shopItem(id) : undefined
      if (!item) throw new RoomError(400, 'Invalid wallet request')
      const currency = currencyOf(item), column = COLUMN[currency]
      const balance = (await this.open(digest))[currency]
      const [owned] = await this.store.query('SELECT 1 AS yes FROM owned WHERE digest=? AND item=?', [digest, item.id])
      if (owned) throw new RoomError(409, 'You already own this')
      if (balance < item.price) throw new RoomError(402, currency === 'coins' ? 'Not enough coins' : currency === 'ace' ? 'Not enough Ace coins' : 'Not enough Champion coins')
      const at = this.now()
      await this.store.transaction([
        { sql: 'INSERT INTO owned(digest,item,how,at) VALUES (?,?,?,?)', args: [digest, item.id, 'bought', at] },
        { sql: 'INSERT INTO ledger(digest,reason,ref,delta,source,day,at,currency) VALUES (?,?,?,?,?,?,?,?)', args: [digest, 'buy', item.id, -item.price, 'play', zoneDay(at), at, currency] },
        { sql: `UPDATE wallets SET ${column}=${column}-?,spent=spent+?,updated=? WHERE digest=? AND ${column}>=?`, args: [item.price, currency === 'coins' ? item.price : 0, at, digest, item.price] },
      ])
      return item
    })
  }
}
