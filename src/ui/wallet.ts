import { soldForMoney } from './money'
import { useSyncExternalStore } from 'react'
import { ENVELOPE_MAX, EARN, currencyOf, forSale, shopItem, type Level, type LedgerEntry, type WalletView } from './shopItems'
import { today } from './progress'
import { addPack } from './packs'

/**
 * The coin wallet on this device: a copy of what the server keeps (coins and owned shop items) for showing
 * offline, and an outbox of earnings the server has not received yet (no network, or the server was asleep).
 * The server decides every balance; this copy never adds coins by itself.
 */

const KEY = 'touch-wallet-v1'
const OUTBOX = 'touch-wallet-outbox-v1'
export type WalletState = {
  /** Null until the server has answered once. */
  coins: number | null
  /** Champion coins (one per official event won) and Ace coins; 0 until the server says otherwise. */
  champion: number
  ace: number
  owned: string[]
  recent: LedgerEntry[]
  /** Games against the computer paid today (local date), to show what the next game can earn. */
  computerToday: number
  /** Wins toward items that need them, as the server counts them; 0 until it has answered. */
  wins: number
  /** True while the first-win gift (one of the five wave backs) waits to be chosen. */
  gift?: boolean
  day: string
  /** Whether the server took this device's earlier achievements and the items it had in use. */
  synced: boolean
  /** Shop items in use when the wallet first appeared on this device: kept, and sent with the first sync. */
  kept: string[]
  /** True once the server has confirmed the balance in this session; the saved copy alone is false. */
  fresh?: boolean
}
type Earning = { id?: string; level?: Level; result?: 'win' | 'loss' | 'draw'; ms?: number; achievement?: string }

const read = <T>(key: string, fallback: T): T => { try { const raw = localStorage.getItem(key); return raw ? JSON.parse(raw) as T : fallback } catch { return fallback } }
const write = (key: string, value: unknown) => { try { localStorage.setItem(key, JSON.stringify(value)) } catch { /* Storage is optional. */ } }

/** The shop items this device already had in use before the wallet existed (its saved preferences). */
function inUse(): string[] {
  const prefs = read<Record<string, unknown>>('touch-preferences-v1', {})
  return [prefs.cardBack, prefs.tableColor, prefs.touchSkin].flatMap(value => {
    const item = typeof value === 'string' ? forSale(value) : undefined
    return item ? [item.id] : []
  })
}

let state: WalletState | undefined
const listeners = new Set<() => void>()
function current(): WalletState {
  if (!state) {
    const saved = read<Partial<WalletState> | null>(KEY, null)
    if (saved && Array.isArray(saved.owned)) state = { coins: null, champion: 0, ace: 0, recent: [], computerToday: 0, wins: 0, day: today(), synced: false, kept: [], ...saved, fresh: false } as WalletState
    else {
      // The first time the wallet opens here, what is already in use stays this player's.
      const kept = inUse()
      state = { coins: null, champion: 0, ace: 0, owned: kept, recent: [], computerToday: 0, wins: 0, day: today(), synced: false, kept }
      write(KEY, state)
    }
  }
  return state
}
function update(change: Partial<WalletState>) {
  state = { ...current(), ...change }
  write(KEY, state)
  for (const listener of listeners) listener()
}

/** Whether this device owns a shop item, by its card back, table color or TOUCH skin value. */
export function owns(value: string) {
  const item = forSale(value)
  if (item) return current().owned.includes(item.id)
  // An item sold only for money (or once sold for Ace coins): owned when the server lists it.
  return soldForMoney(value) && current().owned.some(id => id.slice(id.indexOf(':') + 1) === value)
}

let api: string | null = null
let token: () => string = () => ''
let flushing: Promise<void> | undefined
/** Where the server is (null without one: the wallet then shows its saved copy only), and this device's token. */
export function configureWallet(base: string | null, deviceToken: () => string) { api = base; token = deviceToken }

