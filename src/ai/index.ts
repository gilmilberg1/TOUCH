import { findFoundationRoute, listMoves, rank, suit, type Action, type Move, type PublicPosition, type SearchResult } from '../engine'
import { canMove, exposed, isAceViolation, moveKey, movePublic } from '../engine/moves'
import type { Player } from '../engine'

/** A short text key for a public position, used to vary a level's attention from turn to turn. */
const stateKey = (position: PublicPosition) => JSON.stringify([position.tableau, position.players.map(p => [p.reserve, p.reserveCount, p.wasteCount, p.stockCount])])

export type AiDifficulty = 'easy' | 'normal' | 'hard' | 'expert'
export type AiOptions = { seed?: number; budget?: number; cancelled?: () => boolean }
export type AiDecision = { action: Action; explored: number; status: 'found' | 'no-route' | 'unknown' }

/**
 * `plan` is how many optional moves ahead the computer looks before drawing (loading the opponent,
 * opening tableau spaces, making its reserve playable), and `planRate` how often it bothers to look.
 */
const settings: Record<AiDifficulty, { budget: number; proofDepth: number; reserve: number; load: number; mobility: number; plan: number; planRate: number }> = {
  easy: { budget: 10_000, proofDepth: 1, reserve: 7, load: 0, mobility: 0, plan: 0, planRate: 0 },
  normal: { budget: 12_000, proofDepth: 2, reserve: 10, load: 3, mobility: 1, plan: 1, planRate: 0.5 },
  hard: { budget: 15_000, proofDepth: 4, reserve: 14, load: 6, mobility: 2, plan: 2, planRate: 0.95 },
  expert: { budget: 20_000, proofDepth: Infinity, reserve: 18, load: 9, mobility: 4, plan: 5, planRate: 1 },
}

/** Default maximum public positions expanded per search, before an explicit retry. */
export function getAiSearchBudget(difficulty: AiDifficulty): number {
  return settings[difficulty].budget
}

function budgetFor(difficulty: AiDifficulty, requested?: number): number {
  return requested === undefined || !Number.isFinite(requested)
    ? getAiSearchBudget(difficulty) : Math.max(0, Math.floor(requested))
}

function tieBreak(key: string, seed: number): number {
  let hash = (seed >>> 0) ^ 2166136261
  for (let i = 0; i < key.length; i++) hash = Math.imul(hash ^ key.charCodeAt(i), 16777619)
  return (hash >>> 0) / 4294967296
}

function foundationSearch(position: PublicPosition, budget: number, cancelled?: () => boolean): SearchResult {
  if (budget <= 0 || cancelled?.()) return { kind: 'unknown', explored: 0 }
  const personal = position.players[position.active]
  const cards = position.phase === 'drawn' ? [personal.drawn] : [personal.reserve, ...position.tableau.flat()]
  const possible = cards.some(card => card !== null && position.foundations.some(pile => {
    const top = pile.at(-1)
    return top === undefined ? rank(card) === 1 : suit(card) === suit(top) && rank(card) === rank(top) + 1
  }))
  return possible ? findFoundationRoute(position, { budget, cancelled }) : { kind: 'no-route', explored: 0 }
}

function canPlayReserve(position: PublicPosition, player = position.active): boolean {
  const view: PublicPosition = { ...position, active: player, phase: 'preDraw' }
  return listMoves(view).some(move => move.from.kind === 'reserve' && !isAceViolation(view, move))
}

