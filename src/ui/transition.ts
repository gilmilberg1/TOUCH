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

let fading: ReturnType<typeof setTimeout> | undefined

/**
 * Moves between the lobby's tabs. The tab changes at once, so the gold pill starts gliding; the page
 * follows (see fadeInPage). `from` is the side of the chosen tab: 1 right, -1 left, 0 no tab in the bar.
 */
export function moveTab(update: () => void, from: -1 | 0 | 1): void {
  if (typeof document !== 'undefined') document.documentElement.style.setProperty('--tab-x', String(from))
  update()
}

/** The new page fades in with a small shift from its tab's side (a plain quick fade with reduced motion). */
export function fadeInPage(): void {
  const root = document.documentElement
  clearTimeout(fading)
  delete root.dataset.tabFade
  void root.offsetWidth
  root.dataset.tabFade = ''
  fading = setTimeout(() => { delete root.dataset.tabFade }, 300)
}
