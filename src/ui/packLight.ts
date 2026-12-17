/**
 * The light of the TOUCH gift box, drawn in code over the owner's box pictures: soft champagne beams fanning up
 * from the centre well, a bright core, warm light on the velvet, and gold suits (a crown too in the championship box, and now and then a red or black suit) and glowing motes that keep rising
 * out of the well in a widening arc for as long as the box stays open.
 */

/** Classic suit outlines in a 100 x 100 box. */
const SPADE = 'M50 4C50 4 8 38 8 60C8 76 22 84 34 80C40 78 44 74 46 70C45 82 40 90 32 96H68C60 90 55 82 54 70C56 74 60 78 66 80C78 84 92 76 92 60C92 38 50 4 50 4Z'
const HEART = 'M50 92C50 92 6 62 6 34C6 18 18 8 31 8C40 8 47 13 50 21C53 13 60 8 69 8C82 8 94 18 94 34C94 62 50 92 50 92Z'
const DIAMOND = 'M50 6Q66 30 88 50Q66 70 50 94Q34 70 12 50Q34 30 50 6Z'
function club() {
  const path = new Path2D()
  for (const [x, y] of [[50, 27], [28, 55], [72, 55]]) { path.moveTo(x + 21, y); path.arc(x, y, 21, 0, Math.PI * 2) }
  path.moveTo(44, 46); path.lineTo(56, 46); path.lineTo(57, 70); path.quadraticCurveTo(60, 88, 70, 96); path.lineTo(30, 96)
  path.quadraticCurveTo(40, 88, 43, 70); path.closePath()
  return path
}

/** A crown: three points ending in round jewels over a band. No cross on top. */
function crown() {
  const path = new Path2D('M14 76L8 34L31 54L50 24L69 54L92 34L86 76Z')
  path.moveTo(14, 80); path.lineTo(86, 80); path.lineTo(86, 92); path.lineTo(14, 92); path.closePath()
  for (const [x, y, r] of [[8, 30, 7], [50, 18, 8], [92, 30, 7]]) { path.moveTo(x + r, y); path.arc(x, y, r, 0, Math.PI * 2) }
  return path
}

/** One suit as a small metallic gold piece: a warm gradient, a bright upper-left sheen, a darker rim and a glow. */
function suitSprite(path: Path2D, size: number, ink: 'gold' | 'red' | 'black' = 'gold') {
  const sprite = document.createElement('canvas')
  sprite.width = sprite.height = size
  const g = sprite.getContext('2d')!
  const pad = size * .16, k = (size - 2 * pad) / 100
  g.translate(pad, pad); g.scale(k, k)
  g.shadowColor = 'rgba(255,204,110,.75)'; g.shadowBlur = 9 * size / 96
  const body = g.createLinearGradient(10, 5, 90, 95)
  const stops = ink === 'red' ? ['#ff8a8a', '#e3263b', '#b01226', '#6e0714']
    : ink === 'black' ? ['#6a6f78', '#2a2d33', '#141518', '#050506']
    : ['#fff3c8', '#f0c978', '#c8933f', '#8e6326']
  stops.forEach((color, i) => body.addColorStop([0, .35, .7, 1][i], color))
  g.fillStyle = body; g.fill(path)
  g.shadowColor = 'transparent'
  g.save(); g.clip(path)
  const sheen = g.createRadialGradient(34, 26, 2, 34, 26, 46)
  sheen.addColorStop(0, 'rgba(255,252,236,.95)'); sheen.addColorStop(.45, 'rgba(255,236,180,.35)'); sheen.addColorStop(1, 'rgba(255,236,180,0)')
  g.fillStyle = sheen; g.fillRect(0, 0, 100, 100)
  const shade = g.createLinearGradient(50, 40, 70, 100)
  shade.addColorStop(0, 'rgba(90,55,15,0)'); shade.addColorStop(1, 'rgba(90,55,15,.45)')
  g.fillStyle = shade; g.fillRect(0, 0, 100, 100)
  g.restore()
  // Coloured suits keep a thin gold rim, so a black one still reads on the dark velvet.
  if (ink === 'gold') { g.lineWidth = 2.4; g.strokeStyle = 'rgba(120,80,28,.8)' } else { g.lineWidth = 3.2; g.strokeStyle = '#e8c27a' }
  g.stroke(path)
  return sprite
}

/** A round glowing mote: a white centre in a warm halo. */
function moteSprite(size: number) {
  const sprite = document.createElement('canvas')
  sprite.width = sprite.height = size
  const g = sprite.getContext('2d')!
  const glow = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2)
  glow.addColorStop(0, 'rgba(255,255,246,1)'); glow.addColorStop(.18, 'rgba(255,240,190,.95)')
  glow.addColorStop(.45, 'rgba(255,204,110,.35)'); glow.addColorStop(1, 'rgba(255,190,90,0)')
  g.fillStyle = glow; g.fillRect(0, 0, size, size)
  return sprite
}

