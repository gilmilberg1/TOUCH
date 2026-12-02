import { useEffect, useRef } from 'react'

type Phase = 'zoom' | 'fade'

/**
 * Full-screen copy of the lobby illustration that pushes in toward the table
 * and then dissolves into the live board. It never receives pointer input.
 */
export function CinematicIntro({ onPhase }: { onPhase: (next: Phase | 'off') => void }) {
  const stage = useRef<HTMLDivElement>(null)
  const frame = useRef<HTMLDivElement>(null)
  const report = useRef(onPhase)
  report.current = onPhase
  useEffect(() => {
    const el = stage.current
    if (!el) return
    let alive = true
    const run = async () => {
      // Push in toward the centre of the illustrated table, easing like a dolly.
      await el.animate(
        [
          { transform: 'scale(1)', filter: 'brightness(1) blur(0)' },
          { transform: 'scale(1.55)', filter: 'brightness(.92) blur(0)', offset: 0.75 },
          { transform: 'scale(1.9)', filter: 'brightness(.8) blur(2px)' },
        ],
        { duration: 1250, easing: 'cubic-bezier(.45,0,.2,1)', fill: 'forwards' },
      ).finished.catch(() => undefined)
      if (!alive) return
      report.current('fade')
      // Dissolve the whole layer so the live table shows through directly.
      await (frame.current ?? el).animate([{ opacity: 1 }, { opacity: 0 }], { duration: 650, easing: 'ease-out', fill: 'forwards' })
        .finished.catch(() => undefined)
      if (alive) report.current('off')
    }
    void run()
    return () => {
      alive = false
    }
  }, [])
  return (
    <div ref={frame} className="cinema" aria-hidden="true">
      <div ref={stage} className="cinema-stage" />
    </div>
  )
}
