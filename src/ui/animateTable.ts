import type { PublicPosition } from '../engine'

type Point = { x: number; y: number }
export type Drop = Point & { id: number }
export type Frame = { positions: Map<string, DOMRect>; board: PublicPosition }

export function flyCard(
  table: HTMLElement,
  face: HTMLElement,
  rect: DOMRect,
  dx: number,
  dy: number,
  flip = false,
) {
  const copy = face.cloneNode(true) as HTMLElement
  copy.removeAttribute('data-visual')
  copy.setAttribute('aria-hidden', 'true')
  copy.className = 'flying-card'
  // Whole pixels and a flat (2D) turn: the Android WebView left stray pixels behind fractional and 3D flights.
  Object.assign(copy.style, {
    left: Math.round(rect.x) + 'px',
    top: Math.round(rect.y) + 'px',
    width: Math.round(rect.width) + 'px',
    height: Math.round(rect.height) + 'px',
  })
  table.append(copy)
  face.style.visibility = 'hidden'
  const animation = copy.animate(
    [
      { transform: `translate(${Math.round(dx)}px,${Math.round(dy)}px) scale(${flip ? 0.14 : 1.025}, 1.025)` },
      { transform: 'none' },
    ],
    { duration: flip ? 225 : 170, easing: 'cubic-bezier(.18,.76,.24,1)' },
  )
  const restore = () => {
    copy.remove()
    face.style.visibility = ''
  }
  animation.onfinish = restore
  return () => {
    animation.onfinish = null
    animation.cancel()
    restore()
  }
}

/** Animate in viewport space so a travelling card is never clipped by a scrollable fan. */
export function animateTable(table: HTMLElement, board: PublicPosition, previous?: Frame, drop?: Drop) {
  const positions = new Map<string, DOMRect>()
  const cleanup: Array<() => void> = []
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
  const stocks = [0, 1].map((i) =>
    table.querySelector<HTMLElement>(`[data-stock="${i}"]`)!.getBoundingClientRect(),
  )

  for (const face of table.querySelectorAll<HTMLElement>('[data-visual]')) {
    const id = face.dataset.visual!
    const rect = face.getBoundingClientRect()
    positions.set(id, rect)
    if (reduced) continue
    const slot = face.parentElement?.dataset.slot
    const stock = face.parentElement?.dataset.stock
    let origin: Point | undefined = previous?.positions.get(id)
    const flip = !origin
    if (drop && id === 'card-' + drop.id) origin = drop
    else if (!previous && id.startsWith('card-')) origin = stocks[Number(id.slice(5)) < 52 ? 0 : 1]
    else if (stock !== undefined && previous && previous.board.players[Number(stock)].stockCount === 0) {
      const waste = previous.board.players[Number(stock)].waste
      if (waste !== null) origin = previous.positions.get('card-' + waste)
    } else if (slot?.startsWith('drawn-') && !origin) origin = stocks[Number(slot.slice(6))]
    if (!origin && stock !== undefined) continue
    const dx = (origin?.x ?? rect.x) - rect.x,
      dy = (origin?.y ?? rect.y - 5) - rect.y
    if (Math.abs(dx) < 1 && Math.abs(dy) < 1 && !flip) continue

    cleanup.push(flyCard(table, face, rect, dx, dy, flip))
  }
  return { frame: { positions, board }, stop: () => cleanup.forEach((stop) => stop()) }
}

/** How long after the last change on the table it is repainted (after the longest card flight). */
export const SETTLE_MS = 320
/**
 * Repaint the whole table once. Some Android WebViews leave stale pixels (slivers of a card, its
 * shadow or corner index) where something was, after it moved. Changing the barely visible tint of
 * a veil that covers the table invalidates the full area, so every pixel of it is drawn afresh.
 */
export function repaintTable(veil: HTMLElement | null) {
  if (veil) veil.dataset.pass = veil.dataset.pass === '1' ? '0' : '1'
  // Inside the Android app, also have the whole WebView redrawn natively (older apps lack this call).
  const app = (window as { TouchAndroid?: { repaint?: () => void } }).TouchAndroid
  if (typeof app?.repaint === 'function') app.repaint()
}
