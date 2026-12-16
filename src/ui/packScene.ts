/**
 * The TOUCH pack case as a live 3D model (three.js), loaded only when a pack opens.
 * Everything is built in code: a rounded cream stitched-leather case with gold corner caps, a gold band, hasp and
 * round T seal, an embossed gold spade and TOUCH on the lid, and green quilted velvet inside with a square well.
 * The lid turns on its hinge, the camera straightens as it opens, and light, gold suits and sparkles rise from the well.
 */
import {
  AdditiveBlending, AmbientLight, BoxGeometry, CanvasTexture, Color, CylinderGeometry, DirectionalLight, DoubleSide,
  ExtrudeGeometry, Group, NeutralToneMapping, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, MeshStandardMaterial,
  Object3D, PerspectiveCamera, PlaneGeometry, PMREMGenerator, PointLight, Quaternion, RepeatWrapping, Scene, Shape, SRGBColorSpace,
  Sprite, SpriteMaterial, Vector3, WebGLRenderer, type BufferGeometry,
} from 'three'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'

export type ScenePhase = 'drop' | 'wait' | 'charge' | 'open' | 'end'
export interface PackScene {
  /** Settles once the shaders are compiled and the first frame is drawn. */
  ready: Promise<void>
  /** Moves the animation to a phase; skipped jumps straight to the open case at rest. */
  phase(next: ScenePhase, skipped?: boolean): void
  /** Where the well's light comes out, as fractions of the canvas, with the case open. */
  mouth(): { x: number; y: number }
  resize(): void
  dispose(): void
}

/** Case size in scene units: width, depth, corner radius, wall, base and lid height. */
const W = 2, D = 1.22, R = .17, T = .06, BASE = .4, LID = .3
const LID_OPEN = -1.66
const OPEN_VIEW = { elevation: .74, distance: 6.6, lift: 1.84, fov: 38 }
const WELL_W = .76, WELL_D = .56, WELL_Z = .12, WELL_DEPTH = .14

const ease = (t: number) => t < 0 ? 0 : t > 1 ? 1 : t * t * (3 - 2 * t)
const clamp = (t: number) => t < 0 ? 0 : t > 1 ? 1 : t
const backOut = (t: number) => { t = clamp(t); const s = 1.5; return 1 + (s + 1) * (t - 1) ** 3 + s * (t - 1) ** 2 }

function rounded(w: number, d: number, r: number, shape = new Shape()) {
  const x = -w / 2, y = -d / 2
  shape.moveTo(x + r, y)
  shape.lineTo(x + w - r, y); shape.quadraticCurveTo(x + w, y, x + w, y + r)
  shape.lineTo(x + w, y + d - r); shape.quadraticCurveTo(x + w, y + d, x + w - r, y + d)
  shape.lineTo(x + r, y + d); shape.quadraticCurveTo(x, y + d, x, y + d - r)
  shape.lineTo(x, y + r); shape.quadraticCurveTo(x, y, x + r, y)
  return shape
}
/** A rounded rectangle with a rounded hole: one wall of the case. */
function ring(w: number, d: number, r: number, wall: number) {
  const shape = rounded(w, d, r)
  shape.holes.push(rounded(w - 2 * wall, d - 2 * wall, Math.max(.01, r - wall)))
  return shape
}
/** Extrudes a plan shape upward by height, so x is width, y is up and z is depth (front is +z). */
function upright(shape: Shape, height: number, bevel = 0, segments = 10) {
  const geometry = new ExtrudeGeometry(shape, {
    depth: height - 2 * bevel, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel * .8, bevelSegments: 3, curveSegments: segments,
  })
  geometry.rotateX(-Math.PI / 2)
  geometry.translate(0, bevel, 0)
  return geometry
}
/** Cap faces get UVs spread over the whole plan, so a lid texture covers the top exactly. */
function planUVs(geometry: BufferGeometry, w: number, d: number) {
  const position = geometry.getAttribute('position'), uv = geometry.getAttribute('uv')
  for (let i = 0; i < position.count; i++) uv.setXY(i, position.getX(i) / w + .5, .5 - position.getZ(i) / d)
  uv.needsUpdate = true
}

function canvas(size: number, height = size) {
  const element = document.createElement('canvas')
  element.width = size; element.height = height
  return [element, element.getContext('2d')!] as const
}
/** A deterministic random, so every phone draws the same grain. */
function random(seed: number) { return () => (seed = (seed * 16807) % 2147483647) / 2147483647 }

