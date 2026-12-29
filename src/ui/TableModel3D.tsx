import { useEffect, useRef, useState } from 'react'
import type * as T from 'three'
import { acquire, claim, drawing, release, unclaim, webglSupported, type Engine, type View } from './three/engine'
import { TableMiniature } from './TableMiniature'
import { reducedMotion } from './motion'

/** One slow turn in 15 seconds, as in the carousel. */
const TURN = 2 * Math.PI / 15000

/**
 * A room's table in real 3D, turning slowly and without end, for the item sheets and the pack opening. It shares the
 * page's one renderer with the carousel (2.0.168, replacing the heavy turntable picture sheets). Until the 3D is
 * ready, and where WebGL is missing, the table's still picture stands in.
 */
export function TableModel3D({ table }: { table: string }) {
  const host = useRef<HTMLSpanElement>(null)
  const [shown, setShown] = useState(false)

  useEffect(() => {
    if (!webglSupported()) return
    const el = host.current!
    const calm = reducedMotion()
    let live = true, frame = 0, last = performance.now(), seen = true
    let gl: { engine: Engine; scene: T.Scene; cam: T.PerspectiveCamera; model: T.Group } | null = null
    let still: HTMLImageElement | null = null
    const size = () => {
      if (!gl || !drawing(view)) return
      const w = Math.max(1, el.clientWidth), h = Math.max(1, el.clientHeight)
      gl.engine.renderer.setSize(w, h, false)
      gl.engine.canvas.style.height = h + 'px'
      gl.cam.aspect = w / h
      gl.cam.updateProjectionMatrix()
    }
    const render = () => { if (gl && drawing(view)) gl.engine.renderer.render(gl.scene, gl.cam) }
    const view: View = {
      host: el,
      resume() { still?.remove(); still = null; size(); render() },
      yield(engine) {
        if (!gl) return
        engine.renderer.render(gl.scene, gl.cam)
        still = document.createElement('img')
        still.className = 'three-still'
        still.alt = ''
        still.src = engine.canvas.toDataURL()
        el.appendChild(still)
      },
    }
    const loop = (t: number) => {
      frame = requestAnimationFrame(loop)
      const dt = Math.min(t - last, 50)
      last = t
      if (!gl || !seen || document.hidden) return
      if (!calm) gl.model.rotation.y += dt * TURN
      render()
    }
    const watch = new IntersectionObserver(([entry]) => { seen = entry.isIntersecting })
    watch.observe(el)
    const resize = new ResizeObserver(() => { size(); render() })
    resize.observe(el)
    acquire().then(engine => {
      if (!live) { release(); return }
      const { THREE, maker, models } = engine
      const scene = new THREE.Scene()
      const cam = new THREE.PerspectiveCamera(24, 1.5, .1, 60)
      models.addLights(THREE, scene)
      models.aimCamera(cam)
      const model = maker.table(table)
      model.rotation.y = .5
      // Closer than in the carousel: on a sheet the table is alone and fills its box.
      model.position.set(0, .3, 2.3)
      scene.add(model)
      gl = { engine, scene, cam, model }
      claim(view)
      setShown(true)
      frame = requestAnimationFrame(loop)
    }).catch(() => undefined)
    return () => {
      live = false
      cancelAnimationFrame(frame)
      watch.disconnect()
      resize.disconnect()
      if (gl) {
        unclaim(view)
        gl.engine.maker.release(gl.model)
        gl = null
        release()
      }
    }
  }, [table])

  return <span className={'model-3d' + (shown ? ' shown' : '')} data-color={table}>
    {!shown && <TableMiniature table={table} />}
    <span ref={host} className="model-3d-stage" aria-hidden="true" />
  </span>
}
