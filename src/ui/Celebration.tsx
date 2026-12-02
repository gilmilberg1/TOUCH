import { useEffect, useRef } from 'react'
import type { Card as ID } from '../engine'
import { Face } from './Card'
import { cascade } from './drama'

/**
 * Win celebration on the result screen: the given cards start in a row above
 * the result panel and leap off, bouncing down the screen.
 */
export function WinCascade({ ids }: { ids: ID[] }) {
  const row = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const el = row.current
    if (!el || !ids.length || matchMedia('(prefers-reduced-motion: reduce)').matches) return
    return cascade(el, [...el.querySelectorAll<HTMLElement>('.cascade-source')])
  }, [ids])
  return (
    <div ref={row} className="cascade-row" aria-hidden="true">
      {ids.map((id) => (
        <span key={id} className="cascade-source">
          <Face id={id} />
        </span>
      ))}
    </div>
  )
}
