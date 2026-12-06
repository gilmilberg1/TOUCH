import { describe, expect, it } from 'vitest'
import { chooseAction, detectTouchViolation, type AiDifficulty } from '../src/ai'
import { simulate } from '../src/ai/simulation'
import { applyAction, callTouch, demonstrate, finishProof, publicPosition } from '../src/engine'
import { accepted, drawn, emptySlots, fixture, foundation, move, personal, reserve, routeBoard, table, waste } from './fixtures'

const levels: AiDifficulty[] = ['easy', 'normal', 'hard', 'expert']

describe('public AI decisions', () => {
  it.each(levels)('%s follows an exact multistep foundation route', level => {
    const state = fixture(routeBoard())
    const view = publicPosition(state.position)
    const decision = chooseAction(view, level)
    expect(decision.status).toBe('found')
    expect(decision.action.kind).toBe('move')
    expect(applyAction(state, 0, decision.action).kind).toBe('accepted')
    if (decision.action.kind === 'move') expect(decision.action.move.from).toEqual(table(0))
  })

  it('distinguishes unknown from no route, including cancellation', () => {
    const view = publicPosition(fixture(routeBoard()).position)
    expect(chooseAction(view, 'expert', { budget: 0 }).status).toBe('unknown')
    expect(chooseAction(view, 'expert', { cancelled: () => true }).status).toBe('unknown')
    expect(detectTouchViolation(view, [], 'expert', { budget: 0 })).toBeNull()
    expect(detectTouchViolation(view, [], 'expert', { cancelled: () => true })).toBeNull()
  })

  it('proves absence when no public card can ever reach a foundation', () => {
    const tableau = emptySlots()
    tableau[0] = [9, 20]
    const view = publicPosition(fixture({ tableau, players: [
      personal({ reserve: [0, 11], stock: [42] }), personal({ stock: [44] }),
    ] }).position)
    expect(chooseAction(view, 'expert', { budget: 1 }).status).toBe('no-route')
    expect(chooseAction(view, 'expert', { budget: 0 }).status).toBe('unknown')
    expect(detectTouchViolation(view, [], 'expert', { budget: 1 })).toBeNull()
  })

  it('respects reserve-before-draw and deterministic public tie-breaking', () => {
    const state = fixture({ players: [
      personal({ reserve: [11], stock: [42] }), personal({ reserve: [50], stock: [44] }),
    ] })
    const view = publicPosition(state.position)
    for (const level of levels) {
      const decision = chooseAction(view, level, { seed: 7 })
      expect(decision).toEqual(chooseAction(view, level, { seed: 7 }))
      expect(decision.action.kind).toBe('move')
      if (decision.action.kind === 'move') expect(decision.action.move.from).toEqual(reserve())
      expect(applyAction(state, 0, decision.action).kind).toBe('accepted')
    }
  })

  it('plays or discards only the drawn card', () => {
    const state = fixture({ phase: 'drawn', players: [
      personal({ drawn: 7, stock: [42] }), personal({ stock: [44] }),
    ] })
    const decision = chooseAction(publicPosition(state.position), 'hard')
    expect(applyAction(state, 0, decision.action).kind).toBe('accepted')
    if (decision.action.kind === 'move') expect(decision.action.move.from).toEqual(drawn())
  })

  it('does not use concealed card order', () => {
    const a = fixture({ players: [personal({ reserve: [1, 11], stock: [12, 42] }), personal({ stock: [44] })] })
    const b = fixture({ players: [personal({ reserve: [50, 11], stock: [30, 2] }), personal({ stock: [10] })] })
    expect(publicPosition(a.position)).toEqual(publicPosition(b.position))
    for (const level of levels) expect(chooseAction(publicPosition(a.position), level, { seed: 2 }))
      .toEqual(chooseAction(publicPosition(b.position), level, { seed: 2 }))
  })

  it('uses difficulty-specific loading strategy when no foundation route exists', () => {
    const tableau = emptySlots()
    tableau[0] = [20]
    const view = publicPosition(fixture({ tableau, players: [
      personal({ reserve: [6], stock: [42] }), personal({ waste: [7], stock: [44] }),
    ] }).position)
    const easy = chooseAction(view, 'easy', { seed: 1 })
    const expert = chooseAction(view, 'expert', { seed: 1 })
    expect(easy.status).toBe('no-route')
    expect(easy.action).toMatchObject({ kind: 'move', move: { to: { kind: 'tableau' } } })
    expect(expert.action).toMatchObject({ kind: 'move', move: { to: { kind: 'waste' } } })
  })

  it('draws rather than cycling optional tableau moves when no route or reserve play exists', () => {
    const tableau = emptySlots()
    tableau[0] = [9, 20]
    const view = publicPosition(fixture({ tableau, players: [
      personal({ stock: [42] }), personal({ stock: [44] }),
    ] }).position)
    expect(chooseAction(view, 'expert', { budget: 2000 })).toMatchObject({
      status: 'no-route', action: { kind: 'draw' },
    })
  })

  it.each(['reserve', 'waste'] as const)('Expert loads an exposed opponent %s to unblock its reserve before drawing', destination => {
    const tableau = Array.from({ length: 8 }, (_, i) => [i + 17])
    tableau[0] = [6]
    tableau[1] = [47]
    const state = fixture({ tableau, players: [
      personal({ reserve: [0, 12], stock: [42] }), personal({ [destination]: [7], stock: [44] }),
    ] })
    const view = publicPosition(state.position)
    const decision = chooseAction(view, 'expert')
    expect(decision).toMatchObject({
      status: 'no-route', action: { kind: 'move', move: move(table(0), destination === 'reserve' ? reserve(1) : waste()) },
    })
    const next = accepted(applyAction(state, 0, decision.action))
    expect(chooseAction(publicPosition(next.position), 'expert').action).toEqual({
      kind: 'move', move: move(reserve(), table(0)),
    })
    // Hard looks ahead too; Easy never does.
    expect(chooseAction(view, 'hard').action).toEqual(decision.action)
    expect(chooseAction(view, 'easy').action).toEqual({ kind: 'draw' })
  })

  it('Expert loads a tableau card onto the opponent before drawing, adding to their work', () => {
    const tableau = Array.from({ length: 8 }, (_, i) => [i + 17])
    tableau[0] = [25, 6]
    let state = fixture({ tableau, players: [
      personal({ stock: [42] }), personal({ waste: [7], stock: [44] }),
    ] })
    // Play the computer's optional moves until it draws: it must have loaded the opponent's waste on the way.
    let decision = chooseAction(publicPosition(state.position), 'expert')
    expect(decision).toMatchObject({ status: 'no-route', action: { kind: 'move' } })
    for (let step = 0; decision.action.kind === 'move' && step < 10; step++) {
      state = accepted(applyAction(state, 0, decision.action))
      decision = chooseAction(publicPosition(state.position), 'expert')
    }
    expect(decision.action).toEqual({ kind: 'draw' })
    expect(publicPosition(state.position).players[1].wasteCount).toBeGreaterThan(1)
  })

  it('Expert prefers tableau play over a load that gives the opponent a blocked reserve escape', () => {
    const tableau = Array.from({ length: 8 }, (_, i) => [i + 28])
    tableau[0] = [46]
    const state = fixture({ tableau, phase: 'drawn', players: [
      personal({ drawn: 6, stock: [42] }), personal({ reserve: [7], stock: [44] }),
    ] })
    const decision = chooseAction(publicPosition(state.position), 'expert')
    expect(decision).toMatchObject({
      status: 'no-route', action: { kind: 'move', move: move(drawn(), table(0)) },
    })
    expect(applyAction(state, 0, decision.action).kind).toBe('accepted')
  })

  it('Expert takes a shortest foundation route before a useful optional opponent load', () => {
    const tableau = emptySlots()
    tableau[0] = [8, 20]
    tableau[1] = [6]
    const foundations = emptySlots()
    foundations[0] = Array.from({ length: 8 }, (_, i) => i)
    const state = fixture({ tableau, foundations, players: [
      personal({ stock: [42] }), personal({ waste: [7], stock: [44] }),
    ] })
    let current = state
    for (let step = 0; step < 2; step++) {
      const decision = chooseAction(publicPosition(current.position), 'expert')
      expect(decision.status).toBe('found')
      expect(decision.action).toMatchObject({ kind: 'move', move: { from: table(0) } })
      if (step === 1) expect(decision.action).toMatchObject({ move: { to: foundation() } })
      current = accepted(applyAction(current, 0, decision.action))
    }
  })
})