/** Pebbled leather grain as a bump map. */
function leatherGrain() {
  const [element, g] = canvas(256)
  const next = random(7)
  g.fillStyle = '#808080'; g.fillRect(0, 0, 256, 256)
  for (let i = 0; i < 2600; i++) {
    const x = next() * 256, y = next() * 256, r = 1.2 + next() * 2.4, light = 110 + next() * 60
    g.fillStyle = `rgb(${light},${light},${light})`
    g.beginPath(); g.ellipse(x, y, r, r * (.7 + next() * .5), next() * 3, 0, Math.PI * 2); g.fill()
  }
  const texture = new CanvasTexture(element)
  texture.wrapS = texture.wrapT = RepeatWrapping
  texture.repeat.set(6, 6)
  return texture
}
/**
 * Emerald velvet: a soft sheen falling from the top left and a fine pile. With seams, it is the lid's quilting from
 * the reference: two wide diamonds with a gold stud where the stitched seams meet.
 */
function quilt(seams: boolean) {
  const [element, g] = canvas(512)
  const grad = g.createRadialGradient(190, 170, 30, 256, 256, 420)
  grad.addColorStop(0, '#1a5544'); grad.addColorStop(.55, '#103f31'); grad.addColorStop(1, '#072519')
  g.fillStyle = grad; g.fillRect(0, 0, 512, 512)
  const next = random(11)
  // The pile: tiny light and dark flecks, so the velvet never looks like flat paint.
  for (let i = 0; i < 14000; i++) { g.fillStyle = `rgba(${next() > .5 ? '200,255,230' : '0,20,10'},.045)`; g.fillRect(next() * 512, next() * 512, 1.4, 1.4) }
  if (seams) {
    // Seams run between the top and bottom edges and meet at (1/4, 1/2) and (3/4, 1/2).
    const lines: [number, number, number, number][] = []
    for (const c of [0, .5, 1]) { lines.push([c, 0, c + .5, 1], [c, 0, c - .5, 1]) }
    for (const [x1, y1, x2, y2] of lines) {
      g.setLineDash([]); g.lineWidth = 5; g.strokeStyle = 'rgba(4,30,22,.75)'
      g.beginPath(); g.moveTo(x1 * 512, y1 * 512); g.lineTo(x2 * 512, y2 * 512); g.stroke()
      g.setLineDash([9, 7]); g.lineWidth = 1.8; g.strokeStyle = '#c9a35f'
      g.beginPath(); g.moveTo(x1 * 512 + 1.5, y1 * 512); g.lineTo(x2 * 512 + 1.5, y2 * 512); g.stroke()
    }
    g.setLineDash([])
    for (const x of [128, 384]) {
      const stud = g.createRadialGradient(x - 3, 253, 1, x, 256, 10)
      stud.addColorStop(0, '#fff3c4'); stud.addColorStop(.5, '#d4a54e'); stud.addColorStop(1, '#5c3f12')
      g.fillStyle = stud; g.beginPath(); g.arc(x, 256, 9, 0, Math.PI * 2); g.fill()
    }
  }
  const texture = new CanvasTexture(element)
  texture.colorSpace = SRGBColorSpace
  return texture
}
const SPADE: Path2D = new Path2D('M50 4C50 4 8 38 8 60C8 76 22 84 34 80C40 78 44 74 46 70C45 82 40 90 32 96H68C60 90 55 82 54 70C56 74 60 78 66 80C78 84 92 76 92 60C92 38 50 4 50 4Z')
const SERIF = "'Instrument Serif', 'Times New Roman', serif"
/** The lid top: cream leather with a gold spade and TOUCH, plus a matching metal mask and emboss. */
function lidArt() {
  const width = 1024, height = Math.round(1024 * D / W)
  const draw = (ground: string, art: string, stitch: string | null) => {
    const [element, g] = canvas(width, height)
    g.fillStyle = ground; g.fillRect(0, 0, width, height)
    if (stitch) {
      g.strokeStyle = stitch; g.lineWidth = 3.2; g.setLineDash([13, 9]); g.lineCap = 'round'
      const inset = 34, r = 70
      g.beginPath(); g.roundRect(inset, inset, width - inset * 2, height - inset * 2, r); g.stroke(); g.setLineDash([])
    }
    g.fillStyle = art
    g.save(); g.translate(width / 2 - 80, height * .13); g.scale(1.6, 1.6); g.fill(SPADE); g.restore()
    g.font = `400 ${height * .25}px ${SERIF}`; g.textAlign = 'center'; g.textBaseline = 'alphabetic'
    g.save(); g.translate(width / 2, height * .78); g.scale(1.1, 1)
    if ('letterSpacing' in g) (g as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = '10px'
    g.fillText('TOUCH', 0, 0); g.lineWidth = 6; g.strokeStyle = art; g.strokeText('TOUCH', 0, 0); g.restore()
    const texture = new CanvasTexture(element)
    texture.anisotropy = 4
    return texture
  }
  const map = draw('#f1e8d6', '#d6ab5c', '#c9a45e')
  map.colorSpace = SRGBColorSpace
  const metal = draw('#000000', '#ffffff', null)
  const bump = draw('#000000', '#ffffff', '#3a3a3a')
  return { map, metal, bump }
}
/** The seal face: light gold with an engraved double ring, a raised spade and a T over it. */
function sealArt() {
  const [element, g] = canvas(256)
  g.fillStyle = '#ffffff'; g.fillRect(0, 0, 256, 256)
  g.strokeStyle = '#8a8a8a'; g.lineWidth = 6; g.beginPath(); g.arc(128, 128, 112, 0, Math.PI * 2); g.stroke()
  g.lineWidth = 2.5; g.beginPath(); g.arc(128, 128, 98, 0, Math.PI * 2); g.stroke()
  g.fillStyle = '#c8c8c8'
  g.save(); g.translate(128 - 60, 48); g.scale(1.2, 1.2); g.fill(SPADE); g.restore()
  g.fillStyle = '#ffffff'; g.strokeStyle = '#6a6a6a'; g.lineWidth = 4
  g.font = `400 150px ${SERIF}`; g.textAlign = 'center'; g.textBaseline = 'middle'
  g.strokeText('T', 128, 136); g.fillText('T', 128, 136)
  const texture = new CanvasTexture(element)
  texture.colorSpace = SRGBColorSpace
  texture.anisotropy = 4
  // The disc's cap is turned to face the front, so the art turns with it to stand upright.
  texture.center.set(.5, .5)
  texture.rotation = -Math.PI / 2
  return texture
}
/** A soft round glow, used for sparks, the core light and the floor shadow. */
function glow(inner: string, outer: string) {
  const [element, g] = canvas(128)
  const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64)
  grad.addColorStop(0, inner); grad.addColorStop(.35, outer); grad.addColorStop(1, 'rgba(0,0,0,0)')
  g.fillStyle = grad; g.fillRect(0, 0, 128, 128)
  const texture = new CanvasTexture(element)
  texture.colorSpace = SRGBColorSpace
  return texture
}
/** Soft beams of light rising from across the well's mouth, wide at the top and blurred like light in dust. */
function rays() {
  const [element, g] = canvas(256, 512)
  g.globalCompositeOperation = 'lighter'
  g.filter = 'blur(3px)'
  const next = random(9)
  for (let i = 0; i < 24; i++) {
    const from = 128 + (next() - .5) * 70, lean = (from - 128) * 2.6 + (next() - .5) * 150
    const half = 1.5 + next() * 4, spread = 5 + next() * 11, a = .12 + next() * .2
    const grad = g.createLinearGradient(0, 512, 0, 0)
    grad.addColorStop(0, `rgba(255,232,170,${Math.min(1, a * 2.8)})`); grad.addColorStop(.45, `rgba(240,188,84,${a * 1.5})`); grad.addColorStop(1, 'rgba(225,165,60,0)')
    g.fillStyle = grad; g.beginPath()
    g.moveTo(from - half, 512); g.lineTo(from + half, 512)
    g.lineTo(from + lean + spread, 0); g.lineTo(from + lean - spread, 0); g.closePath(); g.fill()
  }
  const texture = new CanvasTexture(element)
  texture.colorSpace = SRGBColorSpace
  return texture
}
/** Suit outlines in a 100 x 100 box, drawn as paths so they never depend on a font. */
const SUITS: Record<string, Path2D> = {
  spade: SPADE,
  heart: new Path2D('M50 92C50 92 6 62 6 34C6 18 18 8 31 8C40 8 47 13 50 21C53 13 60 8 69 8C82 8 94 18 94 34C94 62 50 92 50 92Z'),
  diamond: new Path2D('M50 6Q66 30 88 50Q66 70 50 94Q34 70 12 50Q34 30 50 6Z'),
  club: (() => {
    const path = new Path2D()
    for (const [x, y] of [[50, 27], [28, 55], [72, 55]]) { path.moveTo(x + 21, y); path.arc(x, y, 21, 0, Math.PI * 2) }
    path.moveTo(44, 46); path.lineTo(56, 46); path.lineTo(57, 70); path.quadraticCurveTo(60, 88, 70, 96); path.lineTo(30, 96)
    path.quadraticCurveTo(40, 88, 43, 70); path.closePath()
    return path
  })(),
}
/** A gold suit symbol with a little bevel, for the suits that float out of the well. */
function suitArt(suit: string) {
  const [element, g] = canvas(128)
  const grad = g.createLinearGradient(24, 14, 104, 114)
  grad.addColorStop(0, '#ffeab0'); grad.addColorStop(.4, '#e6bb66'); grad.addColorStop(1, '#a8752c')
  g.shadowColor = 'rgba(255,214,130,.55)'; g.shadowBlur = 6
  g.fillStyle = grad
  g.translate(14, 14); g.fill(SUITS[suit])
  const texture = new CanvasTexture(element)
  texture.colorSpace = SRGBColorSpace
  return texture
}

