/**
 * The coin wallet's catalogue, shared by the game and the server: what play earns and what the shop sells.
 * Coins are earned by playing only; nothing here is bought with money. They are meant to be slow: an item
 * takes weeks of rated games, daily deals and events, so players come back. Games with a friend and private
 * tournaments pay nothing.
 */

export type ShopKind = 'back' | 'table' | 'skin' | 'face'
/**
 * The three coins: `coins`, the everyday coin play earns; `champion`, one for each official event won;
 * `ace`, for very special items, with no way to earn it yet. None is ever bought with money.
 */
export type Currency = 'coins' | 'ace' | 'champion'
export const currencies: readonly Currency[] = ['coins', 'champion', 'ace']
export const isCurrency = (value: unknown): value is Currency => currencies.includes(value as Currency)
/** A shop item: `id` is `kind:value`, where value is the card back, table color or TOUCH skin it opens. */
export type ShopItem = { id: string; kind: ShopKind; value: string; price: number; exclusive?: boolean; currency?: Currency }
/** The coin an item is priced in (the everyday coin unless it says otherwise). */
export const currencyOf = (item: Pick<ShopItem, 'currency'>): Currency => item.currency ?? 'coins'

const item = (kind: ShopKind, value: string, price: number, exclusive?: boolean, currency?: Exclude<Currency, 'coins'>): ShopItem =>
  ({ id: kind + ':' + value, kind, value, price, ...(exclusive ? { exclusive } : {}), ...(currency ? { currency } : {}) })

export const shopItems: readonly ShopItem[] = [
  // The collectible card backs, priced by how rich their art is.
  item('back', 'silk', 300), item('back', 'brassarcs', 300), item('back', 'heritage', 400), item('back', 'tealstone', 400),
  item('back', 'emeraldroyal', 500), item('back', 'amethystwave', 500), item('back', 'obsidian', 600), item('back', 'platinumdeco', 600),
  item('back', 'pearl', 700), item('back', 'hologram', 800),
  item('back', 'rosegold', 300), item('back', 'peacock', 500), item('back', 'sapphirecut', 600), item('back', 'goldmarble', 700), item('back', 'filigree', 800),
  item('back', 'royalspade', 600), item('back', 'clockwork', 700), item('back', 'vault', 800), item('back', 'ivoryace', 900),
  // TOUCH button skins: leather, coin and amethyst can also still be earned by their achievement.
  item('skin', 'leather', 600), item('skin', 'coin', 800), item('skin', 'crystal', 1000),
  // The golden ace was the free button until 2.0.84; now it is earned online or bought.
  item('skin', 'ace', 500), item('skin', 'blackgold', 700), item('skin', 'sapphire', 900), item('skin', 'medallion', 1200), item('skin', 'chip', 800),
  // Tables: emerald and navy stay free.
  item('table', 'burgundy', 400), item('table', 'slate', 400), item('table', 'wood', 600), item('table', 'club', 900), item('table', 'photo', 1000),
  // Every 3D table is sold (the owner's call); these three were free until 2.0.61.
  item('table', 'home', 600), item('table', 'vacation', 700), item('table', 'marble', 800),
  // Only for Champion coins (one for each official event won): the long goals.
  item('skin', 'crown', 1, false, 'champion'), item('back', 'sunburst', 2, true, 'champion'), item('back', 'celestial', 2, true, 'champion'), item('table', 'velvet', 3, true, 'champion'),
  // The suit backs, only for Ace coins.
  item('back', 'rubyheart', 1, true, 'ace'), item('back', 'silverclub', 1, true, 'ace'), item('back', 'onyxspade', 1, true, 'ace'), item('back', 'emeralddiamond', 1, true, 'ace'),
]

/** A themed set sold together for less than its items: a card back, a table and a TOUCH button (a chip). */
export type Bundle = { id: string; label: string; items: readonly string[] }
export const BUNDLE_RATIO = .75
export const bundles: readonly Bundle[] = [
  { id: 'bundle:midnight', label: 'Midnight set', items: ['back:obsidian', 'table:slate', 'skin:blackgold'] },
  { id: 'bundle:mahogany', label: 'Mahogany club set', items: ['back:heritage', 'table:wood', 'skin:leather'] },
  { id: 'bundle:sapphire', label: 'Sapphire set', items: ['back:sapphirecut', 'table:vacation', 'skin:sapphire'] },
  { id: 'bundle:ivory', label: 'Ivory classic set', items: ['back:ivoryace', 'table:marble', 'skin:ace'] },
]
export const bundle = (id: string) => bundles.find(b => b.id === id)
const round10 = (n: number) => Math.round(n / 10) * 10
/** A bundle's items the player does not own yet, their full price and the bundle's price for them. */
export function bundleOffer(b: Bundle, owned: readonly string[]) {
  const missing = b.items.filter(id => !owned.includes(id))
  const regular = missing.reduce((sum, id) => sum + (shopItem(id)?.price ?? 0), 0)
  return { missing, regular, price: missing.length > 1 ? round10(regular * BUNDLE_RATIO) : regular }
}