async function call(path: string, body?: object): Promise<WalletView & { added?: number }> {
  if (api === null) throw new Error('offline')
  const res = await fetch(api + '/api/wallet' + path, {
    method: body ? 'POST' : 'GET', cache: 'no-store', signal: AbortSignal.timeout(12_000),
    headers: { Authorization: 'Bearer ' + token(), ...(body ? { 'Content-Type': 'application/json' } : {}) },
    ...(body ? { body: JSON.stringify(body) } : {}),
  })
  const reply = await res.json().catch(() => ({})) as WalletView & { error?: string }
  if (!res.ok) throw Object.assign(new Error(reply.error || 'Wallet unavailable'), { status: res.status })
  return reply
}
/** Official events already celebrated on this device, so each win opens the championship box once. */
const CELEBRATED = 'touch-champion-seen'
const WEEK = 7 * 864e5
function celebrate(recent: LedgerEntry[]) {
  const wins = recent.filter(e => e.reason === 'champion' && e.currency === 'champion' && e.delta > 0 && Date.now() - e.at < WEEK)
  if (!wins.length) return
  let seen: string[] = []
  try { const saved = JSON.parse(localStorage.getItem(CELEBRATED) ?? '[]'); if (Array.isArray(saved)) seen = saved } catch { /* Start a fresh list. */ }
  for (const win of wins) {
    if (seen.includes(win.ref)) continue
    seen = [...seen, win.ref].slice(-20)
    const coins = recent.find(e => e.reason === 'event-champion' && e.ref === win.ref)?.delta ?? 0
    addPack({ seal: 'champion', items: [], coins, champion: win.delta })
  }
  try { localStorage.setItem(CELEBRATED, JSON.stringify(seen)) } catch { /* The box may show again next visit. */ }
}
function apply(view: WalletView) {
  celebrate(view.recent ?? [])
  update({ coins: view.coins, champion: view.champion ?? 0, ace: view.ace ?? 0, owned: view.owned, recent: view.recent, computerToday: view.computerToday, wins: view.wins ?? 0, gift: !!view.gift, day: today(), fresh: true })
}

/** Sends what is waiting (the first sync, then earnings in order) and reads the balance; safe to call often. */
export function refreshWallet(achievements: string[] = []): Promise<void> {
  if (api === null) return Promise.resolve()
  flushing ??= (async () => {
    try {
      if (!current().synced) {
        apply(await call('/sync', { achievements, using: current().kept }))
        update({ synced: true })
      }
      for (let queue = read<Earning[]>(OUTBOX, []); queue.length; queue = read<Earning[]>(OUTBOX, [])) {
        try { apply(await call('/earn', queue[0])) } catch (error) {
          // A refused report (invalid, or a blocked wallet) is dropped; a network or server failure waits for next time.
          const status = (error as { status?: number }).status
          if (!status || status >= 500 || status === 401) throw error
        }
        write(OUTBOX, read<Earning[]>(OUTBOX, []).slice(1))
      }
      apply(await call(''))
    } catch { /* The saved copy stays; the next refresh tries again. */ } finally { flushing = undefined }
  })()
  return flushing
}

function send(earning: Earning) {
  write(OUTBOX, [...read<Earning[]>(OUTBOX, []), earning].slice(-60))
  void refreshWallet()
}
const randomId = () => Array.from(crypto.getRandomValues(new Uint8Array(8)), b => b.toString(16).padStart(2, '0')).join('')

/** Reports a finished game against the computer and returns the coins it should earn (the server has the last word). */
export function earnComputerGame(level: Level, result: 'win' | 'loss' | 'draw', ms: number) {
  const wallet = current()
  const done = wallet.day === today() ? wallet.computerToday : 0
  const coins = ms < EARN.computerMinMs || done >= EARN.computerCap ? 0 : result === 'win' ? EARN.computer[level] : EARN.computerLoss
  send({ id: randomId(), level, result, ms: Math.round(ms) })
  return coins
}
/** Reports achievements earned on this device (the server pays each once). */
export function earnAchievements(ids: string[]) { for (const achievement of ids) send({ achievement }) }

/**
 * Buys a shop item or a bundle at the price the player was shown; resolves with an error message when the server
 * refuses. A confirmed purchase queues a TOUCH pack with what it added.
 */