/** Builds the scene into the canvas. Throws if WebGL is not available; the caller then keeps the pictures. */
export function createPackScene(element: HTMLCanvasElement, startPhase: ScenePhase, startSkipped: boolean): PackScene {
  const renderer = new WebGLRenderer({ canvas: element, alpha: true, antialias: true, powerPreference: 'low-power' })
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1))
  renderer.outputColorSpace = SRGBColorSpace
  renderer.toneMapping = NeutralToneMapping
  renderer.toneMappingExposure = .82
  const scene = new Scene()
  const pmrem = new PMREMGenerator(renderer)
  const environment = pmrem.fromScene(new RoomEnvironment(), .04).texture
  scene.environment = environment
  scene.add(new AmbientLight(0xfff4e0, .18))
  const key = new DirectionalLight(0xfff1d6, 1.45)
  key.position.set(-3.5, 4, 2.2)
  scene.add(key)
  const fill = new DirectionalLight(0x9fd8ff, .35)
  fill.position.set(3, 2, -2)
  scene.add(fill)

  const disposables: { dispose(): void }[] = [pmrem, environment]
  const keep = <X extends { dispose(): void }>(x: X) => { disposables.push(x); return x }

  const grain = keep(leatherGrain())
  const leather = keep(new MeshStandardMaterial({ color: 0xe8d2a8, roughness: .7, metalness: 0, bumpMap: grain, bumpScale: 1.6, envMapIntensity: .32 }))
  const gold = keep(new MeshStandardMaterial({ color: 0xe2b965, roughness: .26, metalness: 1, envMapIntensity: 1.25 }))
  const goldBand = keep(new MeshStandardMaterial({ color: 0xe8c078, roughness: .2, metalness: 1, envMapIntensity: 1.3, emissive: new Color(0xffc861), emissiveIntensity: 0 }))
  const thread = keep(new MeshStandardMaterial({ color: 0xd5ad62, roughness: .55, metalness: .3 }))
  const quiltTexture = keep(quilt(true))
  const velvetTexture = keep(quilt(false))
  const velvet = keep(new MeshStandardMaterial({ color: 0xffffff, map: velvetTexture, roughness: .95, envMapIntensity: .05 }))
  const quilted = keep(new MeshStandardMaterial({ color: 0xffffff, map: quiltTexture, roughness: .95, envMapIntensity: .05, side: DoubleSide }))
  const art = lidArt(); [art.map, art.metal, art.bump].forEach(keep)
  const lidTop = keep(new MeshStandardMaterial({ map: art.map, metalnessMap: art.metal, metalness: 1, roughness: .45, bumpMap: art.bump, bumpScale: 3, envMapIntensity: .9 }))
  const sealTexture = keep(sealArt())
  const seal = keep(new MeshStandardMaterial({ color: 0xe2b965, map: sealTexture, roughness: .28, metalness: 1, bumpMap: sealTexture, bumpScale: 2, envMapIntensity: 1.25 }))
  const geometry = <G extends BufferGeometry>(g: G) => keep(g)

  // The case turns as one, so the drop, the shake and the straightening move everything together.
  const box = new Group()
  scene.add(box)

  // Base: leather walls, a leather floor, a velvet lining and a recessed square well in the velvet floor.
  const baseWall = new Mesh(geometry(upright(ring(W, D, R, T), BASE, .018)), [leather, leather])
  box.add(baseWall)
  const floor = new Mesh(geometry(upright(rounded(W - .02, D - .02, R - .01), .04, .01)), leather)
  box.add(floor)
  const lining = new Mesh(geometry(upright(ring(W - 2 * T + .004, D - 2 * T + .004, R - T, .022), BASE - .07)), velvet)
  lining.position.y = .05
  box.add(lining)
  const velvetFloor = rounded(W - 2 * T - .02, D - 2 * T - .02, R - T)
  const wellHole = new Shape()
  wellHole.moveTo(-WELL_W / 2, -WELL_Z - WELL_D / 2); wellHole.lineTo(WELL_W / 2, -WELL_Z - WELL_D / 2)
  wellHole.lineTo(WELL_W / 2, -WELL_Z + WELL_D / 2); wellHole.lineTo(-WELL_W / 2, -WELL_Z + WELL_D / 2); wellHole.closePath()
  velvetFloor.holes.push(wellHole)
  const shelf = new Mesh(geometry(upright(velvetFloor, .07, .03)), velvet)
  shelf.position.y = .04 + WELL_DEPTH
  // The velvet roll along the hinge, between the lid and the base.
  const roll = new Mesh(geometry(new CylinderGeometry(.075, .075, W - 2 * T - .02, 20)), velvet)
  roll.rotation.z = Math.PI / 2
  roll.position.set(0, BASE - .03, -D / 2 + T + .07)
  box.add(roll)
  box.add(shelf)
  const wellGeometry = geometry(new BoxGeometry(WELL_W, WELL_DEPTH + .02, WELL_D))
  const wellMaterial = keep(new MeshStandardMaterial({ color: 0x8a9a90, map: velvetTexture, roughness: .95, envMapIntensity: .05, side: 1 }))
  const well = new Mesh(wellGeometry, wellMaterial)
  well.position.set(0, .05 + WELL_DEPTH / 2 + .01, WELL_Z)
  box.add(well)
  const wellLight = new Mesh(geometry(new PlaneGeometry(WELL_W * 1.05, WELL_D * 1.25)), keep(new MeshBasicMaterial({ map: keep(glow('rgba(255,250,232,1)', 'rgba(255,206,120,.7)')), color: 0xffe6b0, transparent: true, opacity: 0, blending: AdditiveBlending, depthWrite: false })))
  wellLight.rotation.x = -Math.PI / 2
  wellLight.position.set(0, .08, WELL_Z - WELL_D * .12)
  box.add(wellLight)
  // The well's light falls on the velvet around it and on the lid's quilting.
  const glowLight = new PointLight(0xffb048, 0, 2.2, 2)
  glowLight.position.set(0, .3, WELL_Z)
  box.add(glowLight)

  // Gold corner caps on the base's lower corners.
  const corners: [number, number, number][] = [[W / 2 - R, D / 2 - R, 0], [-(W / 2 - R), D / 2 - R, -Math.PI / 2], [-(W / 2 - R), -(D / 2 - R), Math.PI], [W / 2 - R, -(D / 2 - R), Math.PI / 2]]
  const capGeometry = geometry(new CylinderGeometry(R + .022, R + .022, .085, 10, 1, false, 0, Math.PI / 2))
  const capTop = .085
  for (const [x, z, turn] of corners.slice(0, 2)) {
    const cap = new Mesh(capGeometry, gold)
    cap.position.set(x, capTop / 2 - .004, z); cap.rotation.y = turn
    box.add(cap)
  }

  // The round seal sits on the seam, fixed to the base.
  const disc = new Mesh(geometry(new CylinderGeometry(.17, .17, .06, 40)), [gold, seal, gold])
  disc.rotation.x = Math.PI / 2
  disc.position.set(0, BASE + .005, D / 2 + .045)
  box.add(disc)

  // Stitching: short thread dashes around the rims.
  const stitchGeometry = geometry(new BoxGeometry(.034, .007, .009))
  const stitchRows: { group: Object3D; w: number; d: number; r: number; y: number; flat?: boolean }[] = []
  const stitches = (parent: Object3D, w: number, d: number, r: number, y: number, flat = false) => stitchRows.push({ group: parent, w, d, r, y, flat })

  // Lid on its hinge at the back of the base.
  const hinge = new Group()
  hinge.position.set(0, BASE, -D / 2)
  box.add(hinge)
  const lid = new Group()
  lid.position.set(0, 0, D / 2)
  hinge.add(lid)
  const lidWall = new Mesh(geometry(upright(ring(W, D, R, T), LID - .05, .018)), leather)
  lid.add(lidWall)
  const lidTopGeometry = geometry(upright(rounded(W, D, R), .1, .048, 12))
  planUVs(lidTopGeometry, W, D)
  const top = new Mesh(lidTopGeometry, [lidTop, leather])
  top.position.y = LID - .1
  lid.add(top)
  const lidLining = new Mesh(geometry(upright(ring(W - 2 * T + .004, D - 2 * T + .004, R - T, .022), LID - .1)), velvet)
  lid.add(lidLining)
  const ceilingGeometry = geometry(new PlaneGeometry(W - 2 * T - .01, D - 2 * T - .01))
  const ceiling = new Mesh(ceilingGeometry, quilted)
  ceiling.rotation.x = Math.PI / 2
  ceiling.position.y = LID - .102
  lid.add(ceiling)
  // Thin gold piping along the base rim.
  const piping = new Mesh(geometry(upright(ring(W + .006, D + .006, R + .003, .012), .016)), gold)
  piping.position.y = BASE - .012
  box.add(piping)
  const band = new Mesh(geometry(upright(ring(W + .02, D + .02, R + .01, .04), .06)), goldBand)
  band.position.y = -.01
  lid.add(band)
  const hasp = new Mesh(geometry(new BoxGeometry(.17, .13, .028)), gold)
  hasp.position.set(0, .04, D / 2 + .018)
  lid.add(hasp)
  const haspLoop = new Mesh(geometry(new BoxGeometry(.09, .05, .03)), keep(new MeshStandardMaterial({ color: 0x3b2a12, roughness: .6 })))
  haspLoop.position.set(0, .03, D / 2 + .034)
  lid.add(haspLoop)
  for (const [x, z, turn] of corners.slice(0, 2)) {
    const cap = new Mesh(capGeometry, gold)
    cap.position.set(x, capTop / 2 - .01, z); cap.rotation.y = turn
    lid.add(cap)
  }
  stitches(box, W + .002, D + .002, R, BASE - .045)
  stitches(box, W + .002, D + .002, R, .14)
  stitches(lid, W + .002, D + .002, R, .07)
  // Small gold hinges on the back.
  for (const x of [-.55, .55]) {
    const knuckle = new Mesh(geometry(new CylinderGeometry(.03, .03, .2, 12)), gold)
    knuckle.rotation.z = Math.PI / 2
    knuckle.position.set(x, 0, -.02)
    hinge.add(knuckle)
  }

  // All stitches in one draw call.
  const dashes: Matrix4[] = [], lidDashes: Matrix4[] = []
  for (const row of stitchRows) {
    const path = rounded(row.w, row.d, row.r)
    const count = Math.round(path.getLength() / .062)
    const points = path.getSpacedPoints(count)
    for (let i = 0; i < count; i++) {
      const a = points[i], b = points[i + 1]
      const angle = Math.atan2(b.y - a.y, b.x - a.x)
      const matrix = new Matrix4().compose(new Vector3(a.x, row.y, -a.y), new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), angle), new Vector3(1, 1, 1))
      ;(row.group === lid ? lidDashes : dashes).push(matrix)
    }
  }
  function stitchMesh(list: Matrix4[], parent: Object3D) {
    const mesh = new InstancedMesh(stitchGeometry, thread, list.length)
    list.forEach((matrix, i) => mesh.setMatrixAt(i, matrix))
    parent.add(mesh)
  }

  // Soft shadow under the case.
  const shadowTexture = keep(glow('rgba(0,0,0,.75)', 'rgba(0,0,0,.45)'))
  const shadow = new Mesh(geometry(new PlaneGeometry(W * 1.5, D * 1.9)), keep(new MeshBasicMaterial({ map: shadowTexture, transparent: true, depthWrite: false })))
  shadow.rotation.x = -Math.PI / 2
  shadow.position.y = -.005
  scene.add(shadow)

  // Light from the seam while the case charges.
  const sparkTexture = keep(glow('rgba(255,252,236,1)', 'rgba(255,214,120,.7)'))
  const leak = new Sprite(keep(new SpriteMaterial({ map: sparkTexture, color: 0xffd98a, transparent: true, opacity: 0, blending: AdditiveBlending, depthWrite: false })))
  leak.position.set(0, BASE, D / 2 + .05)
  leak.scale.set(2.6, .5, 1)
  box.add(leak)

  // The burst: rays, a core and a flash over the well.
  const rayMaterial = keep(new SpriteMaterial({ map: keep(rays()), color: 0xffffff, transparent: true, opacity: 0, depthWrite: false }))
  const ray = new Sprite(rayMaterial)
  ray.center.set(.5, 0)
  ray.position.set(0, .06, WELL_Z)
  box.add(ray)
  const coreMaterial = keep(new SpriteMaterial({ map: sparkTexture, color: 0xffe0a0, transparent: true, opacity: 0, blending: AdditiveBlending, depthWrite: false }))
  const core = new Sprite(coreMaterial)
  core.position.set(0, .16, WELL_Z)
  box.add(core)

  // Particles: gold suits and sparks that rise out of the well.
  type Particle = { sprite: Sprite; born: number; life: number; vx: number; vy: number; vz: number; spin: number; size: number; suit: boolean }
  const suitTextures = Object.keys(SUITS).map(suit => keep(suitArt(suit)))
  const particles: Particle[] = []
  let nextSuit = 0
  const pool: Sprite[] = []
  const spawn = (suit: boolean, now: number) => {
    const sprite = pool.pop() ?? new Sprite(new SpriteMaterial({ transparent: true, blending: AdditiveBlending, depthWrite: false }))
    const material = sprite.material
    // Suits come in turn, so all four always show.
    material.map = suit ? suitTextures[nextSuit++ % 4] : sparkTexture
    material.blending = suit ? 1 : AdditiveBlending
    material.color.set(suit ? 0xffffff : 0xffcf70)
    material.needsUpdate = true
    sprite.position.set((Math.random() - .5) * WELL_W * (suit ? 1.6 : .8), suit ? .45 : .14, WELL_Z + (Math.random() - .5) * WELL_D * .5)
    box.add(sprite)
    // Suits drift up slowly and turn a little; sparks are small round motes of light, some larger and softer.
    particles.push({
      sprite, born: now, life: suit ? 2600 + Math.random() * 700 : 1400 + Math.random() * 1200,
      vx: (Math.random() - .5) * (suit ? .6 : 2.2), vy: suit ? .46 + Math.random() * .16 : .35 + Math.random() * .8, vz: suit ? -.3 - Math.random() * .2 : -.15 - Math.random() * .25,
      spin: (Math.random() - .5) * .7, size: suit ? .23 + Math.random() * .05 : .02 + Math.random() ** 3 * .06, suit,
    })
  }

  // Camera: from slightly left and above while closed, then straight on and higher once open.
  const camera = new PerspectiveCamera(26, 1, .1, 50)
  const target = new Vector3()
  const view = (k: number) => {
    // Open, the camera comes closer with a wider lens, so the front of the case looms and the lid recedes.
    const elevation = .47 + (OPEN_VIEW.elevation - .47) * k
    const distance = 9.3 + (OPEN_VIEW.distance - 9.3) * k
    const lift = .55 + (OPEN_VIEW.lift - .55) * k
    camera.fov = 26 + (OPEN_VIEW.fov - 26) * k
    camera.position.set(0, lift + Math.sin(elevation) * distance, Math.cos(elevation) * distance)
    target.set(0, lift - .05 * k, .02 + (-.04) * k)
    camera.lookAt(target)
    camera.updateProjectionMatrix()
  }
  const resize = () => {
    const width = element.clientWidth || 1, height = element.clientHeight || 1
    renderer.setSize(width, height, false)
    camera.aspect = width / height
    // Keep the case's width a fixed share of the stage whatever its size.
    camera.updateProjectionMatrix()
  }

  let current: ScenePhase = startPhase
  let since = performance.now()
  let skipped = startSkipped
  let lastSpawn = 0, lastSuit = 0
  let frame = 0
  let lastFrame = 0

  const tick = (now: number) => {
    frame = requestAnimationFrame(tick)
    // Idle moments run at about 30 frames a second, to spare weak phones.
    const busy = current === 'drop' || current === 'charge' || current === 'open' || particles.length > 0
    if (!busy && now - lastFrame < 32) return
    lastFrame = now
    const t = now - since
    let lidAngle = 0, k = 0, yaw = -.2, drop = 0, shake = 0, leakOpacity = 0, burst = 0, flash = 0
    if (current === 'drop') {
      const p = clamp(t / 550)
      drop = (1 - p) ** 2 * 3.2
      if (p > .78) drop = -Math.sin((p - .78) / .22 * Math.PI) * .04
    } else if (current === 'wait') {
      yaw = -.2 + Math.sin(t / 1400) * .015
    } else if (current === 'charge') {
      const p = clamp(t / 620)
      shake = p * p
      leakOpacity = p
      drop = -p * .05
    } else if (current === 'open' || current === 'end') {
      const p = current === 'end' || skipped ? 1 : t / 620
      lidAngle = LID_OPEN * backOut(p)
      k = ease(current === 'end' || skipped ? 1 : t / 760)
      yaw = -.2 * (1 - k)
      burst = current === 'open' ? ease(t / 260) : Math.max(0, 1 - t / 900) * .15 + .85
      flash = current === 'open' ? Math.max(0, 1 - t / 280) : 0
      if (current === 'open' && now - lastSpawn > 60) {
        lastSpawn = now
        spawn(false, now); spawn(false, now); spawn(false, now)
        if (now - lastSuit > 380) { lastSuit = now; spawn(true, now) }
      } else if (current === 'end' && now - lastSpawn > 150) {
        // A gentle trickle keeps the open case alive while the player looks at the prizes.
        lastSpawn = now
        spawn(false, now); spawn(false, now)
        if (now - lastSuit > 460) { lastSuit = now; spawn(true, now) }
      }
    }
    hinge.rotation.x = lidAngle
    box.rotation.y = yaw
    box.position.y = drop
    box.rotation.z = shake ? Math.sin(now / 18) * .018 * shake : 0
    box.rotation.x = shake ? Math.sin(now / 23) * .012 * shake : 0
    view(k)
    shadow.scale.setScalar(1 - Math.min(.4, drop * .15))
    ;(shadow.material as MeshBasicMaterial).opacity = 1 - Math.min(.7, drop * .3)
    goldBand.emissiveIntensity = leakOpacity * 1.4 + (current === 'wait' || current === 'drop' ? .22 + Math.sin(t / 500) * .1 : 0)
    leak.material.opacity = leakOpacity * .9
    rayMaterial.opacity = burst * .8
    ray.scale.set(2.5 + Math.sin(now / 420) * .05, 2.5 * (.6 + .4 * burst), 1)
    coreMaterial.opacity = Math.min(1, burst * .5 + flash)
    core.scale.setScalar(1.3 + flash * 1.8)
    ;(wellLight.material as MeshBasicMaterial).opacity = burst * .75
    glowLight.intensity = burst * 1.4 + flash * 2
    for (let i = particles.length - 1; i >= 0; i--) {
      const particle = particles[i]
      const age = (now - particle.born) / 1000, life = particle.life / 1000
      if (age > life) { box.remove(particle.sprite); pool.push(particle.sprite); particles.splice(i, 1); continue }
      const p = age / life
      particle.sprite.position.x += particle.vx * .016
      particle.sprite.position.y += particle.vy * .016 * (1 - p * .5)
      particle.sprite.position.z += particle.vz * .016
      particle.sprite.material.rotation = particle.spin * age
      particle.sprite.material.opacity = Math.min(1, p * 8) * (p > .75 ? (1 - p) / .25 : 1)
      const size = particle.size * (particle.suit ? .7 + .3 * Math.min(1, p * 4) : 1 + Math.sin(age * 9 + i) * .2)
      particle.sprite.scale.set(size, size, 1)
    }
    renderer.render(scene, camera)
  }

  stitchMesh(dashes, box)
  stitchMesh(lidDashes, lid)
  resize()
  // Shaders compile off the main thread where the browser allows, so the dialog stays responsive meanwhile.
  let stopped = false
  const ready = renderer.compileAsync(scene, camera).catch(() => {}).then(() => {
    if (stopped) return
    tick(performance.now())
  })

  return {
    ready,
    phase(next, skip = false) {
      if (next === current && skip === skipped) return
      current = next; skipped = skip; since = performance.now()
    },
    mouth() {
      // Project the well's centre with the case open and the camera straightened.
      const saved = { yaw: box.rotation.y, y: box.position.y }
      box.rotation.set(0, 0, 0); box.position.y = 0; view(1)
      box.updateMatrixWorld(true)
      const point = new Vector3(0, .12, WELL_Z).applyMatrix4(box.matrixWorld).project(camera)
      box.rotation.y = saved.yaw; box.position.y = saved.y
      return { x: (point.x + 1) / 2, y: (1 - point.y) / 2 }
    },
    resize,
    dispose() {
      stopped = true
      cancelAnimationFrame(frame)
      for (const particle of particles) box.remove(particle.sprite)
      ;[...pool, ...particles.map(p => p.sprite)].forEach(sprite => sprite.material.dispose())
      disposables.forEach(item => item.dispose())
      renderer.dispose()
    },
  }
}