describe('TOUCH policy', () => {
  it('scales proof depth and certifies a valid shortest demonstration', () => {
    const state = fixture(routeBoard())
    const baseline = publicPosition(state.position)
    const disputed = move(reserve(), table(2))
    expect(detectTouchViolation(baseline, [disputed], 'easy')).toBeNull()
    const proof = detectTouchViolation(baseline, [disputed], 'normal')
    expect(proof?.cost).toBe(2)
    let interrupted = accepted(applyAction(state, 0, { kind: 'move', move: disputed }))
    interrupted = accepted(callTouch(interrupted, 1))
    for (const step of proof!.route) interrupted = accepted(demonstrate(interrupted, 1, step))
    expect(accepted(finishProof(interrupted, 1)).history.at(-1)).toMatchObject({ kind: 'touch', outcome: 'correct' })
  })

  it('never challenges a shortest prefix or equal completed route', () => {
    const baseline = publicPosition(fixture(routeBoard()).position)
    const prefix = move(table(0), table(2))
    expect(detectTouchViolation(baseline, [prefix], 'expert')).toBeNull()
    expect(detectTouchViolation(baseline, [prefix, move(table(0), foundation())], 'expert')).toBeNull()
  })

  it('recognizes a disputed empty terminal action, but not an invalid move', () => {
    const tableau = emptySlots()
    tableau[0] = [0]
    const baseline = publicPosition(fixture({ tableau }).position)
    expect(detectTouchViolation(baseline, [], 'easy')?.cost).toBe(1)
    expect(detectTouchViolation(baseline, [move(table(1), table(2))], 'expert')).toBeNull()
  })
})

