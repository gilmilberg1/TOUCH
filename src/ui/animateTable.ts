import type { PublicPosition } from '../engine'

type Point = { x: number; y: number }
export type Drop = Point & { id: number }
export type Frame = { positions: Map<string, DOMRect>; board: PublicPosition }

/**
 * Flies a copy of `face` from (dx, dy) back to its resting place. Moves arc up
 * with a growing shadow and settle with a small bounce. With `back`, the card
 * turns over in 3D from that back to its face.
 */
export function flyCard(
  table: HTMLElement,
  face: HTMLElement,
  rect: DOMRect,
  dx: number,
  dy: number,
  flip = false,
  back?: HTMLElement,
) {
  const copy = face.cloneNode(true) as HTMLElement
  copy.removeAttribute('data-visual')
  copy.setAttribute('aria-hidden', 'true')
  let flyer = copy
  if (flip && back) {
    // Two-sided card: face in front, the owner's back rotated behind it.
    flyer = document.createElement('div')
    flyer.className = 'flying-card flying-flip'
    const reverse = back.cloneNode(true) as HTMLElement
    reverse.removeAttribute('data-visual')
    copy.className += ' flip-side'
    reverse.className += ' flip-side flip-back'
    flyer.append(copy, reverse)
  } else copy.className = 'flying-card'
  Object.assign(flyer.style, {
    left: rect.x + 'px',
    top: rect.y + 'px',
    width: rect.width + 'px',
    height: rect.height + 'px',
  })
  table.append(flyer)
  face.style.visibility = 'hidden'
  const distance = Math.hypot(dx, dy)
  const lift = Math.min(16, distance * 0.07)
  const turn = flip && back ? 180 : flip ? 82 : 0
  const at = (t: number, extra = '') =>
    `translate(${dx * (1 - t)}px,${dy * (1 - t)}px) perspective(700px) ${extra}`
  const frames: Keyframe[] =
    distance < 2 && !flip
      ? [{ transform: 'none' }, { transform: 'none' }]
      : [
          { transform: at(0, `rotateY(${-turn}deg) scale(1.02)`), filter: 'drop-shadow(0 3px 3px #0005)' },
          {
            offset: 0.55,
            transform: at(0.7, `translateY(${-lift}px) rotateY(${-turn * 0.25}deg) scale(1.06)`),
            filter: 'drop-shadow(0 14px 12px #0006)',
          },
          { offset: 0.84, transform: 'scale(.985)', filter: 'drop-shadow(0 1px 2px #0005)' },
          { transform: 'none', filter: 'drop-shadow(0 2px 3px #0004)' },
        ]
  const animation = flyer.animate(frames, {
    duration: flip && back ? 380 : flip ? 240 : Math.min(300, 190 + distance * 0.12),
    easing: 'cubic-bezier(.2,.7,.25,1)',
  })
  const restore = () => {
    flyer.remove()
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
  const backs = [0, 1].map(
    (i) => table.querySelector<HTMLElement>(`[data-stock="${i}"] .visual`) ?? undefined,
  )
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

    // Revealed cards turn over from their owner's back (ids below 52 belong to seat 0).
    const owner = id.startsWith('card-') ? (Number(id.slice(5)) < 52 ? 0 : 1) : undefined
    const back = flip && owner !== undefined ? backs[owner] : undefined
    cleanup.push(flyCard(table, face, rect, dx, dy, flip, back))
  }
  return { frame: { positions, board }, stop: () => cleanup.forEach((stop) => stop()) }
}
