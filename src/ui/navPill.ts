import { useCallback, useEffect, useRef, useState } from 'react'
import { reducedMotion } from './motion'

/** A box relative to the navigation bar's padding box. */
type Box = { x: number; y: number; w: number; h: number }

/** Phase lengths of a move, in milliseconds: shrink to a circle, glide, open into the new pill. */
const SHRINK = 180, GLIDE = 320, OPEN = 240
const TOTAL = SHRINK + GLIDE + OPEN
const EASE_IN = 'cubic-bezier(.5,0,.9,.5)', EASE_IN_OUT = 'cubic-bezier(.45,0,.25,1)', EASE_OUT = 'cubic-bezier(.15,.6,.3,1)'

/**
 * Moves the bottom bar's single gold pill between tabs: it shrinks to a circle where it stands, glides
 * to the chosen tab and opens there into the new pill. The bar takes its new layout at once (the chosen
 * tab's column widens), and the whole move then runs as transform and opacity animations on the
 * graphics chip, so it stays smooth even while a heavy page is being built on a weak phone.
 * Returns the ref for the bar, the tab whose column is wide (`cols`) and the tab drawn as selected
 * (`lit`, null while the circle travels).
 */
export function useNavPill(tab: string) {
  const [lit, setLit] = useState<string | null>(tab)
  const [cols, setCols] = useState<string>(tab)
  const bar = useRef<HTMLElement | null>(null)
  const settledOn = useRef<string | null>(null)
  const target = useRef(tab)
  const moving = useRef<{ animations: Animation[]; timer: ReturnType<typeof setTimeout> } | null>(null)
  const before = useRef<Box | null>(null)

  const part = <T extends Element = HTMLElement>(selector: string) => bar.current?.querySelector<T & HTMLElement>(selector) ?? null
  const boxOf = (id: string | null): Box | null => {
    const nav = bar.current, tabButton = id ? nav?.querySelector<HTMLElement>(`[data-tab="${id}"]`) : null
    // A tab can name the part of it the pill sits under (Play's pill inside its well); otherwise the whole tab.
    const button = tabButton?.querySelector<HTMLElement>('[data-pill-target]') ?? tabButton
    if (!nav || !button) return null
    const n = nav.getBoundingClientRect(), b = button.getBoundingClientRect()
    return { x: b.left - n.left - nav.clientLeft, y: b.top - n.top - nav.clientTop, w: b.width, h: b.height }
  }
  /** Where the pill is seen now, including a move in progress. */
  const seen = (): Box | null => {
    const nav = bar.current, pill = part('.nav-pill')
    if (!nav || !pill || pill.style.opacity === '0' || !pill.style.width) return null
    const n = nav.getBoundingClientRect(), p = pill.getBoundingClientRect()
    return p.width ? { x: p.left - n.left - nav.clientLeft, y: p.top - n.top - nav.clientTop, w: p.width, h: p.height } : null
  }
  const draw = (box: Box) => {
    const pill = part('.nav-pill'), nav = bar.current
    if (!pill || !nav) return
    pill.style.opacity = ''
    pill.style.transform = `translate(${box.x}px, ${box.y}px)`
    pill.style.width = `${box.w}px`
    pill.style.height = `${box.h}px`
    // The bar's dome and the well around the pill sit on it: its centre and width as variables on the bar.
    nav.style.setProperty('--sel-x', `${box.x + box.w / 2}px`)
    nav.style.setProperty('--sel-w', `${box.w}px`)
    nav.style.setProperty('--sel-o', '1')
  }
  // A page with no tab in the bar (Rewards, opened from the top bar) hides the pill until a tab is chosen again.
  const hide = () => {
    const pill = part('.nav-pill')
    if (pill) pill.style.opacity = '0'
    bar.current?.style.setProperty('--sel-o', '0')
  }
  const stop = () => {
    if (!moving.current) return
    clearTimeout(moving.current.timer)
    moving.current.animations.forEach(a => a.cancel())
    moving.current = null
  }
  const snap = () => { if (moving.current) return; const box = boxOf(settledOn.current); if (box) draw(box); else hide() }

  // The bar mounts again after every game: place the pill at once and keep it there on resizes.
  const watch = useRef<ResizeObserver | null>(null)
  const ref = useCallback((nav: HTMLElement | null) => {
    watch.current?.disconnect()
    watch.current = null
    stop()
    bar.current = nav
    if (!nav) return
    settledOn.current = target.current
    setLit(target.current)
    setCols(target.current)
    requestAnimationFrame(snap)
    if (typeof ResizeObserver === 'function') { watch.current = new ResizeObserver(snap); watch.current.observe(nav) }
  }, [])

  // A new tab: remember where the pill is seen, then let the bar take its new layout.
  if (target.current !== tab) {
    before.current = seen()
    target.current = tab
  }
  useEffect(() => {
    const previous = settledOn.current
    if (previous === tab && !moving.current) return
    stop()
    setCols(tab)
    if (!boxOf(tab)) { settledOn.current = tab; setLit(tab); hide(); return }
    settledOn.current = null
    setLit(null)
  }, [tab])

  // Once the bar has its new layout, the move runs from where the pill was seen to the new tab.
  useEffect(() => {
    if (cols !== tab || settledOn.current === tab) return
    const nav = bar.current, pill = part('.nav-pill'), bead = part('.nav-bead'), well = part('.nav-well'), hump = part<SVGElement>('.nav-hump')
    const to = boxOf(tab), from = before.current
    const land = () => { moving.current = null; settledOn.current = tab; setLit(tab); snap() }
    if (!nav || !pill || !bead || !to) { land(); return }
    draw(to)
    if (!from || reducedMotion() || typeof pill.animate !== 'function') { land(); return }
    const d = Math.min(from.h, to.h), c0 = from.x + from.w / 2, c1 = to.x + to.w / 2
    const at = (k: number) => ({ offset: k })
    const s = SHRINK / TOTAL, g = (SHRINK + GLIDE) / TOTAL
    // The pill and its setting are drawn at the new tab; each phase moves and narrows them from there.
    const pillAt = (c: number, w: number, h: number) => `translate(${c - w / 2}px, ${to.y + (to.h - h) / 2}px) scale(${w / to.w}, ${h / to.h})`
    const options: KeyframeAnimationOptions = { duration: TOTAL, fill: 'none' }
    const animations = [
      pill.animate([
        { ...at(0), transform: pillAt(c0, from.w, from.h), easing: EASE_IN },
        { ...at(s), transform: pillAt(c0, d, d), easing: EASE_IN_OUT },
        { ...at(g), transform: pillAt(c1, d, d), easing: EASE_OUT },
        { ...at(1), transform: pillAt(c1, to.w, to.h) },
      ], { ...options, composite: 'replace' }),
      // The pill hands over to a true circle for the glide (a narrowed pill's rounding would stretch).
      pill.animate([
        { ...at(0), opacity: 1 }, { ...at(s * .7), opacity: 1 }, { ...at(s), opacity: 0 },
        { ...at(g), opacity: 0 }, { ...at(g + (1 - g) * .3), opacity: 1 }, { ...at(1), opacity: 1 },
      ], options),
    ]
    bead.style.width = bead.style.height = `${d}px`
    const beadAt = (c: number) => `translate(${c - d / 2}px, ${to.y + (to.h - d) / 2}px)`
    animations.push(bead.animate([
      { ...at(0), transform: beadAt(c0), opacity: 0 },
      { ...at(s * .7), transform: beadAt(c0), opacity: 0 },
      { ...at(s), transform: beadAt(c0), opacity: 1, easing: EASE_IN_OUT },
      { ...at(g), transform: beadAt(c1), opacity: 1 },
      { ...at(g + (1 - g) * .3), transform: beadAt(c1), opacity: 0 },
      { ...at(1), transform: beadAt(c1), opacity: 0 },
    ], options))
    const follow = (el: HTMLElement | SVGElement | null, extra: number, share: number) => {
      if (!el) return
      const width = (w: number) => w * share + extra
      const shift = (c: number, w: number) => `translateX(${c - c1}px) scaleX(${width(w) / width(to.w)})`
      animations.push(el.animate([
        { ...at(0), transform: shift(c0, from.w), easing: EASE_IN },
        { ...at(s), transform: shift(c0, d), easing: EASE_IN_OUT },
        { ...at(g), transform: shift(c1, d), easing: EASE_OUT },
        { ...at(1), transform: shift(c1, to.w) },
      ], options))
    }
    follow(well, 18, 1)
    follow(hump, 0, .76)
    moving.current = { animations, timer: setTimeout(land, TOTAL) }
    // The tab is drawn as selected as the pill opens under it.
    const lighting = setTimeout(() => { if (moving.current) setLit(tab) }, SHRINK + GLIDE)
    return () => clearTimeout(lighting)
  }, [cols, tab])

  return { ref, lit, cols }
}
