import {
  applyAction, callTouch, createGame, demonstrate, finishProof, publicPosition,
  type GameState, type Move, type Player, type PublicPosition,
} from '../engine'
import { assessTouchViolation, chooseAction, type AiDifficulty } from './index'

export type SimulationOptions = {
  seeds: readonly number[]
  difficulties: readonly [AiDifficulty, AiDifficulty]
  moveCap?: number
  budget?: number
}
export type SimulationResult = {
  games: number
  winsByLevel: Record<AiDifficulty, number>
  draws: number
  incomplete: number
  capReached: number
  unknownStopped: number
  invalidStopped: number
  unresolved: number
  meanMoves: number
  meanCompletedMoves: number
  maxMoves: number
  invalidAttempts: number
  unknown: number
  touchCalls: number
  touchCorrect: number
  touchWrong: number
  cycles: number
  meanDecisionMs: number
  maxDecisionMs: number
}

/** Run independent seeded rounds without exposing authoritative state to either AI. */
export function simulate(options: SimulationOptions): SimulationResult {
  const result: SimulationResult = {
    games: options.seeds.length, winsByLevel: { easy: 0, normal: 0, hard: 0, expert: 0 },
    draws: 0, incomplete: 0, capReached: 0, unknownStopped: 0, invalidStopped: 0,
    unresolved: 0, meanMoves: 0, meanCompletedMoves: 0, maxMoves: 0, invalidAttempts: 0, unknown: 0,
    touchCalls: 0, touchCorrect: 0, touchWrong: 0, cycles: 0, meanDecisionMs: 0, maxDecisionMs: 0,
  }
  const cap = Math.max(0, Math.floor(options.moveCap ?? 1200))
  const budget = options.budget
  let totalMoves = 0
  let completedMoves = 0
  let completedGames = 0
  let decisionCount = 0
  let totalLatency = 0
  for (const seed of options.seeds) {
    let state: GameState = createGame(seed)
    let baseline: PublicPosition | undefined
    let baselineIndex = 0
    let segment: Move[] = []
    let moves = 0
    let stop: 'unknown' | 'invalid' | undefined
    const seen = new Set<string>()
    while (!state.end && moves < cap) {
      const position = publicPosition(state.position)
      const key = JSON.stringify(position)
      if (seen.has(key)) result.cycles++
      else seen.add(key)
      if (!baseline) { baseline = position; baselineIndex = state.history.length; segment = [] }
      const actor = position.active
      const level = options.difficulties[actor]
      const started = performance.now()
      const decision = chooseAction(position, level, { seed: actor, budget })
      const duration = performance.now() - started
      decisionCount++
      totalLatency += duration
      result.maxDecisionMs = Math.max(result.maxDecisionMs, duration)
      if (decision.status === 'unknown') { result.unknown++; stop = 'unknown'; break }
      const historyLength = state.history.length
      const transition = applyAction(state, actor, decision.action, { budget })
      if (transition.kind === 'rejected') {
        if (transition.reason === 'search-unknown') { result.unknown++; stop = 'unknown' }
        else { result.invalidAttempts++; stop = 'invalid' }
        break
      }
      state = transition.state
      if (state.history.length > historyLength) moves++
      if (state.end) break
      if (decision.action.kind === 'move') segment.push(decision.action.move)
      const challenger: Player = actor === 0 ? 1 : 0
      const assessment = state.wrongCalls[challenger] < 3
        ? assessTouchViolation(baseline, segment, options.difficulties[challenger], { seed: challenger, budget })
        : { kind: 'none' as const }
      if (assessment.kind === 'unknown') result.unknown++
      if (assessment.kind === 'violation') {
        const called = callTouch(state, challenger, baselineIndex)
        if (called.kind === 'rejected') { result.invalidAttempts++; stop = 'invalid'; break }
        result.touchCalls++
        state = called.state
        let failed = false
        for (const move of assessment.proof.route) {
          const demonstrated = demonstrate(state, challenger, move)
          if (demonstrated.kind === 'rejected') { result.invalidAttempts++; stop = 'invalid'; failed = true; break }
          state = demonstrated.state
        }
        if (failed) break
        const finished = finishProof(state, challenger, { budget })
        if (finished.kind === 'rejected') {
          if (finished.reason === 'search-unknown') { result.unknown++; stop = 'unknown' }
          else { result.invalidAttempts++; stop = 'invalid' }
          break
        }
        state = finished.state
        const entry = state.history.at(-1)
        if (entry?.kind === 'touch' && entry.outcome === 'correct') result.touchCorrect++
        else result.touchWrong++
        baseline = undefined
      } else if (decision.action.kind !== 'move' || decision.action.move.to.kind === 'foundation'
        || decision.action.move.from.kind === 'drawn') {
        baseline = undefined
      }
    }
    totalMoves += moves
    result.maxMoves = Math.max(result.maxMoves, moves)
    if (state.end?.kind === 'win' || state.end?.kind === 'draw') {
      completedGames++
      completedMoves += moves
    }
    if (state.end?.kind === 'win') result.winsByLevel[options.difficulties[state.end.player]]++
    else if (state.end?.kind === 'draw') result.draws++
    else {
      result.incomplete++
      if (state.end?.kind === 'unresolved') result.unresolved++
      else if (stop === 'unknown') result.unknownStopped++
      else if (stop === 'invalid') result.invalidStopped++
      else if (moves >= cap) result.capReached++
    }
  }
  result.meanMoves = options.seeds.length ? totalMoves / options.seeds.length : 0
  result.meanCompletedMoves = completedGames ? completedMoves / completedGames : 0
  result.meanDecisionMs = decisionCount ? totalLatency / decisionCount : 0
  return result
}
