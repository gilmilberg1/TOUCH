import { useCallback, useEffect, useRef, useState } from 'react'
import { reducedMotion } from './motion'

/** A box relative to the navigation bar's padding box. */
type Box = { x: number; y: number; w: number; h: number }

/** Phase lengths of a move, in milliseconds: shrink to a circle, glide, open into the new pill. */
const SHRINK = 200, GLIDE = 340, OPEN = 280, SETTLE = 200
const easeIn = (k: number) => k * k
const easeOut = (k: number) => 1 - (1 - k) * (1 - k)
const easeInOut = (k: number) => k < .5 ? 2 * k * k : 1 - 2 * (1 - k) * (1 - k)
const lerp = (a: number, b: number, k: number) => a + (b - a) * k

/**
 * Moves the bottom bar's single gold pill between tabs: it shrinks to a circle where it stands,
 * glides to the chosen tab and opens there into the new pill. It follows the tabs' live boxes on
 * every frame, so it always lands exactly while the tabs' widths are still easing.
 * Returns the ref for the bar and the tab drawn as selected (null while the circle travels).
 */
export function useNavPill(tab: string) {
  const [lit, setLit] = useState<string | null>(tab)
  const bar = useRef<HTMLElement | null>(null)
  const drawn = useRef<Box | null>(null)
  const settledOn = useRef<string | null>(null)
  const frame = useRef(0)
  const target = useRef(tab)

  const boxOf = (id: string | null): Box | null => {
    const nav = bar.current, tabButton = id ? nav?.querySelector<HTMLElement>(`[data-tab="${id}"]`) : null
    // A tab can name the part of it the pill sits under (Play's pill inside its well); otherwise the whole tab.
    const button = tabButton?.querySelector<HTMLElement>('[data-pill-target]') ?? tabButton
    if (!nav || !button) return null
    const n = nav.getBoundingClientRect(), b = button.getBoundingClientRect()
    return { x: b.left - n.left - nav.clientLeft, y: b.top - n.top - nav.clientTop, w: b.width, h: b.height }
  }
  const draw = (box: Box | null) => {
    const pill = bar.current?.querySelector<HTMLElement>('.nav-pill')
    if (!box || !pill) return
    drawn.current = box
    pill.style.opacity = ''
    pill.style.transform = `translate(${box.x}px, ${box.y}px)`
    pill.style.width = `${box.w}px`
    pill.style.height = `${box.h}px`
    // The bar's dome and the well around the pill follow it: its centre and width as variables on the bar.
    const nav = bar.current
    nav?.style.setProperty('--sel-x', `${box.x + box.w / 2}px`)
    nav?.style.setProperty('--sel-w', `${box.w}px`)
    nav?.style.setProperty('--sel-o', '1')
  }
  // A page with no tab in the bar (Rewards, opened from the top bar) hides the pill until a tab is chosen again.
  const hide = () => {
    const pill = bar.current?.querySelector<HTMLElement>('.nav-pill')
    if (pill) pill.style.opacity = '0'
    bar.current?.style.setProperty('--sel-o', '0')
    drawn.current = null
  }
  const snap = () => { const box = boxOf(settledOn.current); if (box) draw(box); else hide() }

  // The bar mounts again after every game: place the pill at once and keep it there on resizes.
  const watch = useRef<ResizeObserver | null>(null)
  const ref = useCallback((nav: HTMLElement | null) => {
    watch.current?.disconnect()
    watch.current = null
    bar.current = nav
    if (!nav) return
    settledOn.current = target.current
    setLit(target.current)
    requestAnimationFrame(snap)
    if (typeof ResizeObserver === 'function') { watch.current = new ResizeObserver(snap); watch.current.observe(nav) }
  }, [])

  useEffect(() => {
    target.current = tab
    const from = drawn.current, previous = settledOn.current
    if (previous === tab) return
    cancelAnimationFrame(frame.current)
    const reduce = reducedMotion()
    if (!boxOf(tab)) {
      settledOn.current = tab
      setLit(tab)
      hide()
      return
    }
    if (!from || !bar.current || reduce) {
      settledOn.current = tab
      setLit(tab)
      // No glide, but follow the tab while its column widens to the chosen width.
      const until = performance.now() + OPEN + SETTLE
      const follow = (now: number) => { snap(); if (now < until) frame.current = requestAnimationFrame(follow) }
      frame.current = requestAnimationFrame(follow)
      return () => cancelAnimationFrame(frame.current)
    }
    settledOn.current = null
    setLit(null)
    const start = performance.now(), d = from.h
    let opened = false
    const step = (now: number) => {
      const t = now - start
      if (t < SHRINK) {
        // Shrink around the old tab's live centre, or around where an interrupted pill stood.
        const old = boxOf(previous), c = old ? old.x + old.w / 2 : from.x + from.w / 2
        const w = lerp(from.w, d, easeIn(t / SHRINK))
        draw({ x: c - w / 2, y: from.y, w, h: from.h })
      } else if (t < SHRINK + GLIDE) {
        const to = boxOf(tab)
        if (!to) return
        const old = boxOf(previous), c0 = old ? old.x + old.w / 2 : from.x + from.w / 2
        const c = lerp(c0, to.x + to.w / 2, easeInOut((t - SHRINK) / GLIDE))
        draw({ x: c - d / 2, y: to.y, w: d, h: to.h })
      } else {
        if (!opened) { opened = true; settledOn.current = tab; setLit(tab) }
        const to = boxOf(tab)
        if (!to) return
        const k = easeOut(Math.min(1, (t - SHRINK - GLIDE) / OPEN)), w = lerp(d, to.w, k)
        draw({ x: to.x + to.w / 2 - w / 2, y: to.y, w, h: to.h })
        // Keep following a little longer, until the tab's own width has finished easing.
        if (t > SHRINK + GLIDE + OPEN + SETTLE) return
      }
      frame.current = requestAnimationFrame(step)
    }
    frame.current = requestAnimationFrame(step)
    return () => cancelAnimationFrame(frame.current)
  }, [tab])

  return { ref, lit }
}
