import type * as T from 'three'

/**
 * The six rooms' tables in 3D, built from code: the same shapes as scripts/store/render-tables.py, light enough for
 * a phone (the owner's approved prototype, store review 2.0.168). three.js is passed in, so this module adds nothing
 * to the game's first load.
 */
type Three = typeof import('three')
type Shape = 'round' | 'rounded' | 'rect'
type Spec = {
  shape: Shape; rail: 'padded' | 'flat' | 'slab'; rim: Metal; leg: Metal; legs: 'center' | 'turned' | 'pedestal'
  line?: 'gold' | 'silver'; stripe?: 1; badge?: 1; foot?: 'gold'
}
type Metal = 'wood' | 'oak' | 'ebony' | 'navy' | 'black' | 'white' | 'gold' | 'silver'

const TOP = 0.92, RAIL = 0.17
const SPEC: Record<string, Spec> = {
  club: { shape: 'round', rail: 'padded', rim: 'wood', leg: 'wood', legs: 'center' },
  velvet: { shape: 'round', rail: 'padded', rim: 'wood', leg: 'ebony', legs: 'center' },
  home: { shape: 'rounded', rail: 'flat', rim: 'oak', leg: 'oak', legs: 'turned', line: 'gold', badge: 1 },
  vacation: { shape: 'rounded', rail: 'padded', rim: 'navy', leg: 'white', legs: 'turned', line: 'silver', badge: 1 },
  marble: { shape: 'rounded', rail: 'flat', rim: 'black', leg: 'black', legs: 'pedestal', line: 'gold', stripe: 1, badge: 1, foot: 'gold' },
  photo: { shape: 'rect', rail: 'slab', rim: 'wood', leg: 'wood', legs: 'pedestal' },
}
/** The six rooms in carousel order. */
export const ROOM_TABLES = ['home', 'club', 'vacation', 'photo', 'marble', 'velvet'] as const
/** The textures the tables need, cut from the rooms by scripts/store/table3d-textures.py. */
export const TEXTURE_NAMES = ['wood', 'oak', 'top-home', 'top-club', 'top-vacation', 'top-photo', 'top-marble', 'top-velvet',
  'badge-home', 'badge-vacation', 'badge-marble'] as const
export type Textures = Record<(typeof TEXTURE_NAMES)[number], T.Texture>

type Point = [number, number]

