import { describe, expect, it } from 'vitest'
import { PHOTO, photoLayout, project, TABLE_TO_PHOTO } from '../src/ui/photoTable'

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
  it('writes a CSS matrix that puts a table point where the homography and the fit put it', () => {
    const { scale, x, y, transform } = photoLayout(412, 915)
    const m = transform.slice('matrix3d('.length, -1).split(',').map(Number)
    const at = (px: number, py: number) => {
      const w = m[3] * px + m[7] * py + m[15]
      return [(m[0] * px + m[4] * py + m[12]) / w, (m[1] * px + m[5] * py + m[13]) / w] as const
    }
    for (const point of [[0, 0], [460, 398], [-180, -350], [600, 700]] as const) {
      const p: readonly [number, number] = point
      const [u, v] = project(TABLE_TO_PHOTO, p)
      near(at(p[0], p[1]), [u * scale + x, v * scale + y], 0.01)
    }
  })
})
