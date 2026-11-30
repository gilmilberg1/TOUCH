import { describe, expect, it } from 'vitest'
import { Session } from '../src/ui/session'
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
