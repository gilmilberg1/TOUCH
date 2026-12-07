/**
 * The coin wallet's catalogue, shared by the game and the server: what play earns and what the shop sells.
 * Coins are earned by playing only; nothing here is bought with money.
 */

export type ShopKind = 'back' | 'table' | 'skin'
/** A shop item: `id` is `kind:value`, where value is the card back, table color or TOUCH skin it opens. */
export type ShopItem = { id: string; kind: ShopKind; value: string; price: number; exclusive?: boolean }

const item = (kind: ShopKind, value: string, price: number, exclusive?: boolean): ShopItem =>
  ({ id: kind + ':' + value, kind, value, price, ...(exclusive ? { exclusive } : {}) })

export const shopItems: readonly ShopItem[] = [
  // The collectible card backs, priced by how rich their art is.
  item('back', 'silk', 150), item('back', 'brassarcs', 150), item('back', 'heritage', 200), item('back', 'tealstone', 200),
  item('back', 'emeraldroyal', 250), item('back', 'amethystwave', 250), item('back', 'obsidian', 300), item('back', 'platinumdeco', 300),
  item('back', 'pearl', 350), item('back', 'hologram', 400),
  // TOUCH button skins: leather, coin and amethyst can also still be earned by their achievement.
  item('skin', 'leather', 300), item('skin', 'coin', 400), item('skin', 'crystal', 500), item('skin', 'crown', 600),
  // Tables: emerald and navy stay free.
  item('table', 'burgundy', 200), item('table', 'slate', 200), item('table', 'wood', 300), item('table', 'club', 450), item('table', 'photo', 500),
]

export const shopItem = (id: string) => shopItems.find(i => i.id === id)
/** The shop item for a card back, table color or TOUCH skin value, if it is sold. */
export const forSale = (value: string) => shopItems.find(i => i.value === value)

export type Level = 'easy' | 'normal' | 'hard' | 'expert'
/** What each kind of play earns, and the daily limits that keep coins worth saving for. */
export const EARN = {
  welcome: 100,
  computer: { easy: 5, normal: 10, hard: 20, expert: 35 } as Record<Level, number>,
  computerLoss: 2,
  /** Games against the computer paid per day, and the shortest game that is paid. */
  computerCap: 30,
  computerMinMs: 45_000,
  daily: 25,
  ratedWin: 30,
  ratedOther: 5,
  friendWin: 10,
  friendCap: 10,
  eventSeat: 20,
  eventChampion: 300,
  cupChampion: 60,
  cupCap: 2,
} as const

/** Coins for each achievement, paid once per device. */
export const ACHIEVEMENT_COINS: Record<string, number> = {
  'first-win': 50, 'touch-call': 50, 'fast-win': 100, 'daily-three': 100, 'online-win': 100,
  'hard-win': 150, 'ten-wins': 150, 'daily-seven': 200, 'touch-master': 200,
  'midnight-cup': 200, 'sapphire-cup': 200, 'ivory-classic': 200,
  'expert-win': 250, 'tier-a': 250, 'tournament-champion': 250,
}

/** The wallet as the server reports it to its owner. */
export type LedgerEntry = { reason: string; ref: string; delta: number; at: number }
export type WalletView = { coins: number; owned: string[]; recent: LedgerEntry[]; computerToday: number }
