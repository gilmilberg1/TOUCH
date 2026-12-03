import { afterEach, describe, expect, it } from 'vitest'
import { go } from '../src/ui/transition'

type Fake = { documentElement: { dataset: Record<string, string> }; querySelector: (s: string) => unknown; startViewTransition?: (update: () => void) => { finished: Promise<unknown> } }
const scope = globalThis as unknown as { document?: Fake; matchMedia?: (q: string) => { matches: boolean } }
function fake(rtl = false): Fake {
  return { documentElement: { dataset: {} }, querySelector: () => rtl ? {} : null }
}
afterEach(() => { delete scope.document; delete scope.matchMedia })

describe('screen transitions', () => {
  it('runs the change inside a view transition and clears the marker when it ends', async () => {
    const doc = fake(true), calls: string[] = []
    let finish = () => {}
    doc.startViewTransition = update => {
      calls.push('start:' + doc.documentElement.dataset.motion)
      update()
      return { finished: new Promise<void>(resolve => { finish = resolve }) }
    }
    scope.document = doc
    scope.matchMedia = () => ({ matches: false })
    go(() => calls.push('update'), 'push')
    expect(calls).toEqual(['start:push', 'update'])
    expect(doc.documentElement.dataset.rtl).toBe('true')
    finish()
    await new Promise(resolve => setTimeout(resolve))
    expect(doc.documentElement.dataset.motion).toBeUndefined()
  })
  it('keeps the newest marker when a second transition replaces the first', async () => {
    const doc = fake(), endings: (() => void)[] = []
    doc.startViewTransition = update => { update(); return { finished: new Promise<void>(resolve => endings.push(resolve)) } }
    scope.document = doc
    go(() => {}, 'push')
    go(() => {}, 'sheet')
    endings[0]()
    await new Promise(resolve => setTimeout(resolve))
    expect(doc.documentElement.dataset.motion).toBe('sheet')
  })
  it('applies the change at once without browser support and marks the fallback', () => {
    const doc = fake(), calls: string[] = []
    scope.document = doc
    go(() => calls.push('update'), 'back')
    expect(calls).toEqual(['update'])
    expect(doc.documentElement.dataset.vt).toBe('off')
  })
  it('skips the animation with reduced motion', () => {
    const doc = fake(), calls: string[] = []
    doc.startViewTransition = () => { calls.push('transition'); return { finished: Promise.resolve() } }
    scope.document = doc
    scope.matchMedia = () => ({ matches: true })
    go(() => calls.push('update'), 'table')
    expect(calls).toEqual(['update'])
    expect(doc.documentElement.dataset.motion).toBeUndefined()
  })
})