/** The offer of the day: one item or bundle, the same for everyone, changing at midnight Israel time, 20% off. */
export const DAILY_RATIO = .8
/** "YYYY-MM-DD" in Israel, the day the daily offer follows. */
export function israelDay(ms = Date.now()) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: 'Asia/Jerusalem', year: 'numeric', month: '2-digit', day: '2-digit' })
    .formatToParts(ms).map(x => [x.type, x.value]))
  return `${p.year}-${p.month}-${p.day}`
}
export function dailyOffer(day = israelDay()): string {
  const pool = [...bundles.map(b => b.id), ...shopItems.filter(i => !i.exclusive && i.price >= 400).map(i => i.id)]
  let h = 0
  for (const c of day) h = (h * 31 + c.charCodeAt(0)) >>> 0
  return pool[h % pool.length]
}
/** What an item or bundle costs this player today: the daily offer is 20% off. */
export function priceToday(id: string, owned: readonly string[], day = israelDay()) {
  const b = bundle(id)
  const sale = b ? undefined : shopItem(id)
  const currency: Currency = sale ? currencyOf(sale) : 'coins'
  const base = b ? bundleOffer(b, owned) : { missing: owned.includes(id) ? [] : [id], regular: sale?.price ?? 0, price: sale?.price ?? 0 }
  const daily = dailyOffer(day) === id
  return { ...base, currency, daily, price: daily ? round10(base.price * DAILY_RATIO) : base.price }
}

/** Items up to this price (in coins) open from the TOUCH envelope rather than the gift box. */
export const ENVELOPE_MAX = 350
export const shopItem = (id: string) => shopItems.find(i => i.id === id)
/** The shop item for a card back, table color or TOUCH skin value, if it is sold. */
export const forSale = (value: string) => shopItems.find(i => i.value === value)

export type Level = 'easy' | 'normal' | 'hard' | 'expert'
/** What each kind of play earns, and the daily limits that keep coins worth saving for. */
export const EARN = {
  welcome: 50,
  /** A win against the computer pays by level; a loss pays nothing, and the daily cap keeps it modest. */
  computer: { easy: 2, normal: 4, hard: 6, expert: 10 } as Record<Level, number>,
  computerLoss: 0,
  /** Games against the computer paid per day, and the shortest game that is paid. */
  computerCap: 20,
  computerMinMs: 45_000,
  /** The daily deal: a little for playing it, more for winning it. */
  dailyWin: 5,
  dailyPlayed: 1,
  /** Rated games against real players are the main income, limited per day. */
  ratedWin: 5,
  ratedOther: 1,
  ratedCap: 20,
  /** Scheduled events: something for every seat, a real prize for the champion. */
  eventSeat: 5,
  eventChampion: 100,
  /** Champion coins for winning an official event (private tournaments give none). */
  championCoin: 1,
  /** A friend who joins through an invitation and plays a first online game: both get this, up to the limit for the inviter. */
  invite: 20,
  inviteLimit: 10,
} as const

/** Coins for each achievement, paid once per device. */
export const ACHIEVEMENT_COINS: Record<string, number> = {
  'first-win': 5, 'touch-call': 5, 'fast-win': 10, 'daily-three': 10, 'online-win': 10,
  'hard-win': 15, 'ten-wins': 15, 'daily-seven': 30, 'touch-master': 30,
  'midnight-cup': 50, 'sapphire-cup': 50, 'ivory-classic': 50,
  'expert-win': 25, 'tier-a': 50, 'tournament-champion': 50,
}

/** The wallet as the server reports it to its owner. */
export type LedgerEntry = { reason: string; ref: string; delta: number; at: number; currency?: Currency }
export type WalletView = { coins: number; ace: number; champion: number; owned: string[]; recent: LedgerEntry[]; computerToday: number }
