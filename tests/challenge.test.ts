import { describe, expect, it } from 'vitest'
import {
  applyAction, callTouch, createGame, demonstrate, finishProof, getPlayerView, listMoves, publicPosition,
  type GameState, type Move, type Player,
} from '../src/engine'
import { accepted, cards, drawn, emptySlots, fixture, foundation, move, personal, reserve, routeBoard, table, waste } from './fixtures'

const shared = [move(table(0), table(1)), move(table(0), foundation())]
function live(state: GameState, move: Move) {
  return accepted(applyAction(state, state.position.active, { kind: 'move', move }))
}
function proof(state: GameState, challenger: Player, moves: readonly Move[], baseline?: number) {
  return moves.reduce((next, step) => accepted(demonstrate(next, challenger, step)),
    accepted(callTouch(state, challenger, baseline)))
}

describe('actor-specific TOUCH', () => {
  it('accepts the shortest multi-step demonstration and keeps shared moves under the new actor', () => {
    const initial = fixture(routeBoard())
    const interrupted = live(initial, move(reserve(), table(2)))
    expect(interrupted.position.tableau[2]).toEqual([11])
    const staged = proof(interrupted, 1, shared)
    expect(staged.position).toBe(interrupted.position)
    expect(getPlayerView(staged).phase).toBe('proof')
    expect(getPlayerView(staged).position.foundations[0].at(-1)).toBe(8)
    expect(applyAction(staged, 0, { kind: 'draw' })).toMatchObject({ kind: 'rejected', reason: 'wrong-phase' })
    const result = accepted(finishProof(staged, 1))
    expect(result.position.active).toBe(1)
    expect(result.position.players[0]).toEqual(initial.position.players[0])
    expect(result.position.tableau[1]).toEqual([20])
    expect(result.position.foundations[0].at(-1)).toBe(8)
    expect(result.wrongCalls).toEqual([0, 0])
    expect(result.history.at(-1)).toMatchObject({ outcome: 'correct', retained: true, moves: shared, ruling: { reason: 'missed', shortest: shared.length, proved: shared.length } })
    expect(cards(result)).toEqual(cards(initial))
  })

  it('undoes an actor-specific loading demonstration when the recipient becomes active', () => {
    const layout = routeBoard()
    const initial = fixture({
      ...layout, tableau: [layout.tableau[0], [12], [25], [38], [51], [24], [37], [10]],
      players: [personal({ stock: [42] }), personal({ stock: [44], waste: [21] })],
    })
    const interrupted = accepted(applyAction(initial, 0, { kind: 'draw' }))
    const witness = [move(table(0), waste()), move(table(0), foundation())]
    const staged = proof(interrupted, 1, witness)
    expect(getPlayerView(staged).position.players[1].waste).toBe(20)
    const result = accepted(finishProof(staged, 1))
    expect(result.position.players[1].waste).toEqual([21])
    expect(result.position.players[0].waste).toEqual([42])
    expect(result.position.tableau).toEqual(initial.position.tableau)
    expect(result.position.foundations).toEqual(initial.position.foundations)
    expect(result.position.active).toBe(1)
    expect(result.history.at(-1)).toMatchObject({ outcome: 'correct', retained: false })
    expect(cards(result)).toEqual(cards(initial))
  })

  it('leaves a shorter personal route for the new player and supports a counterchallenge', () => {
    const initial = fixture({ ...routeBoard(), players: [
      personal({ reserve: [11], stock: [42] }), personal({ reserve: [60], stock: [44] }),
    ] })
    const interrupted = live(initial, move(reserve(), table(2)))
    const result = accepted(finishProof(proof(interrupted, 1, shared), 1))
    expect(result.history.at(-1)).toMatchObject({ outcome: 'correct', retained: false })
    expect(result.position).toEqual({ ...initial.position, active: 1 })
    const skipped = live(result, move(reserve(1), table(2)))
    const counter = accepted(finishProof(proof(skipped, 0, [move(reserve(1), foundation())]), 0))
    expect(counter.position).toEqual(initial.position)
    expect(counter.wrongCalls).toEqual([0, 0])
    expect(counter.history.at(-1)).toMatchObject({ actor: 0, outcome: 'correct', retained: false })
    expect(cards(counter)).toEqual(cards(initial))
  })

  it('leaves an equal shortest live prefix or a completed equal route intact', () => {
    const initial = fixture(routeBoard())
    const prefix = live(initial, move(table(0), table(2)))
    for (const interruption of [prefix, live(prefix, move(table(0), foundation()))]) {
      const result = accepted(finishProof(proof(interruption, 1, shared, 0), 1))
      expect(result.position).toBe(interruption.position)
      expect(result.boundaries).toBe(interruption.boundaries)
      expect(result.wrongCalls).toEqual([0, 1])
      expect(result.history.at(-1)).toMatchObject({ outcome: 'wrong', retained: false, ruling: { reason: 'original-as-short', shortest: shared.length } })
    }
  })

  it('rejects a longer demonstration, exhausts three allowances, and preserves the interrupted snapshot', () => {
    let state = live(fixture(routeBoard()), move(reserve(), table(2)))
    const interrupted = state.position
    const longer = [shared[0], move(table(1), table(3)), shared[1]]
    for (let n = 1; n <= 3; n++) {
      state = accepted(finishProof(proof(state, 1, longer, 0), 1))
      expect(state.position).toBe(interrupted)
      expect(state.wrongCalls).toEqual([0, n])
      expect(cards(state)).toEqual(cards({ ...state, position: interrupted }))
    }
    expect(callTouch(state, 1)).toMatchObject({ kind: 'rejected', reason: 'calls-exhausted' })
  })

  it('challenges a completed longer route from its original decision', () => {
    let state = fixture(routeBoard())
    state = live(state, move(table(0), table(2)))
    state = live(state, move(table(2), table(3)))
    state = live(state, move(table(0), foundation()))
    const result = accepted(finishProof(proof(state, 1, shared, 0), 1))
    expect(result.history.at(-1)).toMatchObject({ outcome: 'correct', retained: true })
    expect(result.position.tableau[1]).toEqual([20])
    expect(result.position.tableau[3]).toEqual([])
    expect(cards(result)).toEqual(cards(state))
  })

  it('does not charge or settle when bounded search cannot certify the proof', () => {
    const interrupted = live(fixture(routeBoard()), move(reserve(), table(2)))
    const staged = proof(interrupted, 1, shared)
    expect(finishProof(staged, 1, { budget: 1 })).toEqual({ kind: 'rejected', reason: 'search-unknown', state: staged })
    expect(accepted(finishProof(staged, 1)).position.active).toBe(1)
  })

  it('opens an immediate proof only for an actionable opponent and freezes original moves', () => {
    const initial = fixture(routeBoard())
    expect(callTouch(initial, 1)).toMatchObject({ kind: 'rejected', reason: 'no-dispute' })
    const interrupted = live(initial, move(reserve(), table(2)))
    expect(callTouch(interrupted, 0)).toMatchObject({ kind: 'rejected', reason: 'not-active' })
    expect(callTouch(interrupted, 1, 9)).toMatchObject({ kind: 'rejected', reason: 'invalid-baseline' })
    const staged = accepted(callTouch(interrupted, 1))
    expect(demonstrate(staged, 0, shared[0])).toMatchObject({ kind: 'rejected', reason: 'not-active' })
    expect(demonstrate(staged, 1, move(reserve(1), table(2)))).toMatchObject({ kind: 'rejected', reason: 'structural' })
    expect(accepted(finishProof(staged, 1)).wrongCalls).toEqual([0, 1])
  })
})

