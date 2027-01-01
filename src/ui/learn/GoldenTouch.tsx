import { forwardRef, useImperativeHandle, useRef } from 'react'
import { reducedMotion } from '../motion'

export type TouchHandle = {
  /** Where the touch is now, in viewport pixels. */
  at: () => { x: number; y: number }
  /** Puts the touch at a point; `shown` is 0..1, and it grows softly into its full size. */
  put: (x: number, y: number, shown?: number) => void
  /** The ring closes as the touch takes a card or a button, and opens away as it lets go. */
  press: (on: boolean) => void
  /** The card did not stay: the ring opens again in a warm copper, with a small shake. */
  refuse: () => void
  hide: () => void
}

/** The trail at its longest, and how much of the last movement it shows, in milliseconds. */
const TRAIL = 84, TAIL_MS = 110

/**
 * The golden touch that shows a move: a round light, a ring that closes on the card, and a short trail behind it.
 * It moves by transform and opacity alone, so it stays smooth on a modest phone, and it never takes a touch.
 */
export const GoldenTouch = forwardRef<TouchHandle>(function GoldenTouch(_, ref) {
  const el = useRef<HTMLDivElement>(null), trail = useRef<HTMLElement>(null)
  const point = useRef({ x: 0, y: 0 }), pace = useRef({ x: 0, y: 0, t: 0 })
  useImperativeHandle(ref, () => {
    const still = () => { pace.current = { x: 0, y: 0, t: 0 }; if (trail.current) trail.current.style.opacity = '0' }
    return {
      at: () => point.current,
      put: (x, y, shown = 1) => {
        const last = point.current, { t } = pace.current, now = performance.now(), dt = now - t
        point.current = { x, y }
        if (!el.current) return
        el.current.style.transform = `translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,0) scale(${(.6 + .4 * shown).toFixed(3)})`
        el.current.style.opacity = String(shown)
        if (!trail.current || reducedMotion()) return
        // The trail points back along the way, as long as the touch is fast; it fades by itself as the touch slows down.
        if (!t || dt > 120) { pace.current = { x: 0, y: 0, t: now }; return }
        if (dt <= 0) return
        const v = { x: pace.current.x * .7 + (x - last.x) / dt * .3, y: pace.current.y * .7 + (y - last.y) / dt * .3, t: now }
        pace.current = v
        const long = Math.min(1, Math.hypot(v.x, v.y) * TAIL_MS / TRAIL)
        trail.current.style.transform = `rotate(${Math.atan2(-v.y, -v.x).toFixed(3)}rad) translateX(7px) scaleX(${long.toFixed(3)})`
        trail.current.style.opacity = Math.min(1, long * 1.5).toFixed(3)
      },
      press: on => { el.current?.classList.remove('refused'); el.current?.classList.toggle('pressing', on); if (!on) still() },
      refuse: () => { el.current?.classList.remove('pressing'); el.current?.classList.add('refused'); still() },
      hide: () => { if (el.current) { el.current.style.opacity = '0'; el.current.classList.remove('pressing', 'refused') } still() },
    }
  }, [])
  return <div className="learn-touch" ref={el} aria-hidden="true" style={{ opacity: 0 }}>
    <i className="learn-touch-trail" ref={trail} style={{ opacity: 0 }} />
    <span className="learn-touch-body">
      <i className="learn-touch-glow" />
      <i className="learn-touch-wave" />
      <svg className="learn-touch-ring" viewBox="0 0 44 44">
        <defs><linearGradient id="learn-ring" x1="1" y1="0" x2="0" y2="0"><stop offset="0" stopColor="#ffe9a6" /><stop offset="1" stopColor="#cf9338" /></linearGradient></defs>
        <circle cx="22" cy="22" r="17.5" pathLength="100" />
        <circle cx="22" cy="22" r="17.5" pathLength="100" />
      </svg>
      <i className="learn-touch-dot" />
    </span>
  </div>
})
