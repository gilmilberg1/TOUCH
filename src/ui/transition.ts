import { flushSync } from 'react-dom'

/**
 * How a screen change moves:
 * - push: into a sub-screen (the new screen slides in from the reading end)
 * - back: out of it again
 * - table: onto the card table (the lobby leans in and fades, the table settles)
 * - sheet: a settings sheet or menu rises or falls over the current screen
 */
export type Motion = 'push' | 'back' | 'table' | 'sheet'

type ViewTransition = { finished: Promise<unknown> }
type TransitionDocument = Document & { startViewTransition?: (update: () => void) => ViewTransition }

let current = 0

/**
 * Apply a screen change with an animated View Transition where the browser supports one.
 * Without support the change applies at once and the stylesheet fades the new screen in;
 * with reduced motion it simply applies.
 */
export function go(update: () => void, motion: Motion): void {
  const doc = typeof document === 'undefined' ? undefined : document as TransitionDocument
  const still = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches
  if (!doc || still) { update(); return }
  const root = doc.documentElement
  root.dataset.motion = motion
  root.dataset.rtl = String(!!doc.querySelector('[dir="rtl"]'))
  if (typeof doc.startViewTransition !== 'function') {
    root.dataset.vt = 'off'
    update()
    return
  }
  const token = ++current
  const transition = doc.startViewTransition(() => flushSync(update))
  // A newer transition replaces this one; only the latest clears the marker.
  void transition.finished.catch(() => undefined).then(() => { if (token === current) delete root.dataset.motion })
}
