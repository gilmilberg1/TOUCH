import { achievements, available, loadAchievements, rewards, type Achievement, type Earned } from './achievements'
import { moneyFor } from './money'
import { forSale, type Currency, type ShopKind } from './shopItems'

/**
 * The one cosmetic catalogue: every TOUCH button, card back and table, with how each one is opened.
 * The Skins screen, the in-game "Customize table" sheet, achievements and the wallet all read from here;
 * prices come from the shop catalogue and unlocks from the achievements, so nothing is listed twice.
 */

export const tableColors = [
  ['emerald', 'Emerald'],
  ['navy', 'Navy blue'],
  ['burgundy', 'Burgundy red'],
  ['slate', 'Slate'],
  ['wood', 'Wood'],
  ['royal', 'Royal purple'],
  ['midnight', 'Midnight'],
  ['photo', 'Mahogany room'],
  ['club', 'Club room'],
  ['velvet', 'Black velvet'],
  ['home', 'Home sweet home'],
  ['vacation', 'Vacation'],
  ['marble', 'Gold vein'],
] as const
/** Tables drawn as a photograph in perspective; the rest are flat felt or wood. */
export const photoTables: readonly string[] = ['photo', 'club', 'velvet', 'home', 'vacation', 'marble']
export const cardBacks = [['classic', 'Classic blue'], ['jade', 'Jade'], ['onyx', 'Onyx'], ['guilloche', 'Guilloche'], ['crimson', 'Crimson Crown'],
  ['deco', 'Art Deco'], ['aurora', 'Aurora'], ['laurel', 'Midnight Laurel'], ['zellige', 'Zellige'], ['ivory', 'Ivory & Emerald'],
  ['silk', 'Blue silk'], ['obsidian', 'Molten gold'], ['heritage', 'Green leather'], ['hologram', 'Prismatic light'], ['pearl', 'Mother of pearl'],
  ['emeraldroyal', 'Royal emerald'], ['platinumdeco', 'Platinum deco'], ['tealstone', 'Teal stone'], ['amethystwave', 'Amethyst wave'], ['brassarcs', 'Brass arcs'],
  ['sunburst', 'Royal sunburst'], ['celestial', 'Celestial'],
  ['rosegold', 'Rose lattice'], ['peacock', 'Peacock'], ['sapphirecut', 'Sapphire facets'], ['goldmarble', 'Black marble'], ['filigree', 'Silver filigree'],
  ['royalspade', 'Royal spade'], ['clockwork', 'Clockwork'], ['vault', 'Vault'], ['ivoryace', 'Ivory ace'],
  ['rubyheart', 'Ruby heart'], ['silverclub', 'Silver club'], ['onyxspade', 'Onyx spade'], ['emeralddiamond', 'Emerald diamond']] as const
/** TOUCH button skins: the club green is free (`clubgreen`: `club` is the Club room table), the rest are earned or bought. */
export const touchSkins = [['clubgreen', 'Club green'], ['ace', 'Golden ace'], ['coin', 'Gold coin'], ['crown', 'Champion crown'], ['crystal', 'Amethyst'], ['leather', 'Leather'],
  ['blackgold', 'Black & gold'], ['sapphire', 'Sapphire'], ['medallion', 'Silver medallion'], ['chip', 'Casino']] as const
/** Card faces (the front of the card): classic and ivory are free, the other four are sold (2.0.167). */
export const cardFaces = [['classicface', 'Classic faces'], ['ivoryface', 'Ivory & gold'], ['noirface', 'Black & gold'], ['eclipseface', 'Eclipse'], ['prismface', 'Prism'], ['marbleface', 'Marble']] as const
export type CardFace = (typeof cardFaces)[number][0]
export type CardBack = (typeof cardBacks)[number][0]
export type TouchSkin = (typeof touchSkins)[number][0]
export type TableColor = (typeof tableColors)[number][0]

/** The Skins screen's categories, in order. */
export type Category = 'skin' | 'back' | 'face' | 'table2d' | 'table3d'
export const categories: readonly [Category, string][] = [['skin', 'TOUCH buttons'], ['back', 'Card backs'], ['face', 'Card faces'], ['table2d', '2D tables'], ['table3d', '3D tables']]

export type Cosmetic = {
  /** `kind:value`, the same id the shop and the server use. */
  id: string
  kind: ShopKind
  category: Category
  value: string
  label: string
  price?: number
  /** The coin the price is in, when it is not the everyday coin. */
  currency?: Exclude<Currency, 'coins'>
  /** Sold only in the shop. */
  exclusive?: boolean
  /** Wins needed before it can be bought, for the items that need them. */
  wins?: number
  /** The money product that sells it, for items sold only for money in the app. */
  money?: string
  /** The achievement that opens it, if one does. */
  achievement?: Achievement
}

const entry = (kind: ShopKind, category: Category, value: string, label: string): Cosmetic => {
  const sale = forSale(value), achievement = achievements.find(a => rewards(a).some(u => u.value === value))
  const money = moneyFor(kind + ':' + value)
  return { id: kind + ':' + value, kind, category, value, label, ...(money && !money.hidden ? { exclusive: true, money: money.id } : {}),
    ...(sale ? { price: sale.price, ...(sale.exclusive ? { exclusive: true } : {}), ...(sale.wins ? { wins: sale.wins } : {}), ...(sale.currency && sale.currency !== 'coins' ? { currency: sale.currency } : {}) } : {}), ...(achievement ? { achievement } : {}) }
}

export const cosmetics: readonly Cosmetic[] = [
  ...touchSkins.map(([value, label]) => entry('skin', 'skin', value, label)),
  ...cardBacks.map(([value, label]) => entry('back', 'back', value, label)),
  ...cardFaces.map(([value, label]) => entry('face', 'face', value, label)),
  ...tableColors.map(([value, label]) => entry('table', photoTables.includes(value) ? 'table3d' : 'table2d', value, label)),
]
export const cosmetic = (id: string) => cosmetics.find(c => c.id === id)
/** The cosmetic for a value (card back, table color or TOUCH skin). */
export const cosmeticOf = (value: string) => cosmetics.find(c => c.value === value)

/** Achievements won only at a scheduled event (or an official tournament). */
const EVENT_ACHIEVEMENTS = new Set(['midnight-cup', 'sapphire-cup', 'ivory-classic', 'tournament-champion'])
export const eventLocked = (c: Cosmetic) => !!c.achievement && EVENT_ACHIEVEMENTS.has(c.achievement.id)

/**
 * Where a cosmetic stands for this player:
 * - `equipped`: in use now;
 * - `owned`: free, earned, gifted or bought;
 * - `locked`: not yet, with the ways to open it in `ways`.
 */
export type Standing = { state: 'equipped' | 'owned' | 'locked'
  /** How a locked item opens: buying it, earning its achievement, or winning its event. Empty when nothing opens it yet. */
  ways: ('buy' | 'achievement' | 'event')[] }

export function standing(c: Cosmetic, equipped: readonly string[], earned: Earned = loadAchievements()): Standing {
  if (equipped.includes(c.value)) return { state: 'equipped', ways: [] }
  if (available(c.value, earned)) return { state: 'owned', ways: [] }
  const ways: Standing['ways'] = []
  if (c.price !== undefined) ways.push('buy')
  if (c.achievement && !c.achievement.soon) ways.push(eventLocked(c) ? 'event' : 'achievement')
  return { state: 'locked', ways }
}
