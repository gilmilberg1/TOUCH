import type { Action, Move, Player, Slot } from '../../engine'
import type { Command } from '../session'

/** A pile as the table names it: `reserve-0`, `tableau-3`, `foundation-1`, `drawn-0`, `waste-0` or `stock-0`. */
export type Place = string
/** What a player did or should do, in the table's own words: a card from one pile to another, or one tap. */
export type Step = { from: Place; to: Place; count?: number } | { tap: 'stock' | 'call' | 'finish' | 'pass' | 'hint' | 'undo' }

export const placeOf = (slot: Slot): Place => slot.kind + '-' + ('index' in slot ? slot.index : slot.player)
export function slotOf(place: Place): Slot {
  const [kind, n] = place.split('-')
  return kind === 'tableau' || kind === 'foundation' ? { kind, index: Number(n) }
    : { kind: kind as 'reserve' | 'waste' | 'drawn', player: Number(n) as Player }
}
export const moveOf = (from: Place, to: Place): Move => ({ from: slotOf(from), to: slotOf(to) })

/** The command the table sends for a step. In a proof the same drag demonstrates a route. */
export function commandOf(step: Step, proving = false): Command {
  if ('tap' in step) return step.tap === 'call' ? { kind: 'call' } : step.tap === 'finish' ? { kind: 'finish' }
    : { kind: 'play', action: { kind: step.tap === 'stock' ? 'draw' : 'pass' } }
  if (proving) return { kind: 'prove', move: moveOf(step.from, step.to) }
  if (step.from.startsWith('drawn-') && step.to === step.from.replace('drawn', 'waste')) return { kind: 'play', action: { kind: 'discard' } }
  if ((step.count ?? 1) > 1) return { kind: 'play', action: { kind: 'chain', from: Number(step.from.slice(8)), to: Number(step.to.slice(8)), count: step.count! } }
  return { kind: 'play', action: { kind: 'move', move: moveOf(step.from, step.to) } }
}

/** The step a table command stands for. */
export function stepOf(command: Command, active: Player): Step {
  if (command.kind === 'call') return { tap: 'call' }
  if (command.kind === 'finish') return { tap: 'finish' }
  if (command.kind === 'prove') return { from: placeOf(command.move.from), to: placeOf(command.move.to) }
  const action: Action = command.action
  if (action.kind === 'move') return { from: placeOf(action.move.from), to: placeOf(action.move.to) }
  if (action.kind === 'chain') return { from: 'tableau-' + action.from, to: 'tableau-' + action.to, count: action.count }
  if (action.kind === 'discard') return { from: 'drawn-' + active, to: 'waste-' + active }
  return { tap: action.kind === 'draw' ? 'stock' : 'pass' }
}
export const sameStep = (a: Step, b: Step) => 'tap' in a || 'tap' in b ? 'tap' in a && 'tap' in b && a.tap === b.tap
  : a.from === b.from && a.to === b.to && (a.count ?? 1) === (b.count ?? 1)
