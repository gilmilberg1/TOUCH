import { canMove, isAceViolation, listMoves, movePublic, tableauSlot } from './moves'
import type { Move, PublicPosition } from './types'

export type SearchOptions = { readonly budget?: number; readonly cancelled?: () => boolean }
export type SearchResult =
  | { readonly kind: 'found'; readonly moves: readonly Move[]; readonly cost: number; readonly explored: number }
  | { readonly kind: 'no-route' | 'unknown'; readonly explored: number }

type Node = { board: PublicPosition; parent: number; move?: Move }
const defaultBudget = 10_000

function breadthFirst(
  board: PublicPosition,
  key: (position: PublicPosition) => string,
  edges: (position: PublicPosition) => Move[],
  goal: (position: PublicPosition, move: Move) => boolean,
  options: SearchOptions,
): SearchResult {
  const requested = options.budget ?? defaultBudget
  const budget = Number.isFinite(requested) ? Math.max(0, Math.floor(requested)) : defaultBudget
  const queue: Node[] = [{ board, parent: -1 }]
  const visited = new Set([key(board)])
  let explored = 0
  let truncated = false
  while (explored < queue.length) {
    if (explored >= budget || options.cancelled?.()) return { kind: 'unknown', explored }
    const index = explored++
    const node = queue[index]
    const nextMoves = edges(node.board)
    for (const move of nextMoves) {
      if (!goal(node.board, move)) continue
      const moves = [move]
      for (let parent = index; queue[parent].move; parent = queue[parent].parent) moves.push(queue[parent].move!)
      return { kind: 'found', moves: moves.reverse(), cost: moves.length, explored }
    }
    for (const move of nextMoves) {
      const next = movePublic(node.board, move)
      if (next.hidden) continue
      const hash = key(next.position)
      if (visited.has(hash)) continue
      if (queue.length >= budget) {
        truncated = true
        continue
      }
      visited.add(hash)
      queue.push({ board: next.position, parent: index, move })
    }
  }
  return { kind: truncated ? 'unknown' : 'no-route', explored }
}

// Deck twins and permutations of shared slots are interchangeable for foundation reachability.
// Nodes retain real slot indexes so the returned witness can be replayed verbatim.
function foundationKey(board: PublicPosition) {
  const tableau = board.tableau.map(pile => pile.map(card => card % 52).join(',')).sort()
  const personal = board.players.map(p => [p.reserve === null ? -1 : p.reserve % 52, p.reserveCount,
    p.waste === null ? -1 : p.waste % 52, p.drawn === null ? -1 : p.drawn % 52])
  return JSON.stringify([tableau, personal])
}

/** Find the exact minimum number of public atomic moves before the first foundation placement. */
export function findFoundationRoute(board: PublicPosition, options: SearchOptions = {}): SearchResult {
  return breadthFirst(board, foundationKey, position => listMoves(position).filter(move =>
    !isAceViolation(position, move) && (position.phase === 'preDraw' || move.to.kind === 'foundation')),
  (_, move) => move.to.kind === 'foundation', options)
}

/** Find an atomic tableau witness that transfers the selected tail and restores all other piles. */
export function findChainTransfer(board: PublicPosition, from: number, to: number, count: number, options: SearchOptions = {}): SearchResult {
  const source = board.tableau[from]
  const dest = board.tableau[to]
  if (board.phase !== 'preDraw' || from === to || !source || !dest || !Number.isInteger(count) || count < 1 || count > source.length) {
    return { kind: 'no-route', explored: 0 }
  }
  const tail = source.slice(-count)
  const expected = board.tableau.map((pile, i) => i === from ? pile.slice(0, -count) : i === to ? [...pile, ...tail] : pile)
  const bottom = tail[0]
  // Reject an incompatible final layout without exploring temporary placements.
  const fit = { ...board, tableau: board.tableau.map((pile, i) => i === from ? [bottom] : pile) }
  if (!canMove(fit, { from: tableauSlot(from), to: tableauSlot(to) })) return { kind: 'no-route', explored: 0 }
  const goal = JSON.stringify(expected)
  return breadthFirst(board, position => JSON.stringify(position.tableau),
    position => listMoves(position).filter(move =>
      move.from.kind === 'tableau' && move.to.kind === 'tableau'),
    (position, move) => JSON.stringify(movePublic(position, move).position.tableau) === goal, options)
}
