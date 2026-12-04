import { describe, expect, it } from 'vitest'
import { listMoves, publicPosition, type GameState } from '../src/engine'
import { INTRO_DRAWN, INTRO_MISSED, introMiss, introRoute, introState } from '../src/ui/intro'
import { Session } from '../src/ui/session'

const rank = (id: number) => id % 13 + 1, suit = (id: number) => Math.floor(id / 13) % 4

describe('intro round', () => {
  it('is a fair position: the player has no foundation route, the computer has exactly one', () => {
    const position = publicPosition(introState().position)
    expect([rank(INTRO_DRAWN), suit(INTRO_DRAWN)]).toEqual([10, 1])
    expect([rank(INTRO_MISSED), suit(INTRO_MISSED)]).toEqual([2, 3])
    // The drawn 10♦ has nowhere to go: the player's only move is to discard it.
    expect(listMoves(position).filter(move => move.from.kind === 'drawn')).toEqual([])
    expect(listMoves(position).some(move => move.to.kind === 'foundation')).toBe(false)
    // Nor any other placement for the player: the reserve K♥ needs an empty pile and there is none.
    expect(listMoves(position).filter(move => move.from.kind === 'reserve')).toEqual([])
  })
  it('plays through the engine: discard, the missed route, then a correct TOUCH', () => {
    const session = new Session(introState(), 'local')
    let reply = session.execute({ kind: 'play', action: { kind: 'discard' } }, 20000)
    expect(reply.message).toBe('')
    expect(reply.view.position.active).toBe(1)
    // Before the computer moves, its 2♥ could climb straight onto the A♥.
    const before = publicPosition((session as unknown as { state: GameState }).state.position)
    expect(listMoves(before).some(move => move.from.kind === 'reserve' && move.to.kind === 'foundation')).toBe(true)
    reply = session.execute(introMiss, 20000)
    expect(reply.message).toBe('')
    expect(reply.view.position.tableau[0].at(-1)).toBe(INTRO_MISSED)
    reply = session.execute({ kind: 'call' }, 20000)
    expect(reply.view.proof).toBeTruthy()
    reply = session.execute(introRoute, 20000)
    expect(reply.message).toBe('')
    reply = session.execute({ kind: 'finish' }, 20000)
    expect(reply.message).toMatch(/^Correct TOUCH/)
    // The table returns to the disputed position and the turn passes to the player.
    expect(reply.view.position.players[1].reserve).toBe(INTRO_MISSED)
    expect(reply.view.position.active).toBe(0)
  })
})