describe('concealed material and discarded draws', () => {
  it('keeps an Ace load challengeable and rewinds its exposed reserve successor', () => {
    const initial = fixture({ players: [
      personal({ reserve: [40, 13], stock: [42] }), personal({ reserve: [14], stock: [44] }),
    ] })
    const interrupted = live(initial, move(reserve(), reserve(1)))
    expect(getPlayerView(interrupted).position.players[0].reserve).toBe(40)
    const staged = proof(interrupted, 1, [move(reserve(), foundation())])
    expect(getPlayerView(staged).position.players[0]).toMatchObject({ reserve: null, reserveCount: 1 })
    expect(JSON.stringify(getPlayerView(staged))).not.toContain('stock":')
    const result = accepted(finishProof(staged, 1))
    expect(getPlayerView(result).position.players[0]).toMatchObject({ reserve: 13, reserveCount: 2 })
    expect(result.history.at(-1)).toMatchObject({ outcome: 'correct', retained: false })
    expect(cards(result)).toEqual(cards(initial))
  })

  it('stops an unfinished proof at a hidden reveal and restores live information on wrong submission', () => {
    const initial = fixture({ players: [
      personal({ reserve: [40, 20], stock: [42] }), personal({ reserve: [14], stock: [44] }),
    ] })
    const interrupted = live(initial, move(reserve(), table(2)))
    const staged = proof(interrupted, 1, [move(reserve(), table(1))])
    expect(getPlayerView(staged).proof?.closed).toBe(true)
    expect(getPlayerView(staged).position.players[0].reserve).toBeNull()
    expect(demonstrate(staged, 1, move(reserve(), foundation()))).toMatchObject({ kind: 'rejected', reason: 'wrong-phase' })
    const result = accepted(finishProof(staged, 1))
    expect(result.position).toBe(interrupted.position)
    expect(getPlayerView(result).position.players[0].reserve).toBe(40)
  })

  it('keeps a violating recycled draw in waste even after the original player placed it', () => {
    const layout = routeBoard()
    layout.tableau[0] = [8]
    const initial = fixture({ ...layout, players: [
      personal({ waste: [42, 43] }), personal({ stock: [44] }),
    ] })
    const drawnState = accepted(applyAction(initial, 0, { kind: 'draw' }))
    const interrupted = live(drawnState, move(drawn(), table(2)))
    const result = accepted(finishProof(proof(interrupted, 1, [move(table(0), foundation())], 0), 1))
    expect(result.position.players[0]).toEqual(personal({ stock: [43], waste: [42] }))
    expect(result.position.tableau[2]).toEqual([])
    expect(result.position.foundations[0].at(-1)).toBe(8)
    expect(result.position.active).toBe(1)
    expect(cards(result)).toEqual(cards(initial))
  })

  it('allows the just-transferred opponent to challenge a discard that bypassed a drawn foundation', () => {
    const initial = fixture({ players: [personal({ stock: [13] }), personal({ stock: [44] })], tableau: [[9], ...emptySlots().slice(1)] })
    const shown = accepted(applyAction(initial, 0, { kind: 'draw' }))
    const discarded = accepted(applyAction(shown, 0, { kind: 'discard' }))
    expect(discarded.position.active).toBe(1)
    const staged = proof(discarded, 1, [move(drawn(), foundation())])
    const result = accepted(finishProof(staged, 1))
    expect(result.position).toEqual(discarded.position)
    expect(result.wrongCalls).toEqual([0, 0])
    expect(result.history.at(-1)).toMatchObject({ outcome: 'correct', retained: false })
    expect(cards(result)).toEqual(cards(initial))
    const nextAction = live(discarded, move(table(0), table(1)))
    expect(nextAction.discardWindow).toBeUndefined()
  })
})

