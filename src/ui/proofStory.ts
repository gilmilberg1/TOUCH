import type { Move, PublicPosition, Slot } from '../engine'

/** The exposed card of a slot on a public board, if it is known. */
export function cardAt(board: PublicPosition, slot: Slot): number | undefined {
  if ('index' in slot) return (slot.kind === 'tableau' ? board.tableau : board.foundations)[slot.index]?.at(-1)
  const top = board.players[slot.player][slot.kind]
  return top ?? undefined
}

/**
 * The card each remaining move of a proof route carries, replayed on a copy of the public board.
 * A personal pile's next card is hidden, so it reads as unknown once its top has moved.
 */
export function routeCards(board: PublicPosition, route: readonly Move[]): (number | undefined)[] {
  const tableau = board.tableau.map(pile => [...pile])
  const foundations = board.foundations.map(pile => [...pile])
  const tops = board.players.map(p => ({ reserve: p.reserve, waste: p.waste, drawn: p.drawn }))
  const take = (slot: Slot) => {
    if ('index' in slot) return (slot.kind === 'tableau' ? tableau : foundations)[slot.index].pop()
    const card = tops[slot.player][slot.kind]
    tops[slot.player][slot.kind] = null
    return card ?? undefined
  }
  const put = (slot: Slot, card: number | undefined) => {
    if (card === undefined) return
    if ('index' in slot) (slot.kind === 'tableau' ? tableau : foundations)[slot.index].push(card)
    else tops[slot.player][slot.kind] = card
  }
  return route.map(move => {
    const card = take(move.from)
    put(move.to, card)
    return card
  })
}
