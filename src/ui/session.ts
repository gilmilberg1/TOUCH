import {
  applyAction,
  callTouch,
  demonstrate,
  finishProof,
  getPlayerView,
  type Action,
  type GameState,
  type Move,
  type Player,
} from '../engine'

export type Command =
  | { kind: 'play'; action: Action }
  | { kind: 'call'; baseline?: number }
  | { kind: 'prove'; move: Move }
  | { kind: 'finish' }
export type Request =
  { kind: 'start'; seed: number; initial?: GameState } | { kind: 'command'; command: Command; budget: number }

export function screen(state: GameState) {
  const actor = state.discardWindow?.actor ?? state.position.active
  const challenger: Player = actor === 0 ? 1 : 0
  const start = state.discardWindow?.start ?? state.turnStart
  const view = getPlayerView(state)
  const decisions = view.history.flatMap((entry, index) =>
    index >= start && entry.kind === 'action' && entry.actor === actor ? [{ index, action: entry.action }] : [],
  )
  return { ...view, challenger, decisions }
}
export type Screen = ReturnType<typeof screen>
export type Reply = { view: Screen; message: string; unknown: boolean }

const rejections = {
  'reserve-gate': 'Play your reserve before drawing.',
  'wrong-phase': 'That action is unavailable in this phase.',
  'not-active': 'It is the other player’s turn.',
  structural: 'That move cannot be made.',
  'cannot-pass': 'The turn cannot pass from this position.',
  'no-dispute': 'Play a move before calling TOUCH.',
  'calls-exhausted': 'All three incorrect calls have been used.',
  'invalid-baseline': 'Choose a move from this turn.',
  'search-unknown': 'Search limit reached. You can retry with a larger search.',
}

/** The worker keeps the full round and interruption snapshot. Only the public board leaves it. */
export class Session {
  private interruption?: GameState
  constructor(private state: GameState) {}
  view(message = '', unknown = false): Reply {
    return { view: screen(this.state), message, unknown }
  }
  execute(command: Command, budget: number): Reply {
    const state = this.state
    const actor = state.discardWindow?.actor ?? state.position.active
    const player = state.proof?.challenger ?? (actor === 0 ? 1 : 0)
    const options = { budget }
    const base = this.interruption ?? state
    const result =
      command.kind === 'call'
        ? callTouch(base, player, command.baseline)
        : command.kind === 'finish'
          ? finishProof(state, player, options)
          : command.kind === 'prove'
            ? demonstrate(state, player, command.move)
            : applyAction(state, state.position.active, command.action, options)
    if (result.kind === 'rejected') return this.view(rejections[result.reason], result.reason === 'search-unknown')
    if (command.kind === 'call') this.interruption = base
    this.state = result.state
    if (command.kind === 'finish') {
      this.interruption = undefined
      const last = this.state.history.at(-1)
      if (last?.kind === 'touch')
        return this.view(
          last.outcome === 'wrong'
            ? 'Incorrect TOUCH. The interrupted position is restored.'
            : last.retained
              ? 'Correct TOUCH. The proof stands.'
              : 'Correct TOUCH. Turn transferred from the disputed position.',
        )
    }
    return this.view()
  }
}
