import {
  applyAction,
  callTouch,
  demonstrate,
  finishProof,
  getPlayerView,
  publicPosition,
  type Action,
  type GameState,
  type Move,
  type Player,
} from '../engine'
import { assessTouchViolation, chooseAction, type AiDifficulty } from '../ai'

export type Mode = 'local' | 'computer'

export type Command =
  | { kind: 'play'; action: Action }
  | { kind: 'call'; baseline?: number }
  | { kind: 'prove'; move: Move }
  | { kind: 'finish' }
export type Request =
  | { kind: 'start'; seed: number; initial?: GameState; mode?: Mode }
  | { kind: 'command'; command: Command; budget: number; id?: number }
  | { kind: 'plan'; difficulty: AiDifficulty; seed: number; budget?: number; id: number }
  | { kind: 'advance'; budget: number; id: number }
  | { kind: 'replay'; budget: number; id: number }
  | { kind: 'hint'; seed: number; budget: number; id: number }
  | { kind: 'undo'; id: number }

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
/** `route` and `step`: the computer's public proof route and how many of its moves are shown, while it proves a TOUCH. */
export type Reply = { view: Screen; message: string; unknown: boolean; canUndo?: boolean; route?: readonly Move[]; step?: number }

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

/** Messages that mean the player's own action was refused (not a search limit). */
export const playerRejections: ReadonlySet<string> = new Set(Object.entries(rejections).filter(([reason]) => reason !== 'search-unknown').map(([, text]) => text))

/** The worker keeps the full round and interruption snapshot. Only the public board leaves it. */
export class Session {
  private planned?: { kind: 'action'; action: Action } | { kind: 'proof'; baseline: number; moves: readonly Move[]; step: number }
  private notice = ''
  /** Positions before each of the player's placements this turn, before drawing (undo on Easy). */
  private undoStack: GameState[] = []
  constructor(private state: GameState, private mode: Mode = 'local', private interruption?: GameState) {}
  checkpoint() { return { state: this.state, interruption: this.interruption } }
  view(message = '', unknown = false): Reply {
    const plan = this.planned
    const proving = plan?.kind === 'proof' && this.state.proof?.challenger === 1 && plan.step >= 0
    return { view: screen(this.state), message, unknown, canUndo: this.undoStack.length > 0,
      ...(proving ? { route: plan.moves, step: plan.step } : {}) }
  }
  execute(command: Command, budget: number): Reply {
    const state = this.state
    const actor = state.discardWindow?.actor ?? state.position.active
    const player = state.proof?.challenger ?? (actor === 0 ? 1 : 0)
    if (this.mode === 'computer' &&
      ((command.kind === 'play' && state.position.active !== 0) ||
       (command.kind !== 'play' && player !== 0))) {
      return this.view('Wait for your turn.')
    }
    const placement = command.kind === 'play' && (command.action.kind === 'move' || command.action.kind === 'chain') &&
      state.position.phase === 'preDraw' && !state.proof && !state.discardWindow
    const result = this.transition(command, budget)
    if (this.state !== state) {
      this.planned = undefined
      if (placement && this.mode === 'computer') this.undoStack.push(state)
      else this.undoStack = []
      return this.view(result.message, result.unknown)
    }
    return result
  }

