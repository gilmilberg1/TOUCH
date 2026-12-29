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
export type ShopItem = { id: string; kind: ShopKind; value: string; price: number; exclusive?: boolean; currency?: Currency
  /** Wins needed before it can be bought: against a person, or the computer at Normal or above. The server checks. */
  wins?: number }
/** The coin an item is priced in (the everyday coin unless it says otherwise). */
export const currencyOf = (item: Pick<ShopItem, 'currency'>): Currency => item.currency ?? 'coins'

const item = (kind: ShopKind, value: string, price: number, exclusive?: boolean, currency?: Exclude<Currency, 'coins'>, wins?: number): ShopItem =>
  ({ id: kind + ':' + value, kind, value, price, ...(exclusive ? { exclusive } : {}), ...(currency ? { currency } : {}), ...(wins ? { wins } : {}) })
/** An item that also needs this many wins before it can be bought. */
const earned = (kind: ShopKind, value: string, price: number, wins: number) => item(kind, value, price, false, undefined, wins)

export const shopItems: readonly ShopItem[] = [
  // Prices from the store review (2.0.167): the five wave backs are the cheapest step, then brass and leather,
  // the jewels, and the three richest backs at the top.
  item('back', 'silk', 120), item('back', 'tealstone', 120), item('back', 'amethystwave', 120), item('back', 'pearl', 120), item('back', 'hologram', 120),
  item('back', 'brassarcs', 200), item('back', 'platinumdeco', 200), item('back', 'heritage', 200), item('back', 'emeraldroyal', 200), item('back', 'obsidian', 200),
  item('back', 'rosegold', 400), item('back', 'peacock', 500),
  item('back', 'sapphirecut', 900), item('back', 'goldmarble', 900), item('back', 'filigree', 900), item('back', 'royalspade', 900),
  item('back', 'vault', 1200), item('back', 'clockwork', 1500), item('back', 'ivoryace', 1500),
  // TOUCH button skins: leather, coin and amethyst can also still be earned by their achievement.
  item('skin', 'ace', 500), item('skin', 'leather', 500), item('skin', 'coin', 600), item('skin', 'chip', 600), item('skin', 'blackgold', 600),
  item('skin', 'medallion', 900), item('skin', 'crystal', 1500), item('skin', 'sapphire', 2000),
  // Tables: emerald and navy stay free; royal and midnight are prizes.
  item('table', 'burgundy', 150), item('table', 'slate', 150), item('table', 'wood', 300),
  item('table', 'home', 900), item('table', 'club', 1800), item('table', 'vacation', 2000), item('table', 'photo', 2000), earned('table', 'marble', 3000, 75),
  // Card faces: classic and ivory stay free; the other four are sold, three of them after enough wins.
  item('face', 'noirface', 1800), earned('face', 'marbleface', 2500, 50), earned('face', 'prismface', 3500, 100), earned('face', 'eclipseface', 4000, 150),
  // Only for Champion coins (one for each official event won): the long goals.
  item('skin', 'crown', 1, false, 'champion'), item('back', 'sunburst', 1, true, 'champion'), item('back', 'celestial', 2, true, 'champion'), item('table', 'velvet', 2, true, 'champion'),
  // The four suit backs are sold only for money, in the app (see money.ts); players who own one keep it.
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

/** Wins an item needs before it can be bought; a bundle needs the most any of its items needs. */
export function winsFor(id: string): number {
  const b = bundle(id)
  return b ? Math.max(0, ...b.items.map(i => shopItem(i)?.wins ?? 0)) : shopItem(id)?.wins ?? 0
}

/** The offer of the day: one item or bundle, the same for everyone, changing at midnight Israel time, 20% off. */
export const DAILY_RATIO = .8
/** The daily offer is only ever something from 300 to 1500 coins (bundles by their full price) with no wins to earn. */
export const DAILY_MIN = 300, DAILY_MAX = 1500
/** "YYYY-MM-DD" in Israel, the day the daily offer follows. */
export function israelDay(ms = Date.now()) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: 'Asia/Jerusalem', year: 'numeric', month: '2-digit', day: '2-digit' })
    .formatToParts(ms).map(x => [x.type, x.value]))
  return `${p.year}-${p.month}-${p.day}`
}
export function dailyOffer(day = israelDay()): string {
  const fits = (price: number) => price >= DAILY_MIN && price <= DAILY_MAX
  const pool = [...bundles.filter(b => !winsFor(b.id) && fits(bundleOffer(b, []).regular)).map(b => b.id),
    ...shopItems.filter(i => !i.exclusive && currencyOf(i) === 'coins' && !i.wins && fits(i.price)).map(i => i.id)]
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
  computer: { easy: 2, normal: 3, hard: 4, expert: 6 } as Record<Level, number>,
  computerLoss: 0,
  /** Games against the computer paid per day, and the shortest game that is paid. */
  computerCap: 10,
  computerMinMs: 45_000,
  /** The daily deal: a little for playing it, more for winning it. */
  dailyWin: 5,
  dailyPlayed: 1,
  /** Rated games against real players are the main income, limited per day. */
  ratedWin: 8,
  ratedOther: 2,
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
export type WalletView = { coins: number; ace: number; champion: number; owned: string[]; recent: LedgerEntry[]; computerToday: number
  /** Wins that count toward items that need them. */
  wins: number
  /** True when the first-win gift (one of the five wave backs) is waiting to be chosen. */
  gift?: boolean }