/** Returns a builder for one table, sharing the studio light, materials and shadow between all the tables it makes. */
export function tableMaker(THREE: Three, tex: Textures) {
  // A small studio for reflections: a dark room with three soft lamps.
  const N = 64, faces: T.DataTexture[] = []
  for (let f = 0; f < 6; f++) {
    const d = new Uint8Array(N * N * 4)
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const a = (x + .5) / N * 2 - 1, b = (y + .5) / N * 2 - 1
      const v = [[1, -b, -a], [-1, -b, a], [a, 1, b], [a, -1, -b], [a, -b, 1], [-a, -b, -1]][f], l = Math.hypot(...v)
      const [X, Y, Z] = v.map(q => q / l)
      const lamp = (lx: number, ly: number, lz: number, w: number, p: number) => {
        const m = Math.hypot(lx, ly, lz), c = (X * lx + Y * ly + Z * lz) / m
        return p * Math.max(0, Math.min(1, (c - w) / (1 - w) * 2.2))
      }
      const g = 16 + 20 * Math.max(0, Y) + lamp(-.7, .9, .7, .86, 235) + lamp(.9, .7, .3, .9, 170) + lamp(.2, .5, -1, .9, 150), i = (y * N + x) * 4
      const q = Math.pow(Math.min(1, g / 255), 1.9) * 255
      d[i] = q; d[i + 1] = q * .96; d[i + 2] = q * .86; d[i + 3] = 255
    }
    const t = new THREE.DataTexture(d, N, N); t.needsUpdate = true; faces.push(t)
  }
  const env = new THREE.CubeTexture(faces as unknown as HTMLImageElement[])
  env.magFilter = THREE.LinearFilter; env.minFilter = THREE.LinearFilter; env.generateMipmaps = false; env.needsUpdate = true
  const lin = (c: number) => new THREE.Color(c).convertSRGBToLinear()
  const phong = (color: number, spec: number, shine: number, refl: number, map?: T.Texture) => new THREE.MeshPhongMaterial({
    color: lin(color), specular: lin(spec), shininess: shine, envMap: refl ? env : null, reflectivity: refl,
    combine: THREE.AddOperation, map: map || null,
  })
  const wrapT = (t: T.Texture) => { t.wrapS = t.wrapT = THREE.MirroredRepeatWrapping; return t }
  const M: Record<Metal, T.MeshPhongMaterial> = {
    wood: phong(0xffffff, 0x8a5a40, 60, .4, wrapT(tex.wood)), oak: phong(0xffffff, 0x4a3422, 30, .15, wrapT(tex.oak)),
    ebony: phong(0x1c1512, 0x777777, 70, .5), navy: phong(0x27457c, 0x59647a, 34, .32), black: phong(0x0e0e10, 0x888888, 90, .34),
    white: phong(0xece7dd, 0x777777, 50, .16), gold: phong(0xc58a35, 0xffe0a0, 70, .75), silver: phong(0xb9bec8, 0xffffff, 70, .6),
  }
  M.gold.side = M.silver.side = THREE.DoubleSide
  const outline = (shape: Shape, L: number, W: number, inset: number) => {
    const a = L / 2 - inset, b = W / 2 - inset, r = Math.max({ round: W / 2, rounded: W * .36, rect: .07 }[shape] - inset, .004)
    const n = shape === 'round' ? 16 : 12, p: Point[] = []
    for (const [cx, cy, s] of [[a - r, b - r, 0], [-a + r, b - r, 90], [-a + r, -b + r, 180], [a - r, -b + r, 270]])
      for (let i = 0; i < n + (shape === 'round' ? 0 : 1); i++) { const t = (s + 90 * i / n) * Math.PI / 180; p.push([cx + r * Math.cos(t), cy + r * Math.sin(t)]) }
    return p
  }
  /** A solid band around the table: a profile of [inset, height] swept along the outline. */
  const sweep = (shape: Shape, L: number, W: number, prof: Point[], mat: T.Material, tile = 1.1) => {
    const pos: number[] = [], uv: number[] = [], idx: number[] = []
    let v = 0, m = 0
    prof.forEach(([ins, h], k) => {
      const o = outline(shape, L, W, ins); m = o.length + 1
      if (k) v += Math.hypot(ins - prof[k - 1][0], h - prof[k - 1][1])
      const base = outline(shape, L, W, 0)
      let u = 0
      for (let i = 0; i < m; i++) {
        const [x, y] = o[i % o.length], b = base[i % base.length], c = base[(i + base.length - 1) % base.length]
        if (i) u += Math.hypot(b[0] - c[0], b[1] - c[1])
        pos.push(x, h, -y); uv.push(u * tile, v * tile)
      }
      if (k) for (let i = 0; i < m - 1; i++) { const a = (k - 1) * m + i, b = k * m + i; idx.push(a, a + 1, b, b, a + 1, b + 1) }
    })
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
    g.setIndex(idx); g.computeVertexNormals()
    const nn = g.attributes.normal as T.BufferAttribute // close the seam
    for (let k = 0; k < prof.length; k++) {
      const a = k * m, b = a + m - 1, x = nn.getX(a) + nn.getX(b), y = nn.getY(a) + nn.getY(b), z = nn.getZ(a) + nn.getZ(b), l = Math.hypot(x, y, z) || 1
      nn.setXYZ(a, x / l, y / l, z / l); nn.setXYZ(b, x / l, y / l, z / l)
    }
    return new THREE.Mesh(g, mat)
  }
  const face = (shape: Shape, L: number, W: number, inset: number, h: number, mat: T.Material) => {
    const o = outline(shape, L, W, inset), a = L / 2 - inset, b = W / 2 - inset
    const pos = [0, h, 0], uv = [.5, .5], nor = [0, 1, 0], idx: number[] = []
    o.forEach(([x, y], i) => { pos.push(x, h, -y); uv.push((x / a + 1) / 2, (y / b + 1) / 2); nor.push(0, 1, 0); idx.push(0, i + 1, (i + 1) % o.length + 1) })
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
    g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(idx)
    return new THREE.Mesh(g, mat)
  }
  const arc = (i0: number, i1: number, h0: number, up: number, n: number): Point[] => Array.from({ length: n + 1 }, (_, k) => {
    const t = Math.PI * k / n; return [(i0 + i1) / 2 - (i1 - i0) / 2 * Math.cos(t), h0 + up * Math.sin(t)]
  })
  const lathe = (p: Point[], mat: T.Material, x = 0, z = 0) => {
    const m = new THREE.Mesh(new THREE.LatheGeometry(new THREE.SplineCurve(p.map(q => new THREE.Vector2(q[0], q[1]))).getPoints(p.length * 3), 24), mat)
    m.position.set(x, 0, z); return m
  }
  const box = (w: number, h: number, d: number, x: number, y: number, z: number, mat: T.Material) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); return m
  }
  // A soft round shadow under each table.
  const blob = (() => {
    const n = 64, d = new Uint8Array(n * n * 4)
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const r = Math.min(1, Math.hypot(x - 31.5, y - 31.5) / 31.5), q = 1 - r
      d.set([0, 3, 2, 250 * Math.pow(q * q * (3 - 2 * q), .7)], (y * n + x) * 4)
    }
    const t = new THREE.DataTexture(d, n, n); t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearFilter; t.needsUpdate = true; return t
  })()
  const shadowMat = new THREE.MeshBasicMaterial({ map: blob, transparent: true, depthWrite: false })
  const shared = new Set<T.Material | T.Texture>([...Object.values(M), env, ...faces, blob, shadowMat])

  function table(key: string) {
    const s = SPEC[key], round = s.shape === 'round', L = round ? 1.98 : 2.6, W = round ? 1.98 : 1.3, g = new THREE.Group(), T = TOP
    const hard = key === 'marble' || key === 'photo', t = tex[('top-' + key) as keyof Textures]
    const felt = new THREE.MeshPhongMaterial({
      map: t, color: 0xffffff, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: hard ? .35 : .5, specular: lin(hard ? 0x555555 : 0),
      shininess: 70, envMap: hard ? env : null, reflectivity: hard ? .14 : 0, combine: THREE.AddOperation,
    })
    const rim = M[s.rim], leg = M[s.leg], add = (...m: T.Object3D[]) => g.add(...m)
    if (s.rail === 'padded') {
      add(sweep(s.shape, L, W, [[.3, T - .13], [.05, T - .13], [.03, T - .12], [.025, T - .03]], rim))
      add(sweep(s.shape, L, W, [[.03, T - .035], ...arc(-.012, RAIL + .012, T - .005, .075, 12)], rim))
      add(face(s.shape, L, W, RAIL - .01, T, felt))
    } else if (s.rail === 'flat') {
      add(sweep(s.shape, L, W, [[.3, T - .13], [.05, T - .13], [.03, T - .115], [.03, T - .03], [.004, T - .02], [0, T - .01], [0, T + .008],
        [.004, T + .016], [.014, T + .02], [RAIL * .75, T + .02]], rim))
      add(face(s.shape, L, W, RAIL * .75, T + .0205, felt))
    } else {
      add(sweep(s.shape, L, W, [[.3, T - .13], [.05, T - .13], [.03, T - .12], [.03, T - .06], [.008, T - .058], [0, T - .048], [0, T + .004],
        [.006, T + .015], [.018, T + .02], [.03, T + .0205]], rim))
      add(face(s.shape, L, W, .03, T + .0205, felt))
    }
    if (s.line) { const i = s.rail === 'padded' ? RAIL + .07 : RAIL * .75 + .06; add(sweep(s.shape, L, W, [[i, T + .024], [i + .014, T + .024]], M[s.line])) }
    if (s.stripe) add(sweep(s.shape, L, W, [[-.003, T - .012], [-.003, T + .003]], M.gold), sweep(s.shape, L, W, [[.026, T - .1], [.026, T - .088]], M.gold))
    if (s.badge) for (const q of [1, -1]) {
      const b = new THREE.Mesh(new THREE.PlaneGeometry(.2, .172), new THREE.MeshPhongMaterial({ map: tex[('badge-' + key) as keyof Textures], specular: 0x222222 }))
      b.position.set(0, T - .055, q * (W / 2 + .003)); if (q < 0) b.rotation.y = Math.PI; add(b)
    }
    const k = T / .78
    if (s.legs === 'center') {
      add(lathe([[.2, .17], [.25, .2], [.25, .25], [.17, .29], [.13, .35], [.2, .45], [.245, .53], [.21, .62], [.125, .68], [.12, .7], [.2, .73], [.34, T - .12]], leg))
      for (const [r, h] of [[.15, .325], [.142, .69]]) { const m = new THREE.Mesh(new THREE.TorusGeometry(r, .014, 8, 28), M.gold); m.rotation.x = Math.PI / 2; m.position.y = h; add(m) }
      for (let i = 0; i < 4; i++) {
        const a = Math.PI / 4 + i * Math.PI / 2, c = Math.cos(a), z = Math.sin(a), v = (d: number, h: number) => new THREE.Vector3(d * c, h, d * z)
        const ball = new THREE.Mesh(new THREE.SphereGeometry(.078, 18, 12), M.gold); ball.position.copy(v(.69, .078))
        add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([v(.1, .29), v(.36, .235), v(.55, .13), v(.68, .08)]), 14, .056, 10), leg), ball)
      }
    } else if (s.legs === 'turned') {
      const p: Point[] = ([[.05, 0], [.06, .03], [.06, .07], [.045, .09], [.04, .16], [.055, .2], [.04, .24], [.035, .4], [.05, .47], [.06, .52], [.045, .56],
        [.05, .6], [.06, .62]] as Point[]).map(([r, h]) => [r * 1.3, h * k])
      p.push([.075, T - .12])
      for (const x of [-1, 1]) { for (const z of [-1, 1]) add(lathe(p, leg, x * (L / 2 - .38), z * (W / 2 - .2))); add(box(.05, .05, W - .4, x * (L / 2 - .38), .24, 0, leg)) }
      add(box(L - .76, .05, .05, 0, .24, 0, leg))
    } else {
      const p: Point[] = ([[.16, .12], [.18, .16], [.16, .2], [.12, .24], [.16, .34], [.19, .44], [.17, .52], [.1, .58], [.09, .62], [.13, .64]] as Point[])
        .map(([r, h]) => [r, h * k])
      p.push([.14, T - .12])
      for (const x of [-.72, .72]) {
        add(lathe(p, leg, x), box(.15, .1, W * .82, x, .09, 0, leg))
        for (const z of [-1, 1]) add(box(.19, .08, .17, x, .04, z * W * .4, s.foot ? M[s.foot] : leg))
      }
      add(box(1.44, .08, .08, 0, .32, 0, leg))
    }
    const sh = new THREE.Mesh(new THREE.PlaneGeometry(L * 1.22, W * (round ? 1.22 : 1.7)), shadowMat)
    sh.rotation.x = -Math.PI / 2; sh.position.y = .004; sh.renderOrder = -1; g.add(sh)
    return g
  }
  /** Frees a table's own geometry and materials; the shared ones stay for the next table. */
  function release(group: T.Object3D) {
    group.traverse(o => {
      const mesh = o as T.Mesh
      if (!mesh.isMesh) return
      mesh.geometry.dispose()
      const mat = mesh.material as T.Material
      if (!shared.has(mat)) mat.dispose()
    })
  }
  /** Frees everything the maker shares. */
  function dispose() { shared.forEach(x => x.dispose()) }
  return { table, release, dispose }
}

