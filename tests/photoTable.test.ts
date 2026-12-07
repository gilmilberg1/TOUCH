import { describe, expect, it } from 'vitest'
import { boxTransform, PHOTO, photoLayout, project, TABLE_TO_PHOTO, WIDE_PHOTO } from '../src/ui/photoTable'

const near = ([x, y]: readonly [number, number], [u, v]: readonly [number, number], tolerance: number) =>
  expect(Math.hypot(x - u, y - v)).toBeLessThan(tolerance)

describe('the photo table plane', () => {
  it('maps the foundations frame onto its place in the photo, and a card slot onto the photo\'s slot', () => {
    near(project(TABLE_TO_PHOTO, [0, 0]), [214.5, 824], 1e-6)
    near(project(TABLE_TO_PHOTO, [460, 398]), [645.5, 1096.5], 1e-6)
    // The photo's own card slot near the player, measured on the photo: (370,1238)-(474,1358).
    near(project(TABLE_TO_PHOTO, [180, 578]), [370, 1238], 3)
    near(project(TABLE_TO_PHOTO, [280, 578]), [474, 1238], 3)
    near(project(TABLE_TO_PHOTO, [180, 718]), [370, 1358], 3)
    near(project(TABLE_TO_PHOTO, [280, 718]), [474, 1358], 3)
  })
  it('fills a phone\'s width, slides the photo up on a short screen and centres it on a wide one', () => {
    const phone = photoLayout(360, 800)
    expect(phone.scale).toBeCloseTo(360 / PHOTO.width, 6)
    expect(phone.x).toBe(0)
    expect(phone.y).toBeGreaterThan(-1)
    expect(photoLayout(360, 640).y).toBeCloseTo(640 - PHOTO.height * 360 / PHOTO.width, 6)
    const wide = photoLayout(1280, 720)
    expect(wide.x).toBeGreaterThan(300)
    expect(wide.y).toBeLessThan(0)
    // The table's far edge (row 560 of the photo) stays below a 50px header.
    expect(560 * wide.scale + wide.y).toBeGreaterThanOrEqual(50 - 1e-6)
  })
  it('lays the landscape photo under a wide screen with every pile between the header and the footer', () => {
    for (const [w, h] of [[1440, 900], [1180, 820], [1920, 1080], [2560, 1080]] as const) {
      const wide = photoLayout(w, h, 50, true, 90)
      // The photo covers the screen's height, and the near piles' front edge stays above the footer.
      expect(wide.y + WIDE_PHOTO.height * wide.scale).toBeGreaterThanOrEqual(h - 1e-6)
      const far = project(wide.matrix, [230, -160]), near = project(wide.matrix, [230, 574])
      expect(far[1]).toBeGreaterThanOrEqual(50 - 1e-6)
      expect(near[1]).toBeLessThanOrEqual(h - 90 + 1e-6)
      // The lanes at the near corners stay on screen.
      expect(project(wide.matrix, [-178, 556])[0]).toBeGreaterThan(0)
      expect(project(wide.matrix, [645, 556])[0]).toBeLessThan(w)
    }
  })
  it('fits the photo and the table plane together', () => {
    const { scale, x, y, matrix } = photoLayout(412, 915)
    for (const point of [[0, 0], [460, 398], [-180, -350], [600, 700]] as const) {
      const [u, v] = project(TABLE_TO_PHOTO, point)
      near(project(matrix, point), [u * scale + x, v * scale + y], 0.01)
    }
  })
  it('lays a card-sized box flat within a pixel of its exact perspective', () => {
    const { matrix } = photoLayout(360, 800)
    // Cards near the far edge, at the side and near the player, 104 x 150 table units.
    for (const [x, y] of [[-170, -165], [26, -356], [500, 400], [37, 560]] as const) {
      const css = boxTransform(matrix, x, y, 104, 150).slice('matrix('.length, -1).split(',').map(Number)
      const [a, b, c, d, e, f] = css
      for (const [u, v] of [[0, 0], [104, 0], [0, 150], [104, 150]] as const) {
        // The box is laid out at (x, y) in the surface; the transform moves its corners onto the photo.
        near([x + a * u + c * v + e, y + b * u + d * v + f], project(matrix, [x + u, y + v]), 1)
      }
    }
  })
})
