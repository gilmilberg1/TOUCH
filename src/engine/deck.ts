import type { Card, Pair, Personal, Pile, Player, Position } from './types'

export const players = [0, 1] as const
export const other = (player: Player): Player => player === 0 ? 1 : 0
export const rank = (card: Card) => card % 13 + 1
export const suit = (card: Card) => Math.floor(card / 13) % 4
export const red = (card: Card) => suit(card) % 2 === 1
export const top = (pile: Pile) => pile.at(-1)

function random(seed: number) {
  let state = seed >>> 0
  return () => {
    state = (state + 0x6D2B79F5) >>> 0
    let value = Math.imul(state ^ (state >>> 15), state | 1)
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61)
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296
  }
}

export function resolveStartingTie(initial: Pair<Personal>): { personal: Pair<Personal>; starter: Player | null } {
  const copy = (p: Personal) => ({ ...p, stock: [...p.stock], reserve: [...p.reserve] })
  const personal = [copy(initial[0]), copy(initial[1])] as const
  const high = (card: Card) => rank(card) === 1 ? 14 : rank(card)
  while (true) {
    const first = high(top(personal[0].reserve)!)
    const second = high(top(personal[1].reserve)!)
    if (first !== second) return { personal, starter: first > second ? 0 : 1 }
    if (!personal[0].stock.length || !personal[1].stock.length) return { personal, starter: null }
    for (const p of personal) p.reserve.push(p.stock.pop()!)
  }
}

export function deal(seed: number | (() => number)): { position: Position; starter: Player | null } {
  const rng = typeof seed === 'number' ? random(seed) : seed
  const tableau: Pile[] = []
  function fromDeck(player: Player): Personal {
    const cards = Array.from({ length: 52 }, (_, i) => i + player * 52)
    for (let i = cards.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1))
      ;[cards[i], cards[j]] = [cards[j], cards[i]]
    }
    tableau.push(...cards.slice(0, 4).map(card => [card]))
    return { reserve: cards.slice(4, 17), stock: cards.slice(17).reverse(), waste: [], drawn: null }
  }
  const { personal, starter } = resolveStartingTie([fromDeck(0), fromDeck(1)])
  return { starter, position: { players: personal, tableau, foundations: Array.from({ length: 8 }, () => []),
    active: starter ?? 0, phase: 'preDraw' } }
}