  /** Restore the position before the player's last placement this turn. Only placements before a draw can be undone. */
  undo(): Reply {
    const previous = this.undoStack.pop()
    if (!previous || this.state.proof || this.state.end || this.state.position.active !== 0) return this.view()
    this.state = previous
    this.planned = undefined
    this.interruption = undefined
    return this.view()
  }
  private transition(command: Command, budget: number): Reply {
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

  /** Plan from public snapshots; the candidate is not applied until a separate advance. */
  plan(difficulty: AiDifficulty, seed: number, budget: number): boolean {
    this.planned = undefined
    this.notice = ''
    const state = this.state
    if (this.mode !== 'computer' || state.end || state.proof) return false
    const actor = state.discardWindow?.actor ?? state.position.active
    const start = state.discardWindow?.start ?? state.turnStart
    if (actor === 0 && state.wrongCalls[1] < 3) {
      const entries = state.history.map((entry, index) => ({ entry, index }))
        .slice(start).filter(({ entry }) => entry.kind === 'action' && entry.actor === 0)
      for (let i = entries.length - 1; i >= 0; i--) {
        const first = entries[i]
        if (first.entry.kind !== 'action' || !('before' in first.entry)) continue
        const suffix = entries.slice(i)
        if (suffix.some(({ entry }) => entry.kind !== 'action' || !entry.moves.length) &&
          !(suffix.length === 1 && first.entry.moves.length === 0)) continue
        const moves = suffix.flatMap(({ entry }) => entry.moves)
        const assessment = assessTouchViolation(publicPosition(first.entry.before), moves, difficulty, { seed, budget })
        if (assessment.kind === 'unknown') {
          this.notice = 'Computer TOUCH search was inconclusive. Retry with a larger search.'
          return false
        }
        if (assessment.kind !== 'violation') continue
        let trial = callTouch(state, 1, first.index)
        if (trial.kind !== 'accepted') continue
        let trialState = trial.state
        for (const move of assessment.proof.route) {
          trial = demonstrate(trialState, 1, move)
          if (trial.kind !== 'accepted') break
          trialState = trial.state
        }
        if (trial.kind !== 'accepted') continue
        trial = finishProof(trialState, 1, { budget })
        if (trial.kind === 'rejected' && trial.reason === 'search-unknown') {
          this.notice = 'Computer TOUCH search was inconclusive. Retry with a larger search.'
          return false
        }
        if (trial.kind !== 'accepted') continue
        const last = trial.state.history.at(-1)
        if (last?.kind !== 'touch' || last.outcome !== 'correct') continue
        this.planned = { kind: 'proof', baseline: first.index, moves: assessment.proof.route, step: -1 }
        return true
      }
    }
    if (state.position.active !== 1) return false
    const choice = chooseAction(publicPosition(state.position), difficulty, { seed, budget })
    if (choice.status === 'unknown') {
      this.notice = 'Computer route search was inconclusive. Retry with a larger search.'
      return false
    }
    this.planned = { kind: 'action', action: choice.action }
    return true
  }

  advance(budget: number): Reply {
    const plan = this.planned
    if (!plan) return this.view()
    this.undoStack = []
    if (plan.kind === 'action') {
      const result = this.transition({ kind: 'play', action: plan.action }, budget)
      if (result.unknown) {
        this.notice = 'Computer route search was inconclusive. Retry with a larger search.'
        return this.view(this.notice, true)
      }
      this.planned = undefined
      return result
    }
    if (plan.step < 0) {
      plan.step = 0
      return this.transition({ kind: 'call', baseline: plan.baseline }, budget)
    }
    if (plan.step < plan.moves.length) {
      const move = plan.moves[plan.step++]
      return this.transition({ kind: 'prove', move }, budget)
    }
    const result = this.transition({ kind: 'finish' }, budget)
    if (result.unknown) {
      this.notice = 'Computer TOUCH search was inconclusive. Retry with a larger search.'
      return this.view(this.notice, true)
    }
    this.planned = undefined
    return result
  }

  replay(budget: number): Reply {
    const plan = this.planned
    if (!plan || plan.kind !== 'proof' || !this.state.proof || !this.interruption) return this.view()
    const result = this.transition({ kind: 'call', baseline: plan.baseline }, budget)
    if (this.state.proof?.moves.length === 0) plan.step = 0
    return result
  }

  /**
   * Suggest an action for the human player (seat 0) from the public board, using the strongest
   * computer level. Nothing is applied. Returns undefined when there is nothing to suggest.
   */
  hint(seed: number, budget: number): Action | undefined {
    const state = this.state
    if (this.mode !== 'computer' || state.end || state.proof || state.position.active !== 0) return undefined
    const choice = chooseAction(publicPosition(state.position), 'hard', { seed, budget })
    return choice.status === 'unknown' ? undefined : choice.action
  }

  hasPlan() { return !!this.planned }
  planMessage() { return this.notice }
  /** The kind of the next planned step, so the page can pace it: routine draws and discards go faster than placements. */
  plannedKind() { return this.planned?.kind === 'action' ? this.planned.action.kind : this.planned ? 'proof' : undefined }
}
