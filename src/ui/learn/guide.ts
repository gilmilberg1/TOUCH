import { findChainTransfer, findFoundationRoute, listMoves, movePublic, rank, red, reserveObligations, suit, type PublicPosition } from '../../engine'
import { moveOf, placeOf, type Place, type Step } from './script'

type Carry = { from: Place; to: Place }
const BUDGET = 20000
export const cardAt = (position: PublicPosition, place: Place): number | undefined => {
  const [kind, n] = place.split('-'), i = Number(n)
  return kind === 'tableau' ? position.tableau[i].at(-1) : kind === 'foundation' ? position.foundations[i].at(-1)
    : position.players[i][kind as 'reserve' | 'waste' | 'drawn'] ?? undefined
}
/** Legal single moves, without an ace laid anywhere but the center. */
export const legal = (position: PublicPosition): Carry[] => listMoves(position)
  .map(move => ({ from: placeOf(move.from), to: placeOf(move.to) }))
  .filter(move => move.to.startsWith('foundation-') || rank(cardAt(position, move.from) ?? 0) !== 1)
/** The first move of the shortest way to the center, and how many moves it takes. */
export function wayUp(position: PublicPosition): Carry & { cost: number } | undefined {
  const route = findFoundationRoute(position, { budget: BUDGET })
  return route.kind === 'found' ? { cost: route.cost, from: placeOf(route.moves[0].from), to: placeOf(route.moves[0].to) } : undefined
}
/** Whether a step is the next one of any shortest way to the center, which is `cost` moves long. */
export function onTheWay(position: PublicPosition, step: Step, cost: number): boolean {
  if (!('from' in step) || (step.count ?? 1) > 1 || !legal(position).some(m => m.from === step.from && m.to === step.to)) return false
  if (step.to.startsWith('foundation-')) return cost === 1
  const next = movePublic(position, moveOf(step.from, step.to))
  return !next.hidden && wayUp(next.position)?.cost === cost - 1
}

const rival = (position: PublicPosition, place: Place) => /^(reserve|waste)-/.test(place) && Number(place.split('-')[1]) !== position.active
/** One short reason why a step is refused, in the words of the stages. A step the rules allow gets the rule that comes before it. */
export function whyNot(position: PublicPosition, step: Step): string {
  const up = wayUp(position)
  if ('tap' in step) return step.tap !== 'stock' && step.tap !== 'pass' ? 'Not yet. Play a move first.'
    : up ? 'The center comes first.' : reserveObligations(position).length ? 'The reserve comes first.' : 'There is a better move here.'
  const { from, to, count = 1 } = step
  const moving = count > 1 ? position.tableau[Number(from.slice(8))].at(-count) : cardAt(position, from), under = cardAt(position, to)
  if (moving === undefined) return 'There is a better move here.'
  const kind = to.split('-')[0]
  if (kind === 'foundation') {
    if (under === undefined) { if (rank(moving) !== 1) return 'Only an ace opens a center pile.' }
    else if (suit(under) !== suit(moving)) return 'Another suit. The center keeps one suit.'
    else if (rank(moving) !== rank(under) + 1) return 'The center climbs one at a time.'
  } else if (kind === 'tableau') {
    if (rank(moving) === 1) return 'An ace always goes to the center.'
    if (under !== undefined) {
      if (red(under) === red(moving)) return 'The same color. Switch colors.'
      if (rank(moving) !== rank(under) - 1) return 'On the sides, go down by exactly one.'
    }
    if (count > 1 && findChainTransfer(position, Number(from.slice(8)), Number(to.slice(8)), count, { budget: BUDGET }).kind !== 'found')
      return 'Not enough empty places for this run.'
  } else if (rival(position, to)) {
    if (rank(moving) === 1) return 'An ace always goes to the center.'
    if (under === undefined) return 'An empty pile of theirs takes no card.'
    if (suit(under) !== suit(moving)) return 'Another suit. Load the same suit only.'
    if (Math.abs(rank(under) - rank(moving)) !== 1) return 'Load only one up or one down.'
  } else if (!(from.startsWith('drawn-') && kind === 'waste')) return 'Your own piles take no cards.'
  if (up) return 'The center comes first.'
  if (kind === 'waste' && from.startsWith('drawn-')) return 'It still has a place.'
  return 'Allowed, but there is a better move here.'
}

