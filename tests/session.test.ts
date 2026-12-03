import { describe, expect, it } from 'vitest'
import { Session } from '../src/ui/session'
import { applyAction } from '../src/engine'
import { fixture, foundation, move, personal, reserve, routeBoard, table } from './fixtures'

describe('local table session', () => {
  it('keeps an inconclusive proof intact and retries from the same baseline', () => {
    const session = new Session(fixture(routeBoard()))
    session.execute({ kind: 'play', action: { kind: 'move', move: move(reserve(), table(2)) } }, 100)
    session.execute({ kind: 'call' }, 100)
    session.execute({ kind: 'prove', move: move(table(0), table(1)) }, 100)
    const submitted = session.execute({ kind: 'prove', move: move(table(0), foundation()) }, 100)
    const unresolved = session.execute({ kind: 'finish' }, 1)
    expect(unresolved.unknown).toBe(true)
    expect(unresolved.view).toEqual(submitted.view)
    const finished = session.execute({ kind: 'finish' }, 100)
    expect(finished.view.wrongCalls).toEqual([0, 0])
    expect(finished.view.position.active).toBe(1)
    expect(finished.view.proof).toBeUndefined()
  })

  describe('computer table session', () => {
    it('undoes the player\'s placements before a draw, and nothing after it', () => {
      const state = fixture({ players: [personal({ reserve: [11], stock: [42] }), personal({ reserve: [50], stock: [44] })] })
      const session = new Session(state, 'computer')
      expect(session.view().canUndo).toBe(false)
      const first = session.execute({ kind: 'play', action: { kind: 'move', move: move(reserve(), table(0)) } }, 1000)
      expect(first.canUndo).toBe(true)
      session.execute({ kind: 'play', action: { kind: 'move', move: move(table(0), table(1)) } }, 1000)
      expect(session.undo().view).toEqual(first.view)
      expect(session.undo().view.position).toEqual(new Session(state, 'computer').view().view.position)
      expect(session.undo().canUndo).toBe(false)
      session.execute({ kind: 'play', action: { kind: 'move', move: move(reserve(), table(0)) } }, 1000)
      const drawn = session.execute({ kind: 'play', action: { kind: 'draw' } }, 1000)
      expect(drawn.canUndo).toBe(false)
      expect(session.undo().view).toEqual(drawn.view)
    })

    it('suggests a legal action for the player without applying it', () => {
      const state = fixture(routeBoard())
      const session = new Session(state, 'computer')
      const before = session.view().view
      const action = session.hint(1, 2000)
      expect(action).toBeDefined()
      expect(applyAction(state, 0, action!, { budget: 2000 }).kind).toBe('accepted')
      expect(session.view().view).toEqual(before)
      expect(new Session(fixture({ ...routeBoard(), active: 1 }), 'computer').hint(1, 2000)).toBeUndefined()
      expect(new Session(state, 'local').hint(1, 2000)).toBeUndefined()
    })

    it('gates human actions on the computer turn and cancels an unexecuted plan', () => {
      const board = routeBoard()
      const session = new Session(fixture({ ...board, active: 1 }), 'computer')
      const before = session.view()
      expect(session.execute({ kind: 'play', action: { kind: 'draw' } }, 100).view).toEqual(before.view)
      expect(session.plan('expert', 1, 1000)).toBe(true)
      session.advance(1000)
      expect(session.plan('expert', 1, 1000)).toBe(true)
      const proof = session.execute({ kind: 'call' }, 1000)
      expect(proof.view.proof?.challenger).toBe(0)
      expect(session.advance(1000).view).toEqual(proof.view)
    })

    it('only starts a computer challenge after verifying a correct public demonstration', () => {
      const board = routeBoard()
      const session = new Session(fixture(board), 'computer')
      session.execute({ kind: 'play', action: { kind: 'move', move: move(reserve(), table(2)) } }, 1000)
      expect(session.plan('expert', 1, 1000)).toBe(true)
      const called = session.advance(1000)
      expect(called.view.proof?.challenger).toBe(1)
      while (session.hasPlan()) session.advance(1000)
      const result = session.view().view
      expect(result.proof).toBeUndefined()
      expect(result.wrongCalls).toEqual([0, 0])
      expect(result.history.at(-1)).toMatchObject({ kind: 'touch', outcome: 'correct', actor: 1 })
    })

    it('replays a computer proof and preserves its plan after an unauthorized command', () => {
      const session = new Session(fixture(routeBoard()), 'computer')
      session.execute({ kind: 'play', action: { kind: 'move', move: move(reserve(), table(2)) } }, 10_000)
      expect(session.plan('expert', 1, 10_000)).toBe(true)
      const baseline = session.advance(10_000).view
      expect(baseline.proof?.challenger).toBe(1)
      const denied = session.execute({ kind: 'call', baseline: baseline.proof!.baseline }, 10_000)
      expect(denied.view).toEqual(baseline)
      expect(session.hasPlan()).toBe(true)
      expect(session.advance(10_000).view.proof?.moves).toHaveLength(1)
      expect(session.replay(10_000).view).toEqual(baseline)
      expect(session.advance(10_000).view.proof?.moves).toHaveLength(1)
      expect(session.advance(10_000).view.proof?.closed).toBe(true)
      const finished = session.advance(10_000)
      expect(finished.view.proof).toBeUndefined()
      expect(finished.view.history.at(-1)).toMatchObject({ kind: 'touch', outcome: 'correct' })
      expect(session.hasPlan()).toBe(false)
    })

    it('does not challenge or spend an allowance on an inconclusive search', () => {
      const session = new Session(fixture(routeBoard()), 'computer')
      session.execute({ kind: 'play', action: { kind: 'move', move: move(reserve(), table(2)) } }, 100)
      expect(session.plan('expert', 1, 0)).toBe(false)
      expect(session.view().view.proof).toBeUndefined()
      expect(session.view().view.wrongCalls).toEqual([0, 0])
    })

    it('preserves a discard-window challenge when assessment is inconclusive, then retries it', () => {
      const session = new Session(fixture({
        phase: 'drawn',
        players: [personal({ reserve: [11], stock: [42], drawn: 0 }), personal({ reserve: [50], stock: [44] })],
      }), 'computer')
      const interrupted = session.execute({ kind: 'play', action: { kind: 'discard' } }, 100).view
      expect(interrupted.position.active).toBe(1)
      expect(interrupted.challenger).toBe(1)
      expect(session.plan('expert', 1, 0)).toBe(false)
      expect(session.planMessage()).toContain('TOUCH search was inconclusive')
      expect(session.advance(100).view).toEqual(interrupted)
      expect(session.view().view.wrongCalls).toEqual([0, 0])
      expect(session.plan('expert', 1, 100)).toBe(true)
      expect(session.advance(100).view.proof?.challenger).toBe(1)
      while (session.hasPlan()) session.advance(100)
      expect(session.view().view.history.at(-1)).toMatchObject({ kind: 'touch', outcome: 'correct', actor: 1 })
      expect(session.view().view.wrongCalls).toEqual([0, 0])
    })

    it('pauses an inconclusive computer decision without executing its fallback', () => {
      const session = new Session(fixture({ ...routeBoard(), active: 1 }), 'computer')
      const before = session.view().view
      expect(session.plan('expert', 1, 0)).toBe(false)
      expect(session.planMessage()).toContain('inconclusive')
      expect(session.advance(100).view).toEqual(before)
    })

    it('retains a computer proof when submitting it needs a larger search', () => {
      const session = new Session(fixture(routeBoard()), 'computer')
      session.execute({ kind: 'play', action: { kind: 'move', move: move(reserve(), table(2)) } }, 10_000)
      expect(session.plan('expert', 1, 10_000)).toBe(true)
      expect(session.advance(10_000).view.proof?.challenger).toBe(1)
      while (!session.view().view.proof?.closed && session.hasPlan()) session.advance(10_000)
      const before = session.view().view
      const unresolved = session.advance(0)
      expect(unresolved.unknown).toBe(true)
      expect(unresolved.message).toContain('TOUCH search was inconclusive')
      expect(unresolved.view).toEqual(before)
      expect(session.hasPlan()).toBe(true)
      const retried = session.advance(10_000)
      expect(retried.unknown).toBe(false)
      expect(retried.message).toContain('Correct TOUCH')
      expect(retried.view.proof).toBeUndefined()
      expect(session.hasPlan()).toBe(false)
    })
  })

  it('shows only the public reserve during proof and restores the exact interrupted view', () => {
    const session = new Session(
      fixture({ players: [personal({ stock: [43], reserve: [8, 0] }), personal({ stock: [90] })] }),
    )
    const interrupted = session.execute(
      { kind: 'play', action: { kind: 'move', move: move(reserve(), table(0)) } },
      100,
    )
    const proof = session.execute({ kind: 'call' }, 100)
    expect(proof.view.position.players[0].reserve).toBe(0)
    expect(proof.view.position.players[0]).not.toHaveProperty('stock')
    const exposed = session.execute({ kind: 'prove', move: move(reserve(), foundation()) }, 100)
    expect(exposed.view.position.players[0].reserve).toBeNull()
    expect(exposed.view.proof?.closed).toBe(true)
    session.execute({ kind: 'call', baseline: 0 }, 100)
    const wrong = session.execute({ kind: 'finish' }, 100)
    expect(wrong.view.wrongCalls).toEqual([0, 1])
    expect(wrong.view.position).toEqual(interrupted.view.position)
  })
})