it('reports capped and inconclusive games without inventing results', () => {
  const capped = simulate({ seeds: [1, 2], difficulties: ['easy', 'hard'], moveCap: 0 })
  expect(capped).toMatchObject({ games: 2, incomplete: 2, capReached: 2, unknownStopped: 0,
    draws: 0, meanMoves: 0, invalidAttempts: 0 })
  const unknown = simulate({ seeds: [1], difficulties: ['expert', 'expert'], budget: 0 })
  expect(unknown).toMatchObject({ incomplete: 1, capReached: 0, unknownStopped: 1, unknown: 1, invalidAttempts: 0 })
})

it('distinguishes a long real game from a capped game without forcing a result', () => {
  const options = { seeds: [3], difficulties: ['easy', 'normal'] as const, budget: 10_000 }
  const capped = simulate({ ...options, moveCap: 300 })
  expect(capped).toMatchObject({ incomplete: 1, capReached: 1, unknownStopped: 0, meanMoves: 300, draws: 0 })
  const completed = simulate({ ...options, moveCap: 1200 })
  expect(completed).toMatchObject({ incomplete: 0, capReached: 0, unknownStopped: 0, invalidAttempts: 0 })
  expect(completed.meanCompletedMoves).toBeGreaterThan(300)
  expect(Object.values(completed.winsByLevel).reduce((sum, count) => sum + count, 0) + completed.draws).toBe(1)
}, 15_000)
