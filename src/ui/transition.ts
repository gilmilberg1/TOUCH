import { flushSync } from 'react-dom'
import { reducedMotion } from './motion'

/**
 * How a screen change moves:
 * - push: into a sub-screen; back: out of it again (short slides along the reading direction)
 * - table: onto the card table (fade only, so the opening deal measures a still table)
 * - open: a sheet or menu opens at once and rises in through CSS
 * - close: the open sheet or menu falls away, then closes
 */
export type Motion = 'push' | 'back' | 'table' | 'open' | 'close'

/** How long the current screen (or sheet) takes to leave before the change applies. */
export const LEAVE_MS: Record<Exclude<Motion, 'open'>, number> = { push: 120, back: 120, table: 150, close: 160 }
const ENTER_MS = 320

let pending: ReturnType<typeof setTimeout> | undefined
let entering: ReturnType<typeof setTimeout> | undefined

/**
 * Apply a screen change without freezing the screen. The current screen starts leaving in the same
 * frame as the tap (compositor-only opacity and transform), the change is applied once it has gone,
 * and the new screen then enters. Heavy rendering of the new screen happens while the old one is
 * already faded out, so a slow phone shows no frozen frame. Taps during a change are ignored.
 */
export function go(update: () => void, motion: Motion): void {
  const root = typeof document === 'undefined' ? undefined : document.documentElement
  const still = reducedMotion()
  if (motion === 'open' || !root || still) { if (!pending) update(); return }
  if (pending) return
  root.dataset.rtl = String(!!document.querySelector('[dir="rtl"]'))
  root.dataset.leave = motion
  pending = setTimeout(() => {
    pending = undefined
    delete root.dataset.leave
    clearTimeout(entering)
    if (motion === 'close') delete root.dataset.enter
    else root.dataset.enter = motion
    flushSync(update)
    entering = setTimeout(() => { delete root.dataset.enter }, ENTER_MS)
  }, LEAVE_MS[motion])
}

let settling: ReturnType<typeof setTimeout> | undefined

/**
 * Moves between the lobby's tabs. The new screen slides in from the side of the tab that was chosen
 * (`from`: 1 from the right, -1 from the left, 0 from below for a page with no tab in the bar) while
 * the old one recedes and dims under it; the new screen's title and items then rise in one by one.
 * The bar and the top bar stay where they are, so the gold pill is seen gliding ahead of the screen.
 * Browsers without view transitions slide the new screen in alone; with reduced motion it only fades.
 */
export function moveTab(update: () => void, from: -1 | 0 | 1): void {
  const root = typeof document === 'undefined' ? undefined : document.documentElement
  const start = root && (document as Document & { startViewTransition?: (callback: () => void) => { finished: Promise<void> } }).startViewTransition
  if (!root) { update(); return }
  clearTimeout(settling)
  root.style.setProperty('--tab-x', String(from))
  root.style.setProperty('--tab-y', from ? '0' : '1')
  // The stagger starts only once the old screen has been captured, so the old screen is seen whole as it recedes.
  const apply = () => { if (!reducedMotion()) root.dataset.tabMove = ''; flushSync(update) }
  const settle = (ms: number) => { settling = setTimeout(() => { delete root.dataset.tabMove; delete root.dataset.tabEnter }, ms) }
  if (start) {
    start.call(document, apply).finished.finally(() => settle(450))
  } else {
    if (!reducedMotion()) root.dataset.tabEnter = ''
    apply()
    settle(750)
  }
}
