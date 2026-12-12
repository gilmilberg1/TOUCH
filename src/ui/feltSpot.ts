import { useLayoutEffect, useState, type CSSProperties } from 'react'

/**
 * A fixed position in the open felt right above or below the foundations, between the inner tableau
 * piles, on every table layout. Used for short table messages that must never cover a card.
 */
export function useFeltSpot(side: 'above' | 'below', gap = 10): CSSProperties | undefined {
  const [place, setPlace] = useState<CSSProperties>()
  useLayoutEffect(() => {
    const measure = () => {
      // The union of the foundation places: on a 3D table each one is drawn in perspective on its own.
      const slots = [...document.querySelectorAll('.surface .foundation-slot')].map(slot => slot.getBoundingClientRect())
      if (!slots.length) return setPlace(undefined)
      const found = { top: Math.min(...slots.map(r => r.top)), bottom: Math.max(...slots.map(r => r.bottom)),
        left: Math.min(...slots.map(r => r.left)), right: Math.max(...slots.map(r => r.right)) }
      let left = 0, right = innerWidth
      for (const pile of document.querySelectorAll('.surface [data-slot^="tableau-"]:not(.lane)')) {
        const r = pile.getBoundingClientRect()
        if (r.right <= found.left) left = Math.max(left, r.right)
        else if (r.left >= found.right) right = Math.min(right, r.left)
      }
      const spot: CSSProperties = side === 'above'
        ? { top: 'auto', bottom: innerHeight - found.top + gap }
        : { top: found.bottom + gap, bottom: 'auto' }
      setPlace({ ...spot, left: (left + right) / 2, maxWidth: Math.min(460, right - left - 16) })
    }
    measure()
    const surface = document.querySelector('.surface')
    const watch = new ResizeObserver(measure)
    if (surface) watch.observe(surface)
    addEventListener('resize', measure)
    return () => { watch.disconnect(); removeEventListener('resize', measure) }
  }, [side, gap])
  return place
}
