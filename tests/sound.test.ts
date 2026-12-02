import { describe, expect, it } from 'vitest'
import { cueFor } from '../src/ui/sound'

const action = (kind: string) => ({ kind: 'action' as const, action: { kind } })
describe('table sound cues', () => {
  it('maps what changed to a cue', () => {
    const before = { history: [action('move')] }
    expect(cueFor(before, { history: [action('move'), action('draw')] }, '')).toBe('draw')
    expect(cueFor(before, { history: [action('move'), action('chain')] }, '')).toBe('place')
    expect(cueFor(before, { history: [action('move'), { kind: 'touch' as const }] }, 'Correct TOUCH.')).toBe('touch')
    expect(cueFor(before, before, 'That move cannot be made.')).toBe('refuse')
    expect(cueFor(before, before, '')).toBeUndefined()
    expect(cueFor(before, { history: before.history, end: { kind: 'win', player: 0 } }, '')).toBe('win')
    expect(cueFor(before, { history: before.history, end: { kind: 'win', player: 1 } }, '')).toBe('lose')
    expect(cueFor(undefined, before, '')).toBeUndefined()
  })
})
