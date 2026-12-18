import { describe, expect, it } from 'vitest'
import { applyAction, createGame, publicPosition, type GameState } from '../src/engine'
import { chooseAction } from '../src/ai'

describe('saved state size', () => {
  it('keeps boards only for actions a TOUCH call can still dispute', () => {
    let state: GameState = createGame(5)
    for (let i = 0; i < 160 && !state.end; i++) {
      const position = publicPosition(state.position)
      const decision = chooseAction(position, 'easy', { seed: i, budget: 300 })
      if (decision.status === 'unknown') break
      const next = applyAction(state, position.active, decision.action, { budget: 300 })
      if (next.kind === 'rejected') break
      state = next.state
    }
    const keep = Math.min(state.turnStart, state.discardWindow?.start ?? Infinity)
    expect(state.history.length).toBeGreaterThan(100)
    state.history.forEach((entry, index) => {
      if (entry.kind !== 'action') return
      expect('before' in entry, `entry ${index}`).toBe(index >= keep)
    })
    // Repetition keys are short digests, not whole boards.
    for (const key of Object.keys(state.boundaries)) expect(key.length).toBeLessThan(30)
    expect(JSON.stringify(state).length).toBeLessThan(40_000)
  })
})