/** The studio light: a warm key from the upper left, a cool fill and a warm back light. */
export function addLights(THREE: Three, scene: T.Scene) {
  scene.add(new THREE.HemisphereLight(0xfff4e2, 0x24352e, .7))
  const light = (c: number, i: number, x: number, y: number, z: number) => { const l = new THREE.DirectionalLight(c, i); l.position.set(x, y, z); scene.add(l) }
  light(0xffeed2, 1.05, -3, 5, 4); light(0xdfe8ff, .25, 4, 2.5, 3); light(0xffe2b8, .35, 1, 3, -5)
}

/** Looks at the table in focus from the front, a little above. */
export function aimCamera(c: T.PerspectiveCamera) { c.position.set(0, 3.15, 9.2); c.lookAt(0, .5, 0) }

/**
 * Where a table stands in the carousel: d = 0 is in focus, close to the player; its neighbours wait further back at
 * the sides. `side` is 1 in right-to-left languages (the next table waits on the left) and -1 in left-to-right ones.
 */
export function placeTable(t: T.Object3D, d: number, side = 1) {
  const n = Math.abs(d), k = Math.min(n, 1), e = k * k * (3 - 2 * k), s = Math.sign(d) * side
  t.visible = n < 1.8
  t.position.set(-s * (e * 2.35 + Math.max(n - 1, 0) * 2.2), 0, 1.55 - 4.6 * e)
}
