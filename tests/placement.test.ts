import { describe, expect, it } from 'vitest'
import { corners, multiply, placementMatrix, resized, scaledAbout, shifted, type Affine, type Placement } from '../src/ui/animateTable'
import { boxTransform, photoLayout } from '../src/ui/photoTable'

/** The corners of a `w` x `h` box under an affine map, and their bounding rectangle. */
function truth(m: Affine, w: number, h: number) {
  const pts = [[0, 0], [w, 0], [w, h], [0, h]].map(([x, y]) => [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]] as const)
  const xs = pts.map(p => p[0]), ys = pts.map(p => p[1])
  return { pts, rect: { x: Math.min(...xs), y: Math.min(...ys), width: Math.max(...xs) - Math.min(...xs), height: Math.max(...ys) - Math.min(...ys) } }
}
const close = (a: readonly (readonly number[])[], b: readonly (readonly number[])[], tolerance = 1e-6) =>
  a.forEach((p, i) => p.forEach((n, j) => expect(Math.abs(n - b[i][j])).toBeLessThan(tolerance)))
const parse = (css: string) => css.match(/matrix\(([^)]*)\)/)![1].split(',').map(Number) as unknown as Affine

describe('card placements on the photo table', () => {
  it('finds a tilted card from its tilt and bounding rectangle', () => {
    // A side lane's real transform at 360x800, and a card at an offset inside the lane.
    const lane = parse(boxTransform(photoLayout(360, 800).matrix, -170, -165, 170, 157))
    const card = multiply(lane, [1, 0, 0, 1, 21.3, 3.5])
    const { pts, rect } = truth(card, 104, 150)
    const place = placementMatrix([card[0], card[1], card[2], card[3]], rect, 104, 150)
    close(corners(place), pts)
  })

  it('keeps a drawn card\'s small turn within its pile', () => {
    const pile = parse(boxTransform(photoLayout(360, 800).matrix, 37, 560, 112, 160))
    const t = 3 * Math.PI / 180
    const card = multiply(pile, [Math.cos(t), Math.sin(t), -Math.sin(t), Math.cos(t), 18, -5])
    const { pts, rect } = truth(card, 112, 160)
    close(corners(placementMatrix([card[0], card[1], card[2], card[3]], rect, 112, 160)), pts)
  })

  it('describes the same quad for a box of another size, and lifts or turns about the centre', () => {
    const p: Placement = { width: 112, height: 160, matrix: [0.42, 0, -0.03, 0.3, 120, 600] }
    close(corners(resized(p, 104, 150)), corners(p))
    const centre = (q: Placement) => corners(q).reduce(([x, y], [a, b]) => [x + a / 4, y + b / 4], [0, 0])
    close([centre(scaledAbout(p, 1.025))], [centre(p)])
    close([centre(scaledAbout(p, 0.14, 1))], [centre(p)])
    expect(Math.hypot(...[0, 1].map(i => corners(scaledAbout(p, 0.14, 1))[1][i] - corners(scaledAbout(p, 0.14, 1))[0][i])))
      .toBeCloseTo(0.14 * Math.hypot(0.42 * 112, 0), 6)
    close(corners(shifted(p, 5, -7)), corners(p).map(([x, y]) => [x + 5, y - 7]))
  })
})

describe('boxTransform without skew', () => {
  it('keeps each axis scale and the box centre, with no skew', () => {
    const m = photoLayout(360, 800).matrix
    const parse = (t: string) => t.slice(7, -1).split(',').map(Number)
    for (const [x, y, w, h] of [[-170, -165, 170, 157], [300, 420, 112, 160], [40, 700, 104, 150]]) {
      const [a, b, c, d, e, f] = parse(boxTransform(m, x, y, w, h))
      const [a2, b2, c2, d2, e2, f2] = parse(boxTransform(m, x, y, w, h, false))
      expect([a2, d2]).toEqual([a, d])
      expect([b2, c2]).toEqual([0, 0])
      // The centre lands where the skewed box's centre does.
      const centre = (p: number, q: number, r: number, s: number, t: number, u: number) => [p * w / 2 + r * h / 2 + t + x, q * w / 2 + s * h / 2 + u + y]
      close([centre(a2, b2, c2, d2, e2, f2)], [centre(a, b, c, d, e, f)], 1e-3)
    }
  })
})
