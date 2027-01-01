import { useRef, type TouchEvent } from 'react'

/**
 * Some touch browsers suppress the compatibility click just after a drag.
 * Activate a stationary single-finger tap once, using the same button action as a keyboard click.
 * Spread the result on a room's root element.
 */
export function useSureTap() {
  const tap = useRef<{ button: HTMLButtonElement; x: number; y: number } | null>(null)
  function track(e: TouchEvent) {
    const point = e.changedTouches[0],
      start = tap.current
    if (start && Math.hypot(point.clientX - start.x, point.clientY - start.y) > 6) tap.current = null
  }
  return {
    onTouchStartCapture(e: TouchEvent) {
      const button = (e.target as Element).closest('button')
      const point = e.touches[0]
      tap.current =
        button && !button.disabled && e.touches.length === 1 ? { button, x: point.clientX, y: point.clientY } : null
    },
    onTouchMoveCapture: track,
    onTouchEndCapture(e: TouchEvent) {
      track(e)
      const start = tap.current,
        point = e.changedTouches[0]
      tap.current = null
      if (
        !start ||
        !e.cancelable ||
        e.touches.length ||
        !start.button.contains(document.elementFromPoint(point.clientX, point.clientY))
      )
        return
      e.preventDefault()
      start.button.click()
    },
    onTouchCancelCapture() {
      tap.current = null
    },
  }
}
