import { other, rank, red, suit, top } from './deck'
import type { Card, Move, Pair, Personal, Pile, Player, Position, PublicPosition, Slot, VisiblePersonal } from './types'

export function publicPosition(position: Position): PublicPosition {
  const show = (p: Personal): VisiblePersonal => ({
    reserve: top(p.reserve) ?? null, reserveCount: p.reserve.length, stockCount: p.stock.length,
    waste: top(p.waste) ?? null, wasteCount: p.waste.length, drawn: p.drawn,
  })
  return { ...position, players: [show(position.players[0]), show(position.players[1])],
    tableau: position.tableau.map(pile => [...pile]), foundations: position.foundations.map(pile => [...pile]) }
}

export const slotKey = (slot: Slot) => `${slot.kind}:${'index' in slot ? slot.index : slot.player}`
export const moveKey = (move: Move) => `${slotKey(move.from)}>${slotKey(move.to)}`
export const tableauSlot = (index: number): Slot => ({ kind: 'tableau', index })

export function exposed(board: PublicPosition, slot: Slot): Card | undefined {
  if ('index' in slot) {
    const pile = (slot.kind === 'tableau' ? board.tableau : board.foundations)[slot.index]
    return pile && top(pile)
  }
  return board.players[slot.player]?.[slot.kind] ?? undefined
}

function sourceSlots(position: PublicPosition): Slot[] {
  const player = position.active
  if (position.phase === 'drawn') return [{ kind: 'drawn', player }]
  return [{ kind: 'reserve', player }, ...position.tableau.map((_, index) => tableauSlot(index))]
}
function allowed(position: PublicPosition, from: Slot, to: Slot, card: Card): boolean {
  if (slotKey(from) === slotKey(to)) return false
  const end = exposed(position, to)
  switch (to.kind) {
    case 'foundation':
      return Boolean(position.foundations[to.index]) &&
        (end === undefined ? rank(card) === 1 : suit(end) === suit(card) && rank(card) === rank(end) + 1)
    case 'tableau':
      return Boolean(position.tableau[to.index]) &&
        (end === undefined || red(card) !== red(end) && rank(card) === rank(end) - 1)
    case 'reserve':
    case 'waste':
      return to.player === other(position.active) && end !== undefined
        && suit(card) === suit(end) && Math.abs(rank(card) - rank(end)) === 1
    case 'drawn':
      return false
  }
}

export function canMove(position: PublicPosition, move: Move): boolean {
  const card = exposed(position, move.from)
  return card !== undefined && sourceSlots(position).some(slot => slotKey(slot) === slotKey(move.from))
    && allowed(position, move.from, move.to, card)
}
export function listMoves(position: PublicPosition): Move[] {
  const opponent = other(position.active)
  const destinations: Slot[] = [
    ...position.foundations.map((_, index): Slot => ({ kind: 'foundation', index })),
    ...position.tableau.map((_, index) => tableauSlot(index)),
    { kind: 'reserve', player: opponent }, { kind: 'waste', player: opponent },
  ]
  return sourceSlots(position).flatMap(from => {
    const card = exposed(position, from)
    return card === undefined ? [] : destinations.filter(to => allowed(position, from, to, card)).map(to => ({ from, to }))
  })
}
/**
 * Reserve placements that must be made before drawing: a direct move of the top reserve card to a
 * tableau pile (matching or empty). Loading the reserve onto the opponent is optional and never blocks a draw.
 */
export function reserveObligations(position: PublicPosition): Move[] {
  return position.phase === 'preDraw'
    ? listMoves(position).filter(move => move.from.kind === 'reserve' && move.to.kind === 'tableau')
    : []
}
export function isAceViolation(position: PublicPosition, move: Move): boolean {
  const card = exposed(position, move.from)
  return card !== undefined && rank(card) === 1 && move.to.kind !== 'foundation'
}

function replace<T>(items: readonly T[], index: number, value: T): T[] {
  return items.map((item, i) => i === index ? value : item)
}
function personal<T>(items: Pair<T>, player: Player, value: T): Pair<T> {
  return player === 0 ? [value, items[1]] : [items[0], value]
}
function changeShared<T extends PublicPosition | Position>(position: T, slot: Slot, change: (pile: Pile) => Pile): T {
  if (slot.kind === 'tableau') return { ...position, tableau: replace(position.tableau, slot.index, change(position.tableau[slot.index])) }
  if (slot.kind === 'foundation') return { ...position, foundations: replace(position.foundations, slot.index, change(position.foundations[slot.index])) }
  return position
}

/** Apply an already validated atomic move to a public position. Stop search at a concealed reserve reveal. */
export function movePublic(position: PublicPosition, move: Move): { position: PublicPosition; hidden: boolean } {
  const { from, to } = move
  const card = exposed(position, from)!
  let next = changeShared(position, from, pile => pile.slice(0, -1))
  let hidden = false
  if (from.kind === 'reserve' || from.kind === 'drawn') {
    const p = next.players[from.player]
    hidden = from.kind === 'reserve' && p.reserveCount > 1
    const changed = from.kind === 'reserve' ? { ...p, reserve: null, reserveCount: p.reserveCount - 1 } : { ...p, drawn: null }
    next = { ...next, players: personal(next.players, from.player, changed) }
  }
  next = changeShared(next, to, pile => [...pile, card])
  if (to.kind === 'reserve' || to.kind === 'waste') {
    const p = next.players[to.player]
    const changed = to.kind === 'reserve' ? { ...p, reserve: card, reserveCount: p.reserveCount + 1 }
      : { ...p, waste: card, wasteCount: p.wasteCount + 1 }
    next = { ...next, players: personal(next.players, to.player, changed) }
  }
  return { position: next, hidden }
}

/** Apply an already validated atomic move to the authoritative, ordered piles. */
export function moveLive(position: Position, move: Move): Position {
  const { from, to } = move
  const card = from.kind === 'tableau' ? top(position.tableau[from.index])
    : from.kind === 'reserve' ? top(position.players[from.player].reserve)
      : from.kind === 'drawn' ? position.players[from.player].drawn : undefined
  if (card === undefined || card === null) throw new Error('A validated move requires an exposed source')
  let next = changeShared(position, from, pile => pile.slice(0, -1))
  if (from.kind === 'reserve' || from.kind === 'drawn') {
    const p = next.players[from.player]
    const changed = from.kind === 'reserve' ? { ...p, reserve: p.reserve.slice(0, -1) } : { ...p, drawn: null }
    next = { ...next, players: personal(next.players, from.player, changed), phase: 'preDraw' }
  }
  next = changeShared(next, to, pile => [...pile, card])
  if (to.kind === 'reserve' || to.kind === 'waste') {
    const p = next.players[to.player]
    next = { ...next, players: personal(next.players, to.player, { ...p, [to.kind]: [...p[to.kind], card] }) }
  }
  return next
}

export function updatePersonal(position: Position, player: Player, piles: Personal): Position {
  return { ...position, players: personal(position.players, player, piles) }
}