it('counts a challengeable discard boundary once when proof is accepted', () => {
  const initial = fixture({ players: [personal({ stock: [13] }), personal({ stock: [44] })] })
  const shown = accepted(applyAction(initial, 0, { kind: 'draw' }))
  const discarded = accepted(applyAction(shown, 0, { kind: 'discard' }))
  expect(discarded.boundaries).toBe(shown.boundaries)
  const settled = accepted(finishProof(proof(discarded, 1, [move(drawn(), foundation())]), 1))
  expect(Object.values(settled.boundaries)).toEqual([1])
})

it('conserves both decks through a wrong call and a retained proof from a seeded deal', () => {
  const initial = createGame(1)
  const actor = initial.position.active
  const challenger = actor === 0 ? 1 : 0
  const moves = listMoves(publicPosition(initial.position))
  const skipped = moves.find(m => m.to.kind !== 'foundation')!
  const witness = moves.find(m => m.to.kind === 'foundation' && m.from.kind === 'tableau')!
  const interrupted = live(initial, skipped)
  const wrong = accepted(finishProof(proof(interrupted, challenger, []), challenger))
  const staged = proof(wrong, challenger, [witness])
  const result = accepted(finishProof(staged, challenger))
  for (const state of [interrupted, wrong, staged, result]) expect(cards(state)).toEqual(cards(initial))
  expect(result.history.at(-1)).toMatchObject({ outcome: 'correct', retained: true })
  expect(result.wrongCalls[challenger]).toBe(1)
})
