import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { LEAVE_MS, go } from '../src/ui/transition'

type Fake = { documentElement: { dataset: Record<string, string | undefined> }; querySelector: (s: string) => unknown }
const scope = globalThis as unknown as { document?: Fake; matchMedia?: (q: string) => { matches: boolean } }
let doc: Fake
beforeEach(() => {
  vi.useFakeTimers()
  doc = { documentElement: { dataset: {} }, querySelector: () => null }
  scope.document = doc
  scope.matchMedia = () => ({ matches: false })
})
afterEach(() => { vi.runOnlyPendingTimers(); vi.useRealTimers(); delete scope.document; delete scope.matchMedia })

describe('screen changes', () => {
  it('starts leaving at once, applies the change after the fade, then enters', () => {
    const calls: string[] = []
    go(() => calls.push('update:' + doc.documentElement.dataset.enter), 'push')
    expect(doc.documentElement.dataset.leave).toBe('push')
    expect(calls).toEqual([])
    vi.advanceTimersByTime(LEAVE_MS.push)
    expect(calls).toEqual(['update:push'])
    expect(doc.documentElement.dataset.leave).toBeUndefined()
    vi.advanceTimersByTime(400)
    expect(doc.documentElement.dataset.enter).toBeUndefined()
  })
  it('ignores taps while a change is under way', () => {
    const calls: string[] = []
    go(() => calls.push('first'), 'table')
    go(() => calls.push('second'), 'back')
    go(() => calls.push('sheet'), 'open')
    vi.advanceTimersByTime(500)
    expect(calls).toEqual(['first'])
  })
  it('opens sheets at once and closes them after they fall away, without an entrance', () => {
    const calls: string[] = []
    go(() => calls.push('open'), 'open')
    expect(calls).toEqual(['open'])
    go(() => calls.push('close'), 'close')
    expect(doc.documentElement.dataset.leave).toBe('close')
    vi.advanceTimersByTime(LEAVE_MS.close)
    expect(calls).toEqual(['open', 'close'])
    expect(doc.documentElement.dataset.enter).toBeUndefined()
  })
  it('applies changes at once with reduced motion', () => {
    scope.matchMedia = () => ({ matches: true })
    const calls: string[] = []
    go(() => calls.push('update'), 'back')
    expect(calls).toEqual(['update'])
    expect(doc.documentElement.dataset.leave).toBeUndefined()
  })
})