function score(position: PublicPosition, move: Move, difficulty: AiDifficulty, seed: number): number {
  const weights = settings[difficulty]
  const card = exposed(position, move.from)!
  const next = movePublic(position, move).position
  const source = move.from.kind === 'tableau' ? position.tableau[move.from.index] : undefined
  const target = move.to.kind === 'tableau' ? position.tableau[move.to.index] : undefined
  let value = move.from.kind === 'reserve' ? weights.reserve : move.from.kind === 'drawn' ? 12 : 0
  if (move.to.kind === 'reserve' || move.to.kind === 'waste') value += weights.load
  if (source && source.length > 1) value += 3 + weights.mobility
  if (source && source.length === 1 && target?.length === 0) value -= 12
  if (target?.length) value += 2
  if (target?.length === 0) value -= 2
  if (move.to.kind === 'tableau' && rank(card) >= 10 && target?.length === 0) value += weights.mobility
  const emptyBefore = position.tableau.filter(pile => !pile.length).length
  const emptyAfter = next.tableau.filter(pile => !pile.length).length
  value += (emptyAfter - emptyBefore) * weights.mobility
  if (weights.mobility) {
    const before = listMoves(position).filter(m => m.from.kind === 'reserve').length
    const after = listMoves(next).filter(m => m.from.kind === 'reserve').length
    value += Math.max(-3, Math.min(3, after - before)) * weights.mobility
  }
  if (difficulty === 'expert' && move.to.kind === 'reserve') {
    // Adding work is less useful if the new top lets a blocked opponent unload immediately.
    const before = canPlayReserve(position, move.to.player)
    const after = canPlayReserve(next, move.to.player)
    if (before !== after) value += before ? weights.reserve : -weights.reserve
  }
  return value + tieBreak(moveKey(move), seed) * 0.01
}

/**
 * How good a public position is for `me` between moves of one turn: a smaller own reserve, more cards
 * loaded on the opponent, empty tableau spaces, a reserve or any exposed card that can be played next,
 * and the opponent's reserve left stuck.
 */
export function standing(position: PublicPosition, me: Player): number {
  const own = position.players[me], other = position.players[me === 0 ? 1 : 0]
  const empty = position.tableau.filter(pile => !pile.length).length
  const fits = (card: number | null) => card !== null && position.foundations.some(pile => {
    const top = pile.at(-1)
    return top === undefined ? rank(card) === 1 : suit(card) === suit(top) && rank(card) === rank(top) + 1
  })
  const toFoundation = [own.reserve, ...position.tableau.map(pile => pile.at(-1) ?? null)].some(fits)
  return -20 * own.reserveCount + 10 * (other.reserveCount + other.wasteCount) + 8 * empty
    + (canPlayReserve(position, me) ? 5 : 0) + (toFoundation ? 30 : 0)
    - (other.reserveCount && canPlayReserve(position, me === 0 ? 1 : 0) ? 4 : 0)
}

/** Optional pre-draw moves worth searching: tableau rearrangements and loads from the tableau. */
function planMoves(position: PublicPosition): Move[] {
  return listMoves(position).filter(move => move.from.kind === 'tableau' && move.to.kind !== 'foundation'
    && !isAceViolation(position, move)
    // A lone card moved to another empty space changes nothing.
    && !(move.to.kind === 'tableau' && !position.tableau[move.to.index].length && position.tableau[move.from.index].length === 1))
}

/**
 * The first move of the best sequence of up to `depth` optional moves before drawing, if that sequence
 * leaves the position better than it is now. Ties go to the shorter sequence, so a neutral first move
 * is only made when the move after it is a strict gain, and a turn can never cycle.
 */
export function planBeforeDraw(position: PublicPosition, depth: number, limit = 40_000): Move | null {
  const me = position.active
  // A position reached again by a longer or equal route adds nothing; the node limit bounds deep plans.
  const seen = new Map<string, number>()
  let nodes = 0
  const now = standing(position, me)
  type Best = { move: Move; value: number; length: number }
  const found: { best: Best | null } = { best: null }
  const visit = (board: PublicPosition, first: Move | null, length: number) => {
    if (first) {
      const value = standing(board, me)
      const best = found.best
      if (value > now && (!best || value > best.value || (value === best.value && length < best.length))) found.best = { move: first, value, length }
    }
    if (length >= depth || nodes >= limit) return
    for (const move of planMoves(board)) {
      const next = movePublic(board, move)
      if (next.hidden) continue
      const key = stateKey(next.position)
      if ((seen.get(key) ?? Infinity) <= length + 1) continue
      seen.set(key, length + 1)
      nodes++
      visit(next.position, first ?? move, length + 1)
    }
  }
  visit(position, null, 0)
  return found.best?.move ?? null
}

