import type { PublicPosition } from '../engine'
import { reducedMotion } from './motion'

/** A 2D affine map as in CSS `matrix(a, b, c, d, e, f)`: (x, y) -> (a x + c y + e, b x + d y + f). */
export type Affine = readonly [number, number, number, number, number, number]
/**
 * Where a card is drawn: the size of its own box (`width` x `height`) and the map from that box to viewport
 * pixels. On a flat table the box is the card's on-screen rectangle and the map a plain shift. On the
 * "Mahogany room" table the box is the card's layout box in table units and the map carries the table's
 * perspective, so a copy drawn with it looks exactly like the card: the same tilt, size and corner index.
 */
export type Placement = { width: number; height: number; matrix: Affine }
export type Drop = Placement & { id: number }
export type Frame = { positions: Map<string, Placement>; board: PublicPosition }

/** `m` after `n`: the map that applies `n` first, then `m`. */
export function multiply(m: Affine, n: Affine): Affine {
  return [
    m[0] * n[0] + m[2] * n[1], m[1] * n[0] + m[3] * n[1],
    m[0] * n[2] + m[2] * n[3], m[1] * n[2] + m[3] * n[3],
    m[0] * n[4] + m[2] * n[5] + m[4], m[1] * n[4] + m[3] * n[5] + m[5],
  ]
}

/**
 * The placement of a `width` x `height` box whose on-screen shape has the linear part `linear` (a, b, c, d)
 * and the bounding rectangle `rect`. An affine map takes a box's centre to the centre of its bounding
 * rectangle, which fixes the shift.
 */
export function placementMatrix(
  linear: readonly [number, number, number, number],
  rect: { x: number; y: number; width: number; height: number },
  width: number,
  height: number,
): Placement {
  const [a, b, c, d] = linear
  const cx = rect.x + rect.width / 2, cy = rect.y + rect.height / 2
  return { width, height, matrix: [a, b, c, d, cx - (a * width + c * height) / 2, cy - (b * width + d * height) / 2] }
}

/** The same quad on screen, described for a box of another size. */
export function resized(p: Placement, width: number, height: number): Placement {
  return { width, height, matrix: multiply(p.matrix, [p.width / width, 0, 0, p.height / height, 0, 0]) }
}

/** Scaled by `sx`, `sy` about the box's centre (a card being lifted, or turned edge-on). */
export function scaledAbout(p: Placement, sx: number, sy = sx): Placement {
  return { ...p, matrix: multiply(p.matrix, [sx, 0, 0, sy, (1 - sx) * p.width / 2, (1 - sy) * p.height / 2]) }
}

/** Moved by `dx`, `dy` viewport pixels. */
export function shifted(p: Placement, dx: number, dy: number): Placement {
  const [a, b, c, d, e, f] = p.matrix
  return { ...p, matrix: [a, b, c, d, e + dx, f + dy] }
}

/** The viewport corners of a placement: top-left, top-right, bottom-right, bottom-left. */
export function corners({ width: w, height: h, matrix: [a, b, c, d, e, f] }: Placement) {
  return [[0, 0], [w, 0], [w, h], [0, h]].map(([x, y]) => [a * x + c * y + e, b * x + d * y + f] as const)
}

export const cssMatrix = (p: Placement) => `matrix(${p.matrix.map((n) => +n.toFixed(4)).join(',')})`

/** Whether the table lays its piles on the photographed table plane (set by its CSS). */
export const onPlane = (table: HTMLElement) => getComputedStyle(table).getPropertyValue('--photo-plane').trim() === '1'

/**
 * Where `el` is drawn on screen. Off the photo plane: its bounding rectangle, as before. On it: its layout box,
 * mapped by the transforms of it and its ancestors inside `table` (the pile's perspective, a drawn card's turn).
 */
export function placementOf(el: HTMLElement, table: HTMLElement, plane = onPlane(table)): Placement {
  const rect = el.getBoundingClientRect()
  if (!plane) return { width: rect.width, height: rect.height, matrix: [1, 0, 0, 1, rect.x, rect.y] }
  let a = 1, b = 0, c = 0, d = 1
  for (let n: HTMLElement | null = el; n && n !== table; n = n.parentElement) {
    const t = getComputedStyle(n).transform
    if (!t || t === 'none') continue
    const m = new DOMMatrixReadOnly(t)
    ;[a, b, c, d] = [m.a * a + m.c * b, m.b * a + m.d * b, m.a * c + m.c * d, m.b * c + m.d * d]
  }
  return placementMatrix([a, b, c, d], rect, el.offsetWidth, el.offsetHeight)
}

