import { useCallback, useEffect, useRef, useState } from 'react'
import { reducedMotion } from './motion'

/** A box relative to the navigation bar's padding box. */
type Box = { x: number; y: number; w: number; h: number }

/** The move between screens: a quick tuck of the gold pill, then the strip and the pill travel together. */
const TUCK = 90, TRAVEL = 340, OPEN_AT = 280
const LAND = 'cubic-bezier(.25,1.2,.4,1)'
const TUCK_X = .55, TUCK_Y = .75
/** A drag decides once it has moved this far; it changes screen past SWIPE pixels or on a quick flick. */
const DECIDE = 10, SWIPE = 50, FLICK = .45

/**
 * The lobby's screens sit side by side in one strip, in the bar's order, and stay built once made. Changing
 * tab slides the strip with one transform; the gold pill tucks in, travels with the strip on the same timing
 * and opens on arrival. A horizontal drag on a screen moves the strip with the finger, the pill following,
 * and on release it settles on the nearest screen. Everything that moves is a transform, so the motion stays
 * smooth on a weak phone. `order` lists every screen; `swipeable` how many of them (from the start) a drag
 * can reach. Returns refs for the bar, the viewport and the strip, and the tab drawn as selected (`lit`).
 */
export function useLobbyStrip<T extends string>(tab: T, order: readonly T[], swipeable: number, swipe: (to: T) => void) {
  const [lit, setLit] = useState<T | null>(tab)
  const nav = useRef<HTMLElement | null>(null)
  const viewport = useRef<HTMLElement | null>(null)
  const strip = useRef<HTMLElement | null>(null)
  const current = useRef(tab)
  const running = useRef<{ animations: Animation[]; timers: ReturnType<typeof setTimeout>[] } | null>(null)
  const swipeTo = useRef(swipe)
  swipeTo.current = swipe

  const rtl = () => !!viewport.current && getComputedStyle(viewport.current).direction === 'rtl'
  const width = () => viewport.current?.clientWidth ?? 0
  const offsetOf = (id: T) => (rtl() ? 1 : -1) * Math.max(0, order.indexOf(id)) * width()
  const stripX = () => {
    const el = strip.current
    if (!el) return 0
    const t = getComputedStyle(el).transform
    return (parseFloat(el.style.left) || 0) + (t && t !== 'none' ? new DOMMatrixReadOnly(t).m41 : 0)
  }
  // At rest the strip is placed with a plain offset, not a transform: a transform would make the screens'
  // own full-screen sheets (which are fixed to the window) position themselves inside the strip instead.
  const rest = (x: number) => { const el = strip.current; if (el) { el.style.transform = ''; el.style.willChange = ''; el.style.left = `${x}px` } }
  const lift = (x: number) => { const el = strip.current; if (el) { el.style.left = '0px'; el.style.willChange = 'transform'; el.style.transform = `translateX(${x}px)` } }
  const part = <E extends Element = HTMLElement>(selector: string) => nav.current?.querySelector<E & HTMLElement>(selector) ?? null
  const tabBox = (id: T | null): Box | null => {
    const bar = nav.current, button = id ? bar?.querySelector<HTMLElement>(`[data-tab="${id}"]`) : null
    const face = button?.querySelector<HTMLElement>('[data-pill-target]') ?? button
    if (!bar || !face) return null
    const n = bar.getBoundingClientRect(), b = face.getBoundingClientRect()
    return { x: b.left - n.left - bar.clientLeft, y: b.top - n.top - bar.clientTop, w: b.width, h: b.height }
  }
  /** Where a tab's face will be once the bar has widened its column (measured without the bar's transition). */
  const settledBox = (id: T): Box | null => {
    const bar = nav.current
    if (!bar) return null
    const before = bar.dataset.lit
    bar.style.transition = 'none'
    bar.dataset.lit = id
    const box = tabBox(id)
    if (before === undefined) delete bar.dataset.lit; else bar.dataset.lit = before
    void bar.offsetWidth
    bar.style.transition = ''
    return box
  }
  /** Where the pill is seen right now, mid-move included. */
  const seenBox = (): Box | null => {
    const bar = nav.current, pill = part('.nav-pill')
    if (!bar || !pill || pill.style.opacity === '0' || !pill.style.width) return null
    const n = bar.getBoundingClientRect(), p = pill.getBoundingClientRect()
    return p.width ? { x: p.left - n.left - bar.clientLeft, y: p.top - n.top - bar.clientTop, w: p.width, h: p.height } : null
  }
  const placePill = (box: Box | null) => {
    const bar = nav.current, pill = part('.nav-pill')
    if (!bar || !pill) return
    if (!box) { pill.style.opacity = '0'; bar.style.setProperty('--sel-o', '0'); return }
    Object.assign(pill.style, { opacity: '', left: `${box.x}px`, top: `${box.y}px`, width: `${box.w}px`, height: `${box.h}px` })
    // The bar's dome and the well around the pill sit on it: its centre and width as variables on the bar.
    bar.style.setProperty('--sel-x', `${box.x + box.w / 2}px`)
    bar.style.setProperty('--sel-w', `${box.w}px`)
    bar.style.setProperty('--sel-o', '1')
  }
  /** Which screens are drawn: the current one, and during a move or a drag the ones passing by. */
  const show = (ids: T[]) => {
    strip.current?.querySelectorAll<HTMLElement>('[data-screen]').forEach(el => {
      if (ids.includes(el.dataset.screen as T)) el.dataset.shown = ''; else delete el.dataset.shown
    })
  }
  const stop = () => {
    if (!running.current) return
    running.current.timers.forEach(clearTimeout)
    running.current.animations.forEach(a => a.cancel())
    running.current = null
  }
  /** Puts everything at rest on the current tab, at once. */
  const settle = () => {
    stop()
    const id = current.current, bar = nav.current
    if (bar) { bar.style.transition = 'none'; bar.dataset.lit = id; void bar.offsetWidth; bar.style.transition = '' }
    rest(offsetOf(id))
    show([id])
    placePill(order.indexOf(id) < swipeable ? tabBox(id) : null)
    setLit(id)
  }

  /** The move to `id` from wherever the strip and the pill are seen now (a tap, a drag's release, a move cut short). */
  const travel = (id: T, alreadyTucked = false) => {
    const el = strip.current, bar = nav.current, pill = part('.nav-pill')
    const fromX = stripX(), fromBox = seenBox()
    // A drag leaves its own offsets on the pill and its setting: the move takes over from where they are seen.
    pill?.getAnimations().forEach(a => a.cancel())
    if (pill) pill.style.translate = ''
    for (const selector of ['.nav-well', '.nav-hump']) { const f = part(selector); if (f) f.style.transform = '' }
    const between = (a: number, b: number) => order.filter((_, i) => i >= Math.min(a, b) && i <= Math.max(a, b))
    const fromIndex = Math.round(Math.abs(fromX) / Math.max(1, width()))
    stop()
    const toX = offsetOf(id), inBar = order.indexOf(id) < swipeable
    const toBox = inBar ? settledBox(id) : null
    if (!el || !bar || !pill || reducedMotion() || typeof el.animate !== 'function') { settle(); return }
    show(between(fromIndex, order.indexOf(id)))
    bar.dataset.lit = id
    lift(toX)
    const timing: KeyframeAnimationOptions = { duration: TRAVEL, delay: TUCK, easing: LAND, fill: 'backwards' }
    const animations = [el.animate([{ transform: `translateX(${fromX}px)` }, { transform: `translateX(${toX}px)` }], timing)]
    setLit(null)
    if (toBox && fromBox) {
      placePill(toBox)
      const dx = (fromBox.x + fromBox.w / 2) - (toBox.x + toBox.w / 2), dy = (fromBox.y + fromBox.h / 2) - (toBox.y + toBox.h / 2)
      const sx = fromBox.w / toBox.w, sy = fromBox.h / toBox.h
      const total = TUCK + TRAVEL, tucked = TUCK / total, opening = (TUCK + OPEN_AT) / total
      // The pill's travel shares the strip's timing; its tuck and its opening are a second, separate layer.
      animations.push(pill.animate([{ translate: `${dx}px ${dy}px` }, { translate: '0 0' }], { ...timing, composite: 'replace' }))
      animations.push(pill.animate([
        { offset: 0, scale: `${sx} ${sy}`, easing: 'ease-out' },
        { offset: tucked, scale: alreadyTucked ? `${sx} ${sy}` : `${sx * TUCK_X} ${sy * TUCK_Y}` },
        { offset: opening, scale: `${TUCK_X} ${TUCK_Y}`, easing: 'cubic-bezier(.2,.9,.3,1.15)' },
        { offset: 1, scale: '1 1' },
      ], { duration: total }))
      for (const [selector, share, extra] of [['.nav-well', 1, 18], ['.nav-hump', .76, 0]] as const) {
        const follower = part(selector)
        if (!follower) continue
        const w = (box: Box) => box.w * share + extra
        animations.push(follower.animate([{ transform: `translateX(${dx}px) scaleX(${w(fromBox) / w(toBox)})` }, { transform: 'none' }], timing))
      }
    } else placePill(toBox)
    const timers = [
      setTimeout(() => { if (current.current === id) setLit(id) }, TUCK + OPEN_AT),
      setTimeout(() => { running.current = null; animations[0].cancel(); rest(toX); show([id]) }, TUCK + TRAVEL),
    ]
    running.current = { animations, timers }
  }

  // A new tab (a tap on the bar, a drag let go, the top bar's buttons, Back): travel there.
  const tuckedByDrag = useRef(false)
  useEffect(() => {
    if (current.current === tab) return
    current.current = tab
    const tucked = tuckedByDrag.current
    tuckedByDrag.current = false
    travel(tab, tucked)
  }, [tab])

  // The lobby mounts again after every game: put everything in place at once and keep it there on resizes.
  const watch = useRef<ResizeObserver | null>(null)
  const attach = () => {
    watch.current?.disconnect()
    watch.current = null
    if (!nav.current || !viewport.current || !strip.current) return
    settle()
    if (typeof ResizeObserver !== 'function') return
    watch.current = new ResizeObserver(() => { if (!running.current && !dragging.current) settle() })
    watch.current.observe(viewport.current)
    watch.current.observe(nav.current)
    const top = viewport.current.parentElement?.querySelector<HTMLElement>('.entry-topbar')
    if (top) {
      const mark = () => viewport.current?.parentElement?.style.setProperty('--top-h', `${top.offsetHeight}px`)
      mark()
      watch.current.observe(top)
      new ResizeObserver(mark).observe(top)
    }
  }
  const navRef = useCallback((el: HTMLElement | null) => { nav.current = el; if (el) requestAnimationFrame(attach) }, [])
  const unbind = useRef<() => void>(undefined)
  const viewportRef = useCallback((el: HTMLElement | null) => {
    unbind.current?.()
    unbind.current = undefined
    viewport.current = el
    if (el) { unbind.current = bindDrag(el); requestAnimationFrame(attach) }
  }, [])
  const stripRef = useCallback((el: HTMLElement | null) => { strip.current = el; if (el) requestAnimationFrame(attach) }, [])

  // Dragging a screen sideways. Bound once per viewport, so a render during a drag does not cut it off.
  const dragging = useRef(false)
  function bindDrag(view: HTMLElement) {
    let start: { x: number; y: number; t: number; id: number; base: number; box: Box | null } | null = null
    let decided: 'drag' | 'scroll' | null = null, dx = 0, lastX = 0, lastT = 0, speed = 0
    const sideways = (target: EventTarget | null) => {
      for (let el = target as HTMLElement | null; el && el !== view; el = el.parentElement) {
        if (el.matches('input, textarea, select, [data-no-swipe]')) return true
        const o = getComputedStyle(el).overflowX
        if ((o === 'auto' || o === 'scroll') && el.scrollWidth > el.clientWidth + 1) return true
      }
      return false
    }
    const down = (e: PointerEvent) => {
      const here = order.indexOf(current.current)
      if (e.button !== 0 || here < 0 || here >= swipeable || reducedMotion() || sideways(e.target)) return
      start = { x: e.clientX, y: e.clientY, t: e.timeStamp, id: e.pointerId, base: 0, box: null }
      decided = null; dx = 0; speed = 0; lastX = e.clientX; lastT = e.timeStamp
    }
    const move = (e: PointerEvent) => {
      if (!start || e.pointerId !== start.id) return
      const mx = e.clientX - start.x, my = e.clientY - start.y
      if (!decided) {
        if (Math.hypot(mx, my) < DECIDE) return
        decided = Math.abs(mx) > Math.abs(my) * 1.2 ? 'drag' : 'scroll'
        if (decided === 'scroll') { start = null; return }
        stop()
        settle()
        dragging.current = true
        start.base = stripX()
        start.box = seenBox()
        try { view.setPointerCapture(e.pointerId) } catch { /* the pointer may be gone */ }
        view.style.userSelect = 'none'
        getSelection()?.removeAllRanges()
        part('.nav-pill')?.animate([{ scale: '1 1' }, { scale: `${TUCK_X} ${TUCK_Y}` }], { duration: TUCK, easing: 'ease-out', fill: 'forwards' })
      }
      e.preventDefault()
      const dt = e.timeStamp - lastT
      if (dt > 0) speed = (e.clientX - lastX) / dt
      lastX = e.clientX; lastT = e.timeStamp
      const here = order.indexOf(current.current), w = width()
      // The strip sits one width further against the reading direction for each screen along the bar.
      const next = here + (mx * (rtl() ? 1 : -1) > 0 ? 1 : -1)
      // Moving toward a screen that is not there gives way less and less, like a rubber band.
      dx = next < 0 || next >= swipeable ? mx / (1 + Math.abs(mx) / (w * .35)) * .5 : Math.max(-w, Math.min(w, mx))
      lift(start.base + dx)
      show(order.filter((_, i) => i === here || (i === next && next >= 0 && next < swipeable)))
      // The pill follows the strip: part way from this tab to the next by the share of the screen moved.
      const pill = part('.nav-pill'), from = start.box, to = next >= 0 && next < swipeable ? settledBox(order[next]) : null
      if (pill && from && to) {
        const share = Math.min(1, Math.abs(dx) / w)
        const shift = ((to.x + to.w / 2) - (from.x + from.w / 2)) * share
        pill.style.translate = `${shift}px 0`
        for (const selector of ['.nav-well', '.nav-hump']) { const f = part(selector); if (f) f.style.transform = `translateX(${shift}px)` }
      }
    }
    const up = (e: PointerEvent) => {
      if (!start || e.pointerId !== start.id) return
      const was = decided
      start = null
      if (was !== 'drag') return
      dragging.current = false
      view.style.userSelect = ''
      // Let the click that ends a drag do nothing.
      const swallow = (c: Event) => { c.stopPropagation(); c.preventDefault() }
      view.addEventListener('click', swallow, { capture: true, once: true })
      setTimeout(() => view.removeEventListener('click', swallow, { capture: true }), 0)
      const here = order.indexOf(current.current)
      // A quick flick or a long enough pull changes screen; the finger moving against the reading direction goes forward.
      const way = Math.abs(speed) > FLICK && Math.sign(speed) === Math.sign(dx) ? Math.sign(speed) : Math.abs(dx) > SWIPE ? Math.sign(dx) : 0
      const target = way === 0 ? here : here + (way * (rtl() ? 1 : -1) > 0 ? 1 : -1)
      if (target !== here && target >= 0 && target < swipeable) { tuckedByDrag.current = true; swipeTo.current(order[target]) }
      else travel(current.current, true)
    }
    // On a touch screen the browser claims a finger for scrolling as soon as it moves, on any screen that
    // scrolls (all but Play), and then cancels the drag. While a finger reads as sideways, its moves are kept
    // from the browser, so swiping is as easy from every screen; a mostly vertical finger still scrolls.
    let finger: { x: number; y: number } | null = null
    const touchStart = (e: TouchEvent) => { finger = e.touches.length === 1 ? { x: e.touches[0].clientX, y: e.touches[0].clientY } : null }
    const touchMove = (e: TouchEvent) => {
      if (!finger || e.touches.length !== 1 || !e.cancelable) return
      if (decided === 'drag') { e.preventDefault(); return }
      if (decided === 'scroll' || !start) return
      const mx = e.touches[0].clientX - finger.x, my = e.touches[0].clientY - finger.y
      if (Math.abs(mx) > 3 && Math.abs(mx) > Math.abs(my)) e.preventDefault()
    }
    view.addEventListener('pointerdown', down)
    view.addEventListener('pointermove', move, { passive: false })
    view.addEventListener('pointerup', up)
    view.addEventListener('pointercancel', up)
    view.addEventListener('touchstart', touchStart, { passive: true })
    view.addEventListener('touchmove', touchMove, { passive: false })
    return () => {
      view.removeEventListener('touchstart', touchStart)
      view.removeEventListener('touchmove', touchMove)
      view.removeEventListener('pointerdown', down)
      view.removeEventListener('pointermove', move)
      view.removeEventListener('pointerup', up)
      view.removeEventListener('pointercancel', up)
    }
  }

  return { navRef, viewportRef, stripRef, lit }
}