/** A side card whose move gives the reserve a place, when nothing else does. */
function clears(position: PublicPosition): Carry | undefined {
  if (position.phase !== 'preDraw' || position.players[position.active].reserve === null) return undefined
  return legal(position).filter(m => m.from.startsWith('tableau-')).find(m => {
    const next = movePublic(position, moveOf(m.from, m.to)).position
    return reserveObligations(next).length > 0
  })
}

/** The good step for the player in the short guided game, what it is called, and whether another step is as good. */
export type Advice = { step: Step; say: string; fits: (step: Step) => boolean; idea: 'center' | 'route' | 'side' | 'load' | 'clear' | 'draw' | 'turn over' | 'waste' | 'pass' }
export function advise(position: PublicPosition): Advice {
  const me = position.players[0], all = legal(position), up = wayUp(position)
  const known = (step: Step) => 'from' in step && ((step.count ?? 1) > 1 || all.some(m => m.from === step.from && m.to === step.to))
  if (up) {
    const fits = (step: Step) => onTheWay(position, step, up.cost), step = { from: up.from, to: up.to }
    if (position.phase === 'drawn') return { step, say: 'It can climb to the center.', fits, idea: 'center' }
    return up.cost === 1 ? { step, say: 'One card can climb to the center.', fits, idea: 'center' }
      : { step, say: 'Clear a card, then climb to the center.', fits, idea: 'route' }
  }
  const load = all.find(m => !m.from.startsWith('tableau-') && rival(position, m.to))
  if (position.phase === 'drawn') {
    const side = all.find(m => m.to.startsWith('tableau-')), step = load ?? side ?? { from: 'drawn-0', to: 'waste-0' }
    return { step, say: load ? 'Load it on your opponent.' : side ? 'It has a place on the side.' : 'It has no place. To the waste.',
      fits: s => known(s) || (!load && !side && 'to' in s && s.to === 'waste-0'), idea: load ? 'load' : side ? 'side' : 'waste' }
  }
  if (load) return { step: load, say: 'Load your reserve on your opponent.', fits: known, idea: 'load' }
  const reserve = all.find(m => m.from === 'reserve-0' && m.to.startsWith('tableau-'))
  if (reserve) return { step: reserve, say: 'The reserve fits a side pile.', fits: known, idea: 'side' }
  const clear = clears(position)
  if (clear) return { step: clear, say: 'Clear a place for the reserve.', fits: known, idea: 'clear' }
  if (me.stockCount + me.wasteCount === 0) return { step: { tap: 'pass' }, say: 'No move, so the turn passes.', fits: step => known(step) || ('tap' in step && step.tap === 'pass'), idea: 'pass' }
  return { step: { tap: 'stock' }, say: me.stockCount ? 'No move. Draw a card.' : 'The stock is empty. Turn the waste over.',
    fits: step => known(step) || ('tap' in step && step.tap === 'stock'), idea: me.stockCount ? 'draw' : 'turn over' }
}

/** The partner's next step in the short guided game. Once, it leaves out a card that could climb (`missed`); `load` marks a card laid on the player. */
export function partnerStep(position: PublicPosition, mayMiss: boolean): { step: Step; missed?: Carry; load?: boolean } {
  const all = legal(position), up = wayUp(position), me = position.players[1]
  const reserve = all.find(m => m.from === 'reserve-1' && m.to.startsWith('tableau-'))
  if (mayMiss && position.phase === 'preDraw' && up?.cost === 1 && up.from === 'reserve-1' && reserve) return { step: reserve, missed: { from: up.from, to: up.to } }
  if (up) return { step: { from: up.from, to: up.to } }
  const load = all.find(m => !m.from.startsWith('tableau-') && rival(position, m.to))
  if (load) return { step: load, load: true }
  if (position.phase === 'drawn') return { step: all.find(m => m.to.startsWith('tableau-')) ?? { from: 'drawn-1', to: 'waste-1' } }
  return { step: reserve ?? { tap: me.stockCount + me.wasteCount ? 'stock' : 'pass' } }
}
