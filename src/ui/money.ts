/**
 * Items sold for real money. Money purchases happen only inside the Android app, through Google Play; the website
 * never sells them. Nothing here credits anything: until the Google Play account exists, the buy button says that
 * buying opens soon, and coins or items bought with money will only ever be credited by the server after Google
 * confirms the purchase. The server keeps those ledger rows apart from earned ones (`source = 'purchase'`), so a
 * refund can take back exactly what a purchase gave.
 *
 * Prices are in Israeli shekels, in agorot. When Google Play is connected the price shown will come from Google
 * Play itself, so players abroad see their own currency.
 */

export type MoneyProduct = {
  /** The Google Play product id. */
  id: string
  kind: 'coins' | 'item' | 'set'
  label: string
  agorot: number
  /** What the items would cost bought one by one, for a set. */
  regular?: number
  coins?: number
  /** The shop ids it gives (`kind:value`). */
  items?: readonly string[]
  /** Ready but not shown, for example while its art does not exist yet. */
  hidden?: boolean
}

/**
 * The one switch for everything sold for money. The first version is launched free (owner, Jan 2, 2027): while this is
 * false no player sees a coin pack, a money set or a suit back, in the app or on the website. Set it to true when
 * Google Play Billing works, and the sections, the sheets and their end-to-end tests all come back as they were.
 */
export const MONEY_OPEN: boolean = false

const SUIT_BACKS = ['rubyheart', 'silverclub', 'onyxspade', 'emeralddiamond'] as const
const SUIT_LABEL: Record<(typeof SUIT_BACKS)[number], string> = { rubyheart: 'Ruby heart', silverclub: 'Silver club', onyxspade: 'Onyx spade', emeralddiamond: 'Emerald diamond' }
const NIGHT_PALACE = ['back:nightpalace', 'face:nightpalace', 'skin:nightpalace', 'table:nightpalace'] as const

export const moneyProducts: readonly MoneyProduct[] = [
  { id: 'coins_500', kind: 'coins', label: '{n} coins', agorot: 490, coins: 500 },
  { id: 'coins_1200', kind: 'coins', label: '{n} coins', agorot: 990, coins: 1200 },
  { id: 'coins_2600', kind: 'coins', label: '{n} coins', agorot: 1990, coins: 2600 },
  ...SUIT_BACKS.map(v => ({ id: 'back_' + v, kind: 'item' as const, label: SUIT_LABEL[v], agorot: 490, items: ['back:' + v] })),
  { id: 'set_suitbacks', kind: 'set', label: 'All four suit backs', agorot: 1490, regular: 4 * 490, items: SUIT_BACKS.map(v => 'back:' + v) },
  // The night palace set (deep blue, gold, moon): its art does not exist yet, so it stays hidden.
  { id: 'back_nightpalace', kind: 'item', label: 'Night palace back', agorot: 690, items: ['back:nightpalace'], hidden: true },
  { id: 'face_nightpalace', kind: 'item', label: 'Night palace faces', agorot: 690, items: ['face:nightpalace'], hidden: true },
  { id: 'skin_nightpalace', kind: 'item', label: 'Night palace TOUCH button', agorot: 690, items: ['skin:nightpalace'], hidden: true },
  { id: 'table_nightpalace', kind: 'item', label: 'Night palace table', agorot: 1790, items: ['table:nightpalace'], hidden: true },
  { id: 'set_nightpalace', kind: 'set', label: 'Night palace set', agorot: 2990, regular: 690 * 3 + 1790, items: NIGHT_PALACE, hidden: true },
]

/** The products a player can see: hidden ones are left out. */
export const shownProducts = (kind?: MoneyProduct['kind']) => moneyProducts.filter(p => !p.hidden && (!kind || p.kind === kind))

/** The money product that sells one item on its own, if there is one. */
export const moneyFor = (itemId: string) => moneyProducts.find(p => p.kind === 'item' && p.items?.length === 1 && p.items[0] === itemId)

/** Whether an item value (a back, face, button or table) is sold for money, so it belongs only to players who own it. */
export const soldForMoney = (value: string) => moneyProducts.some(p => p.items?.some(id => id.slice(id.indexOf(':') + 1) === value))

/** A price in shekels, as the player's language writes it. */
export const shekels = (agorot: number, language: string) =>
  new Intl.NumberFormat(language === 'he' ? 'he-IL' : 'en-IL', { style: 'currency', currency: 'ILS', minimumFractionDigits: 2 }).format(agorot / 100)

const DEMO_KEY = 'touch-money-demo'
const PREVIEW_HOST = 'touch-preview.onrender.com'

/** Turns on the review view of the money items on the preview site (the #money-store address). */
export function startMoneyDemo() {
  if (typeof location === 'undefined' || location.hostname !== PREVIEW_HOST) return false
  sessionStorage.setItem(DEMO_KEY, '1')
  return true
}

/** True for the review view on the preview site, where the money items are shown only to be looked at. */
export const moneyDemo = () => typeof location !== 'undefined' && location.hostname === PREVIEW_HOST && sessionStorage.getItem(DEMO_KEY) === '1'

/** Whether the money items are on show at all: once buying is open, or in the preview's review view. */
export const moneyOnShow = () => MONEY_OPEN || moneyDemo()

/**
 * Whether the money items show their prices: inside the Android app, or in the preview's review view. On the website
 * they are shown too (owner, 2.0.171), but with no price and no way to buy, only "Waiting for you in the app".
 */
export const moneyStoreShown = () => (typeof window !== 'undefined' && 'TouchAndroid' in window) || moneyDemo()