/**
 * Select using public cards only. An unknown result is explicitly marked: the
 * fallback is structurally playable, but its priority cannot be certified.
 */
export function chooseAction(position: PublicPosition, difficulty: AiDifficulty, options: AiOptions = {}): AiDecision {
  const result = foundationSearch(position, budgetFor(difficulty, options.budget), options.cancelled)
  if (result.kind === 'found') return { action: { kind: 'move', move: result.moves[0] }, explored: result.explored, status: 'found' }

  const moves = listMoves(position).filter(move => !isAceViolation(position, move))
  const reserve = moves.filter(move => move.from.kind === 'reserve')
  const candidates = position.phase === 'preDraw' && reserve.length ? reserve : moves
  const seed = options.seed ?? 0
  const ordered = candidates.map(move => ({ move, value: score(position, move, difficulty, seed) }))
    .sort((a, b) => b.value - a.value || moveKey(a.move).localeCompare(moveKey(b.move)))
  // Before drawing, stronger levels look a few optional moves ahead for loads and open spaces.
  const weights = settings[difficulty]
  const looks = position.phase === 'preDraw' && !reserve.length && result.kind === 'no-route' && weights.plan > 0
    && (weights.planRate >= 1 || tieBreak(stateKey(position), seed + 7) < weights.planRate)
  const planned = looks ? planBeforeDraw(position, weights.plan) : null
  const own = position.players[position.active]
  const canDraw = position.phase === 'preDraw' && (own.stockCount > 0 || own.wasteCount > 0)
  let action: Action
  if (position.phase === 'drawn') action = ordered.length ? { kind: 'move', move: ordered[0].move } : { kind: 'discard' }
  else if (reserve.length) action = { kind: 'move', move: ordered[0].move }
  else if (planned) action = { kind: 'move', move: planned }
  else if (canDraw) action = { kind: 'draw' }
  else if (ordered.length && result.kind === 'unknown') action = { kind: 'move', move: ordered[0].move }
  else action = { kind: 'pass' }
  return { action, explored: result.explored, status: result.kind }
}

/**
 * Prove a missed shortest route from the actor's public baseline. Empty moves
 * denote a disputed draw, discard or pass. Unknown searches never challenge.
 */
export function detectTouchViolation(
  position: PublicPosition, movesSinceBaseline: readonly Move[], difficulty: AiDifficulty, options: AiOptions = {},
): { route: readonly Move[]; cost: number } | null {
  const result = assessTouchViolation(position, movesSinceBaseline, difficulty, options)
  return result.kind === 'violation' ? result.proof : null
}

export function assessTouchViolation(
  position: PublicPosition, movesSinceBaseline: readonly Move[], difficulty: AiDifficulty, options: AiOptions = {},
): { kind: 'violation'; proof: { route: readonly Move[]; cost: number } } | { kind: 'none' | 'unknown' } {
  const budget = budgetFor(difficulty, options.budget)
  const shortest = foundationSearch(position, budget, options.cancelled)
  if (shortest.kind === 'unknown') return { kind: 'unknown' }
  if (shortest.kind !== 'found' || shortest.cost > settings[difficulty].proofDepth) return { kind: 'none' }
  const violation = { kind: 'violation' as const, proof: { route: shortest.moves, cost: shortest.cost } }
  let board = position
  let spent = 0
  for (const move of movesSinceBaseline) {
    if (!canMove(board, move)) return { kind: 'none' }
    spent++
    if (isAceViolation(board, move)) return violation
    if (move.to.kind === 'foundation') return spent > shortest.cost ? violation : { kind: 'none' }
    if (spent >= shortest.cost || board.phase === 'drawn') return violation
    const next = movePublic(board, move)
    if (next.hidden) return violation
    board = next.position
  }
  if (!spent) return violation
  const continuation = foundationSearch(board, Math.max(0, budget - shortest.explored), options.cancelled)
  if (continuation.kind === 'unknown') return { kind: 'unknown' }
  return continuation.kind === 'found' && spent + continuation.cost <= shortest.cost
    ? { kind: 'none' } : violation
}
