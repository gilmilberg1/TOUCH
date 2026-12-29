import type * as T from 'three'
import type { Textures } from './tableModels'

/**
 * One WebGL renderer for the whole page, shared by the tables carousel and the table sheets (a phone allows only a
 * few contexts, and each costs memory). three.js and the table textures load only when a 3D table is first shown,
 * so the game's first load does not grow. When nothing uses the renderer any more it is disposed.
 *
 * The renderer draws into one canvas. A view claims it, and the canvas moves into that view's box; a view that
 * claims it later (a sheet over the carousel) takes it until it lets go, and the earlier view gets it back. A view
 * that loses the canvas keeps a still picture of its last frame, so the page behind a sheet does not go empty.
 */
const urls = import.meta.glob('../table3d/*.webp', { eager: true, import: 'default' }) as Record<string, string>

export type Engine = {
  THREE: typeof import('three')
  renderer: T.WebGLRenderer
  canvas: HTMLCanvasElement
  maker: ReturnType<typeof import('./tableModels').tableMaker>
  models: typeof import('./tableModels')
}

/** A view that draws with the shared renderer. */
export type View = {
  /** Where the canvas goes while this view has it. */
  host: HTMLElement
  /** Called when the canvas arrives (sizes it and draws a frame). */
  resume(engine: Engine): void
  /** Called just before another view takes the canvas: keep a picture of the last frame. */
  yield(engine: Engine): void
}

let loading: Promise<Engine> | null = null
let engine: Engine | null = null
let users = 0
let idle = 0
const views: View[] = []

/** Whether this browser can draw WebGL at all; checked once, without keeping a context. */
let support: boolean | undefined
export function webglSupported() {
  if (support !== undefined) return support
  try {
    const canvas = document.createElement('canvas')
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl')
    support = !!gl
    ;(gl as WebGLRenderingContext | null)?.getExtension('WEBGL_lose_context')?.loseContext()
  } catch { support = false }
  return support
}

async function load(): Promise<Engine> {
  if (!webglSupported()) throw new Error('No WebGL')
  const [THREE, models] = await Promise.all([import('three'), import('./tableModels')])
  const canvas = document.createElement('canvas')
  canvas.className = 'three-canvas'
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'low-power' })
  renderer.outputEncoding = THREE.sRGBEncoding
  renderer.setClearColor(0, 0)
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2))
  const loader = new THREE.TextureLoader()
  const entries = await Promise.all(models.TEXTURE_NAMES.map(async name => {
    const texture = await loader.loadAsync(urls[`../table3d/${name}.webp`])
    texture.encoding = THREE.sRGBEncoding
    texture.anisotropy = 4
    return [name, texture] as const
  }))
  const textures = Object.fromEntries(entries) as Textures
  const maker = models.tableMaker(THREE, textures)
  const made: Engine = { THREE, renderer, canvas, maker, models }
  const free = maker.dispose
  maker.dispose = () => { free(); Object.values(textures).forEach(t => t.dispose()) }
  return made
}

/** Starts using the shared renderer; every call must be matched by one `release`. */
export async function acquire(): Promise<Engine> {
  users++
  clearTimeout(idle)
  if (engine) return engine
  loading ??= load().then(made => { engine = made; return made }, error => { loading = null; throw error })
  try {
    return await loading
  } catch (error) {
    users--
    throw error
  }
}

/** Stops using the renderer; when nobody uses it for a few seconds, it and its context are freed. */
export function release() {
  users = Math.max(0, users - 1)
  if (users) return
  clearTimeout(idle)
  idle = window.setTimeout(() => {
    if (users || !engine) return
    engine.maker.dispose()
    engine.renderer.dispose()
    engine.renderer.forceContextLoss()
    engine.canvas.remove()
    engine = null
    loading = null
  }, 3000)
}

/** Gives the canvas to a view; the view that had it keeps a picture of its last frame. */
export function claim(view: View) {
  if (!engine) return
  const top = views[views.length - 1]
  if (top === view) return
  if (top) top.yield(engine)
  const at = views.indexOf(view)
  if (at >= 0) views.splice(at, 1)
  views.push(view)
  view.host.appendChild(engine.canvas)
  view.resume(engine)
}

/** Lets go of the canvas; the view that had it before gets it back. */
export function unclaim(view: View) {
  const at = views.indexOf(view)
  if (at < 0) return
  const wasTop = at === views.length - 1
  views.splice(at, 1)
  if (!engine) return
  if (wasTop) {
    engine.canvas.remove()
    const back = views[views.length - 1]
    if (back) { back.host.appendChild(engine.canvas); back.resume(engine) }
  }
}

/** Whether this view is the one drawing now. */
export const drawing = (view: View) => views[views.length - 1] === view

/** Test hook: how many renderers are alive (0 or 1). */
export const liveRenderers = () => (engine ? 1 : 0)
