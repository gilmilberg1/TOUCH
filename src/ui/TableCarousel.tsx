import { useEffect, useRef, useState, type ReactNode } from 'react'
import type * as T from 'three'
import { acquire, claim, drawing, release, unclaim, webglSupported, type Engine, type View } from './three/engine'
import { BACKDROPS } from './table3d/backdrops'
import { TableMiniature } from './TableMiniature'
import { reducedMotion } from './motion'

/** A full turn takes 15 seconds in focus; the tables at the sides turn at 40% of that. */
const TURN = 2 * Math.PI / 15000

/**
 * The rooms' tables in real 3D, endless both ways (the owner's approved prototype, 2.0.168). The table in focus
 * stands close to the player, its neighbours smaller and further back; behind them the focused table's room, softly
 * blurred. One table per swipe, two at most on a hard flick. A tap on a neighbour brings it to the middle; a tap on
 * the middle one opens it. Without WebGL the focused table's still picture stands in.
 */
export function TableCarousel({ tables, start, rtl, label, onOpen, children }: {
  tables: readonly string[]
  start: number
  rtl: boolean
  label: string
  onOpen: (table: string) => void
  children: (table: string, index: number) => ReactNode
}) {
  const N = tables.length
  const ring = useRef<HTMLDivElement>(null)
  const stage = useRef<HTMLDivElement>(null)
  const backs = useRef<(HTMLDivElement | null)[]>([])
  const [focus, setFocus] = useState(start)
  const [flat, setFlat] = useState(() => !webglSupported())
  const [shown, setShown] = useState(false)
  const motion = useRef({ pos: start, goal: start })
  const open = useRef(onOpen)
  open.current = onOpen
  const side = rtl ? 1 : -1

  useEffect(() => {
    const el = ring.current!, host = stage.current!
    const calm = reducedMotion()
    const m = motion.current
    const wrap = (d: number) => ((d + N / 2) % N + N) % N - N / 2
    let width = el.clientWidth || 390
    let seen = true, live = true, frame = 0, last = performance.now(), now = -1
    let gl: { engine: Engine; scene: T.Scene; cam: T.PerspectiveCamera; models: T.Group[] } | null = null
    let still: HTMLImageElement | null = null

    const size = () => {
      width = el.clientWidth || width
      if (!gl || !drawing(view)) return
      const h = Math.round(width * .66)
      gl.engine.renderer.setSize(width, h, false)
      gl.engine.canvas.style.height = h + 'px'
      gl.cam.aspect = width / h
      gl.cam.updateProjectionMatrix()
    }
    const draw = (dt: number) => {
      for (let i = 0; i < N; i++) {
        const d = wrap(i - m.pos), n = Math.abs(d), b = backs.current[i]
        if (b) { b.style.opacity = String(n < 1 ? 1 - n : 0); b.style.transform = `translate3d(${-d * side * width * .08}px,0,0)` }
        if (gl) {
          gl.engine.models.placeTable(gl.models[i], d, side)
          if (!calm) gl.models[i].rotation.y += dt * TURN * (1 - .6 * Math.min(n, 1))
        }
      }
      if (gl && drawing(view)) gl.engine.renderer.render(gl.scene, gl.cam)
      const at = ((Math.round(m.pos) % N) + N) % N
      if (at !== now) { now = at; setFocus(at) }
    }
    const view: View = {
      host,
      resume() { still?.remove(); still = null; size(); draw(0) },
      yield(engine) {
        if (!gl) return
        engine.renderer.render(gl.scene, gl.cam)
        still = document.createElement('img')
        still.className = 'three-still'
        still.alt = ''
        still.src = engine.canvas.toDataURL()
        host.appendChild(still)
      },
    }
    const loop = (t: number) => {
      frame = requestAnimationFrame(loop)
      const dt = Math.min(t - last, 50)
      last = t
      if (!seen || document.hidden) return
      if (!drag && m.pos !== m.goal) {
        const e = m.goal - m.pos
        m.pos = calm || Math.abs(e) < .0006 ? m.goal : m.pos + e * (1 - Math.exp(-dt / 110))
      }
      draw(dt)
    }

    // Dragging starts after 6 px and counts from there, so the tables do not jump.
    let drag: { x: number; p: number; lx: number; lt: number; v: number } | null = null
    let moved = false
    /** Where a tap without a drag landed (0 to 1 across the ring), handled on the click that follows it. */
    let tap: number | null = null
    const unit = () => width * .5
    const down = (e: PointerEvent) => {
      if (e.button) return
      moved = false
      drag = { x: e.clientX, p: m.pos, lx: e.clientX, lt: e.timeStamp, v: 0 }
    }
    const move = (e: PointerEvent) => {
      if (!drag) return
      let dx = e.clientX - drag.x
      if (!moved) {
        if (Math.abs(dx) <= 6) return
        moved = true
        drag.x = drag.lx = e.clientX
        dx = 0
      }
      const dt = Math.max(e.timeStamp - drag.lt, 1)
      drag.v = .6 * drag.v + .4 * side * (e.clientX - drag.lx) / dt / unit()
      drag.lx = e.clientX
      drag.lt = e.timeStamp
      m.pos = drag.p + side * dx / unit()
    }
    const end = (e: PointerEvent) => {
      if (!drag) return
      const d = drag, v = e.timeStamp - d.lt > 80 ? 0 : d.v, at = Math.round(d.p)
      drag = null
      if (!moved) {
        if (e.type !== 'pointerup') { m.goal = Math.round(m.pos); return }
        // The tap is acted on at its click. On a touch screen the browser sends that click after pointerup; a sheet
        // opened at pointerup would already be under the finger, and the click would land on its backdrop and close it.
        tap = (d.x - el.getBoundingClientRect().left) / width
        return
      }
      // A flick moves on by its speed, two tables at most.
      m.goal = Math.max(at - 2, Math.min(at + 2, Math.round(m.pos + v * 150)))
    }
    const click = () => {
      const r = tap
      tap = null
      if (r === null) return
      const step = r < .25 ? side : r > .75 ? -side : 0
      if (step) m.goal = Math.round(m.pos) + step
      else open.current(tables[((Math.round(m.pos) % N) + N) % N])
    }
    const key = (e: KeyboardEvent) => {
      const step = { ArrowLeft: side, ArrowRight: -side }[e.key]
      if (step) { e.preventDefault(); m.goal = Math.round(m.goal) + step }
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open.current(tables[((Math.round(m.goal) % N) + N) % N]) }
    }
    el.addEventListener('pointerdown', down)
    el.addEventListener('click', click)
    addEventListener('pointermove', move)
    addEventListener('pointerup', end)
    addEventListener('pointercancel', end)
    el.addEventListener('keydown', key)
    addEventListener('resize', size)
    const watch = new IntersectionObserver(([entry]) => { seen = entry.isIntersecting })
    watch.observe(el)
    draw(0)
    frame = requestAnimationFrame(loop)

    if (webglSupported()) acquire().then(engine => {
      if (!live) { release(); return }
      const { THREE, maker, models } = engine
      const scene = new THREE.Scene()
      const cam = new THREE.PerspectiveCamera(24, 1.5, .1, 60)
      models.addLights(THREE, scene)
      models.aimCamera(cam)
      const groups = tables.map((table, i) => { const g = maker.table(table); g.rotation.y = .5 + i; scene.add(g); return g })
      gl = { engine, scene, cam, models: groups }
      claim(view)
      // Everything reaches the graphics chip now, in one hidden frame, not in the middle of a swipe.
      groups.forEach((g, i) => { g.visible = true; g.position.set(i - (N - 1) / 2, 0, 0) })
      engine.renderer.render(scene, cam)
      draw(0)
      setShown(true)
    }).catch(() => { if (live) setFlat(true) })

    return () => {
      live = false
      cancelAnimationFrame(frame)
      el.removeEventListener('pointerdown', down)
      el.removeEventListener('click', click)
      removeEventListener('pointermove', move)
      removeEventListener('pointerup', end)
      removeEventListener('pointercancel', end)
      el.removeEventListener('keydown', key)
      removeEventListener('resize', size)
      watch.disconnect()
      if (gl) {
        unclaim(view)
        gl.models.forEach(g => gl!.engine.maker.release(g))
        gl = null
        release()
      }
    }
  }, [tables.join(), rtl])

  const table = tables[focus]
  return <div className="tables3d">
    <div ref={ring} className="tables3d-ring" data-no-swipe="" tabIndex={0} role="group" aria-roledescription="carousel" aria-label={label}
      data-focus={table}>
      {tables.map((t, i) => <div key={t} ref={el => { backs.current[i] = el }} className="tables3d-back" aria-hidden="true"
        style={{ backgroundImage: `url(${BACKDROPS[t]})` }} />)}
      <div ref={stage} className={'tables3d-stage' + (shown ? ' shown' : '')} />
      {flat && <span className="tables3d-flat"><TableMiniature table={table} /></span>}
    </div>
    <div className="tables3d-info" aria-live="polite">{children(table, focus)}</div>
    <div className="tables3d-dots" aria-hidden="true">{tables.map((t, i) => <i key={t} className={i === focus ? 'on' : undefined} />)}</div>
  </div>
}