export async function buy(id: string, price?: number, seal: 'gold' | 'daily' = 'gold'): Promise<string | undefined> {
  try {
    const reply = await call('/buy', { item: id, ...(price !== undefined ? { price } : {}) }) as WalletView & { bought?: string[] }
    apply(reply)
    // A cheaper single item opens from the envelope; bundles and dearer items from the gift box.
    const sale = shopItem(id)
    const cheap = !!sale && currencyOf(sale) === 'coins' && (price ?? sale.price) <= ENVELOPE_MAX
    if (reply.bought?.length) addPack({ seal: cheap ? 'envelope' : seal, items: reply.bought, theme: id.startsWith('bundle:') ? id : undefined })
    return undefined
  } catch (error) {
    return (error as Error).message === 'offline' ? 'Connect to the internet to buy' : (error as Error).message
  }
}

/** The five wave backs offered after the first win; the server checks the same list. */
export const GIFT_BACKS = ['back:silk', 'back:tealstone', 'back:amethystwave', 'back:pearl', 'back:hologram'] as const
/** Takes the first-win gift; opens it in an ivory pack. Resolves with an error message when it fails. */
export async function chooseGift(item: string): Promise<string | undefined> {
  try {
    const reply = await call('/gift', { item }) as WalletView & { given?: string | null }
    apply(reply)
    if (reply.given) addPack({ seal: 'ivory', items: [reply.given] })
    return undefined
  } catch (error) {
    return (error as Error).message === 'offline' ? 'Connect to the internet to buy' : (error as Error).message
  }
}

export function useWallet() {
  return useSyncExternalStore(listener => { listeners.add(listener); return () => { listeners.delete(listener) } }, current)
}

export type TodayView = { day: string; login: { day: number; rewards: number[]; claimed: boolean }
  missions: { id: string; reward: number; done: boolean; claimed: boolean }[]
  /** The weekly goal: days played this week (from Sunday) and the two steps, 3 and 5 days. */
  week?: { start: string; days: number; goals: { id: string; days: number; reward: number; claimed: boolean }[] } }
/** Today's login reward and missions, as the server sees them; null when offline. */
export async function todayRewards(): Promise<TodayView | null> {
  try { return await call('/today') as unknown as TodayView } catch { return null }
}
/** Claims today's login reward ('login') or a finished mission; returns the coins added and the new state. */
export async function claimReward(id: string): Promise<{ added: number; today: TodayView } | null> {
  try {
    const reply = await call('/claim', { id }) as WalletView & { added: number; today: TodayView }
    apply(reply)
    if (reply.added > 0) addPack({ seal: 'ivory', items: [], coins: reply.added })
    return { added: reply.added, today: reply.today }
  } catch { return null }
}
/** How many rewards wait to be claimed. */
export const waiting = (today: TodayView | null) => !today ? 0 : (today.login.claimed ? 0 : 1) + today.missions.filter(m => m.done && !m.claimed).length
  + (today.week?.goals.filter(g => !g.claimed && today.week!.days >= g.days).length ?? 0)

export type InviteView = { code: string; joined: number; paid: number; reward: number; limit: number }
/** This player's invitation code and how many friends it brought; null when offline. */
export async function myInvite(): Promise<InviteView | null> {
  try { return await call('/invite') as unknown as InviteView } catch { return null }
}
const INVITED = 'touch-invited-by'
/** Keeps an invitation code from the address (?invite=CODE) and removes it from the address bar. */
export function catchInvite() {
  try {
    const url = new URL(location.href)
    const code = url.searchParams.get('invite')?.toUpperCase()
    if (!code) return
    if (/^[A-Z2-9]{8}$/.test(code)) localStorage.setItem(INVITED, code)
    url.searchParams.delete('invite')
    history.replaceState(history.state, '', url.pathname + url.search + url.hash)
  } catch { /* An invitation is a bonus; the game works without it. */ }
}
/** Tells the server which friend invited this player, once; a definite answer (yes or no) ends it. */
export async function sendInvite() {
  let code: string | null = null
  try { code = localStorage.getItem(INVITED) } catch { return }
  if (!code || api === null) return
  try {
    await call('/invited', { code })
    localStorage.removeItem(INVITED)
  } catch (error) {
    const status = (error as { status?: number }).status
    if (status && status < 500 && status !== 401 && status !== 429) try { localStorage.removeItem(INVITED) } catch { /* optional */ }
  }
}