/** Gives a copy the card sizes (--w, --h) of the card it stands for: its insides are sized by them. */
export function carrySizes(copy: HTMLElement, from: HTMLElement) {
  const style = getComputedStyle(from)
  for (const name of ['--w', '--h']) {
    const value = style.getPropertyValue(name).trim()
    if (value) copy.style.setProperty(name, value)
  }
}

/**
 * Flies a copy of `face` from `from` to where the face is (`to`), with the face hidden meanwhile. On a flat
 * table: whole pixels and a flat (2D) turn, since the Android WebView left stray pixels behind fractional and
 * 3D flights. On the photo plane: the copy keeps the card's own box and goes from one placement to the other,
 * so it never changes shape, swells or jumps when it lands.
 */
export function flyCard(table: HTMLElement, face: HTMLElement, from: Placement, to: Placement, flip = false, plane = onPlane(table)) {
  const copy = face.cloneNode(true) as HTMLElement
  copy.removeAttribute('data-visual')
  copy.setAttribute('aria-hidden', 'true')
  copy.className = 'flying-card'
  let keyframes: Keyframe[]
  if (plane) {
    carrySizes(copy, face)
    Object.assign(copy.style, { left: '0', top: '0', width: to.width + 'px', height: to.height + 'px', transformOrigin: '0 0' })
    // Placements are in viewport pixels; the copy is placed from its containing block, which is the table
    // itself while the table slides in. Measure where its origin is, so the copy lands exactly on the card.
    table.append(copy)
    const origin = copy.getBoundingClientRect()
    const local = (p: Placement) => shifted(p, -origin.x, -origin.y)
    const start = scaledAbout(resized(from, to.width, to.height), flip ? 0.14 : 1.025, 1.025)
    copy.style.transform = cssMatrix(local(to))
    keyframes = [{ transform: cssMatrix(local(start)) }, { transform: cssMatrix(local(to)) }]
  } else {
    const [, , , , x, y] = to.matrix
    const dx = from.matrix[4] - x, dy = from.matrix[5] - y
    Object.assign(copy.style, {
      left: Math.round(x) + 'px',
      top: Math.round(y) + 'px',
      width: Math.round(to.width) + 'px',
      height: Math.round(to.height) + 'px',
    })
    keyframes = [
      { transform: `translate(${Math.round(dx)}px,${Math.round(dy)}px) scale(${flip ? 0.14 : 1.025}, 1.025)` },
      { transform: 'none' },
    ]
  }
  if (!copy.isConnected) table.append(copy)
  face.style.visibility = 'hidden'
  const animation = copy.animate(keyframes, { duration: flip ? 225 : 170, easing: 'cubic-bezier(.18,.76,.24,1)' })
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
  const positions = new Map<string, Placement>()
  const cleanup: Array<() => void> = []
  const reduced = reducedMotion()
  const plane = onPlane(table)
  const stocks = [0, 1].map((i) => placementOf(table.querySelector<HTMLElement>(`[data-stock="${i}"]`)!, table, plane))

  for (const face of table.querySelectorAll<HTMLElement>('[data-visual]')) {
    const id = face.dataset.visual!
    const place = placementOf(face, table, plane)
    positions.set(id, place)
    if (reduced) continue
    const slot = face.parentElement?.dataset.slot
    const stock = face.parentElement?.dataset.stock
    let origin: Placement | undefined = previous?.positions.get(id)
    const flip = !origin
    if (drop && id === 'card-' + drop.id) origin = drop
    else if (!previous && id.startsWith('card-')) origin = stocks[Number(id.slice(5)) < 52 ? 0 : 1]
    else if (stock !== undefined && previous && previous.board.players[Number(stock)].stockCount === 0) {
      const waste = previous.board.players[Number(stock)].waste
      if (waste !== null) origin = previous.positions.get('card-' + waste)
    } else if (slot?.startsWith('drawn-') && !origin) origin = stocks[Number(slot.slice(6))]
    if (!origin && stock !== undefined) continue
    const from = origin ?? shifted(place, 0, -5)
    // Still in place (the same corners, within a pixel): nothing to fly.
    const moved = Math.max(...corners(resized(from, place.width, place.height)).map(([x, y], i) => {
      const [tx, ty] = corners(place)[i]
      return Math.hypot(x - tx, y - ty)
    }))
    if (plane ? moved < 1 && !flip : Math.abs(from.matrix[4] - place.matrix[4]) < 1 && Math.abs(from.matrix[5] - place.matrix[5]) < 1 && !flip) continue

    cleanup.push(flyCard(table, face, from, place, flip, plane))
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