/** Only now and then a suit flies in its own colour: a red heart or diamond, a black spade or club. */
const COLOR_CHANCE = .08

type Flyer = { born: number; life: number; vx: number; vy: number; spread: number; spin: number; turn: number; size: number; sprite: number }

export type PackLight = {
  /** Starts the light rising now; it then keeps going until disposed. */
  open(): void
  /** Shows the light at rest with no motion, for reduced motion. */
  still(): void
  resize(): void
  dispose(): void
}

/**
 * Draws into the canvas, which covers the stage. The light comes from `source`, given as fractions of the canvas;
 * `boxWidth` is the box's width as a fraction of the canvas width, and every size follows it.
 */
export function createPackLight(canvas: HTMLCanvasElement, source: { x: number; y: number }, boxWidth: number,
  { crown: withCrown = false, gentle = false }: { crown?: boolean; gentle?: boolean } = {}): PackLight {
  // The envelope's light is gentler: dimmer, with fewer and smaller suits and motes.
  const calm = gentle ? .55 : 1, suitEvery = gentle ? 480 : 250, moteEvery = gentle ? 2.2 : 1, suitScale = gentle ? .75 : 1
  const g = canvas.getContext('2d')
  let width = 0, height = 0, scale = 1, frame = 0, opened = -1, stopped = false, rest = false
  // Gold suits, and the crown in the championship box only; then the rare coloured suits.
  const suits: HTMLCanvasElement[] = []
  const colored: HTMLCanvasElement[] = []
  let mote: HTMLCanvasElement | null = null
  const flyers: Flyer[] = []
  let nextSuit = 0, suitTurn = 0, nextMote = 0

  function resize() {
    const box = canvas.getBoundingClientRect()
    const ratio = Math.min(2, window.devicePixelRatio || 1)
    width = Math.max(1, Math.round(box.width * ratio)); height = Math.max(1, Math.round(box.height * ratio))
    canvas.width = width; canvas.height = height
    // One unit is 1% of the box's width.
    scale = width * boxWidth / 100
    const suitSize = Math.max(24, Math.round(scale * 9))
    suits.length = 0
    const gold = [new Path2D(SPADE), new Path2D(HEART), new Path2D(DIAMOND), club()]
    if (withCrown) gold.push(crown())
    for (const path of gold) suits.push(suitSprite(path, suitSize))
    colored.length = 0
    colored.push(suitSprite(new Path2D(HEART), suitSize, 'red'), suitSprite(new Path2D(DIAMOND), suitSize, 'red'),
      suitSprite(new Path2D(SPADE), suitSize, 'black'), suitSprite(club(), suitSize, 'black'))
    mote = moteSprite(Math.max(12, Math.round(scale * 3)))
  }

  // One flyer leaves the well: suits and motes share the same rise, spread and pace.
  function launch(now: number, sprite: number, size: number) {
    const side = Math.random() < .5 ? -1 : 1
    flyers.push({
      born: now, life: 2300 + Math.random() * 700,
      vx: side * (2 + Math.random() * 9), vy: 34 + Math.random() * 12, spread: side * (4 + Math.random() * 10),
      spin: (Math.random() - .5) * 70, turn: (Math.random() - .5) * 30, size, sprite,
    })
  }

  // The beams are drawn small and stretched back up, which softens their edges into a glow.
  const soft = document.createElement('canvas')
  const SOFT = 5
  function beams(x: number, y: number, level: number, now: number) {
    const target = g
    if (!target) return
    soft.width = Math.ceil(width / SOFT); soft.height = Math.ceil(height / SOFT)
    const g2 = soft.getContext('2d')
    if (!g2) return
    g2.setTransform(1 / SOFT, 0, 0, 1 / SOFT, 0, 0)
    g2.globalCompositeOperation = 'lighter'
    beamsInto(g2, x, y, level, now)
    target.imageSmoothingEnabled = true
    target.drawImage(soft, 0, 0, width, height)
  }
  function beamsInto(g: CanvasRenderingContext2D, x: number, y: number, level: number, now: number) {
    const fan = [-27, -19, -12, -5, 0, 5, 12, 19, 27]
    fan.forEach((angle, i) => {
      const flicker = .75 + .25 * Math.sin(now / 520 + i * 1.7)
      const length = scale * (92 + 12 * Math.sin(now / 900 + i)) * (.55 + .45 * level)
      const half = scale * (i % 2 ? 3.2 : 5.2)
      g.save(); g.translate(x, y); g.rotate(angle * Math.PI / 180)
      const ray = g.createLinearGradient(0, 0, 0, -length)
      const strength = (i === 4 ? .8 : .52) * flicker * level
      ray.addColorStop(0, `rgba(255,246,214,${strength})`); ray.addColorStop(.35, `rgba(255,222,150,${strength * .55})`)
      ray.addColorStop(1, 'rgba(255,210,130,0)')
      g.fillStyle = ray
      g.beginPath(); g.moveTo(-scale * .6, 0); g.lineTo(-half, -length); g.lineTo(half, -length); g.lineTo(scale * .6, 0); g.closePath(); g.fill()
      g.restore()
    })
  }

  function draw(now: number) {
    if (!g) return
    g.clearRect(0, 0, width, height)
    if (opened < 0) return
    const t = rest ? 99999 : now - opened
    const level = Math.min(1, t / 500) * calm
    const x = width * source.x, y = height * source.y
    g.globalCompositeOperation = 'lighter'
    // Warm light spills over the velvet around the well.
    g.save(); g.translate(x, y); g.scale(1, .42)
    const spill = g.createRadialGradient(0, 0, 0, 0, 0, scale * 44)
    spill.addColorStop(0, `rgba(255,214,140,${.42 * level})`); spill.addColorStop(.5, `rgba(255,190,100,${.14 * level})`); spill.addColorStop(1, 'rgba(255,180,90,0)')
    g.fillStyle = spill; g.fillRect(-scale * 44, -scale * 44, scale * 88, scale * 88)
    g.restore()
    // A tall soft haze, then the beams fanning up out of it.
    const haze = g.createRadialGradient(x, y - scale * 30, 0, x, y - scale * 30, scale * 62)
    haze.addColorStop(0, `rgba(255,226,160,${.36 * level})`); haze.addColorStop(.55, `rgba(255,214,140,${.12 * level})`); haze.addColorStop(1, 'rgba(255,210,130,0)')
    g.fillStyle = haze; g.fillRect(x - scale * 62, y - scale * 92, scale * 124, scale * 124)
    beams(x, y, level, now)
    // The bright core in the well, with a short flash as the light first rises.
    const flash = rest ? 0 : Math.max(0, 1 - Math.abs(t - 260) / 260) * calm
    const pulse = .88 + .12 * Math.sin(now / 380)
    const core = g.createRadialGradient(x, y, 0, x, y, scale * (16 + flash * 22))
    core.addColorStop(0, `rgba(255,253,240,${Math.min(1, level * pulse + flash)})`)
    core.addColorStop(.3, `rgba(255,232,170,${.7 * level * pulse + flash * .5})`)
    core.addColorStop(1, 'rgba(255,210,130,0)')
    g.fillStyle = core; g.fillRect(x - scale * 40, y - scale * 40, scale * 80, scale * 80)

    if (!rest) {
      // A suit every quarter second, and motes on the same paths between them.
      if (t > 120 && now >= nextSuit) { launch(now, Math.random() < COLOR_CHANCE ? suits.length + Math.floor(Math.random() * colored.length) : suitTurn++ % suits.length, (.82 + Math.random() * .28) * suitScale); nextSuit = now + suitEvery }
      if (t > 60 && now >= nextMote) { launch(now, -1, (.5 + Math.random() * .7) * suitScale); nextMote = now + (45 + Math.random() * 30) * moteEvery }
    }
    for (let i = flyers.length - 1; i >= 0; i--) {
      const f = flyers[i], age = (now - f.born) / 1000, p = (now - f.born) / f.life
      if (p >= 1) { flyers.splice(i, 1); continue }
      // Rising and slowing a little, while drifting further out to the side: an opening arc.
      const fx = x + scale * (f.vx * age + f.spread * age * age)
      const fy = y - scale * (f.vy * age - 4 * age * age)
      const alpha = Math.min(1, p * 7) * (p > .6 ? (1 - p) / .4 : 1)
      g.globalAlpha = alpha
      if (f.sprite < 0 && mote) {
        g.globalCompositeOperation = 'lighter'
        const s = mote.width * f.size * (1 + .25 * Math.sin(now / 90 + f.born))
        g.drawImage(mote, fx - s / 2, fy - s / 2, s, s)
      } else {
        g.globalCompositeOperation = 'source-over'
        const sprite = f.sprite < suits.length ? suits[f.sprite] : colored[f.sprite - suits.length], s = sprite.width * f.size * (.6 + .4 * Math.min(1, p * 4))
        g.save(); g.translate(fx, fy); g.rotate((f.turn + f.spin * age) * Math.PI / 180)
        g.drawImage(sprite, -s / 2, -s / 2, s, s); g.restore()
      }
    }
    g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'
  }

  function tick(now: number) {
    if (stopped) return
    draw(now)
    if (!rest) frame = requestAnimationFrame(tick)
  }
  resize()
  return {
    open() { if (opened >= 0) return; opened = performance.now(); nextSuit = nextMote = opened; frame = requestAnimationFrame(tick) },
    still() { rest = true; opened = 0; cancelAnimationFrame(frame); draw(performance.now()) },
    resize() { resize(); if (rest) draw(performance.now()) },
    dispose() { stopped = true; cancelAnimationFrame(frame) },
  }
}
