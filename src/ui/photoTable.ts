/**
 * The "Mahogany room" table is a photograph of an empty table. The piles are laid on the photographed
 * table top: one flat plane of "table units", mapped onto the photo by a planar homography.
 *
 * Table units: a card is about 100 wide. The plane's origin is the top-left corner of the foundations'
 * frame, which is 460 x 398 units; the opponent's piles lie above it (negative y), the player's below.
 */

/** The photo's size in pixels. */
export const PHOTO = { width: 841, height: 1870 }
/** Rows of the photo that must stay in view below the header: from the table's far edge to the bottom. */
const VISIBLE_FROM = 560

type Point = readonly [number, number]
type Matrix = [number, number, number, number, number, number, number, number, number]

/** The 3x3 homography (row-major, last entry 1) that maps four points onto four others. */
export function homography(from: readonly Point[], to: readonly Point[]): Matrix {
  // Eight equations in the eight unknowns h0..h7, solved by Gaussian elimination with partial pivoting.
  const rows = from.flatMap(([x, y], i) => {
    const [u, v] = to[i]
    return [[x, y, 1, 0, 0, 0, -u * x, -u * y, u], [0, 0, 0, x, y, 1, -v * x, -v * y, v]]
  })
  for (let c = 0; c < 8; c++) {
    const pivot = rows.slice(c).reduce((best, row, i) => Math.abs(row[c]) > Math.abs(rows[best][c]) ? c + i : best, c)
    ;[rows[c], rows[pivot]] = [rows[pivot], rows[c]]
    for (let r = 0; r < 8; r++) {
      if (r === c) continue
      const f = rows[r][c] / rows[c][c]
      for (let k = c; k < 9; k++) rows[r][k] -= f * rows[c][k]
    }
  }
  return [...rows.map((row, c) => row[8] / row[c]), 1] as Matrix
}

/** Where a homography takes a point. */
export function project(h: Matrix, [x, y]: Point): Point {
  const w = h[6] * x + h[7] * y + h[8]
  return [(h[0] * x + h[1] * y + h[2]) / w, (h[3] * x + h[4] * y + h[5]) / w]
}

/**
 * The foundations' frame (0,0)-(460,398) in table units, and where its corners are in the photo. The frame's
 * proportions were fitted so that a card-sized slot near the player lands on the photo's own card slot.
 */
export const TABLE_TO_PHOTO = homography(
  [[0, 0], [460, 0], [0, 398], [460, 398]],
  [[214.5, 824], [624.5, 824], [195.5, 1096.5], [645.5, 1096.5]],
)

/**
 * Fits the photo into a surface of `width` x `height` CSS pixels and returns where it goes and the CSS transform
 * that lays table units onto it (with `transform-origin: 0 0` on an element at the surface's top-left corner).
 * The photo fills the width when it can; on a short screen it slides up, so the room above the table is cut and
 * the table stays whole; on a wide screen it is centred and scaled to fit the table in the height.
 */
export function photoLayout(width: number, height: number, header = 50) {
  const scale = Math.max(0.01, Math.min(width / PHOTO.width, (height - header) / (PHOTO.height - VISIBLE_FROM)))
  const x = (width - PHOTO.width * scale) / 2
  const y = Math.min(0, height - PHOTO.height * scale)
  const [a, b, c, d, e, f, g, h, i] = TABLE_TO_PHOTO
  // Screen = translate(x, y) . scale . TABLE_TO_PHOTO, written as CSS matrix3d (column-major).
  const m = [scale * a + x * g, scale * d + y * g, 0, g, scale * b + x * h, scale * e + y * h, 0, h, 0, 0, 1, 0, scale * c + x * i, scale * f + y * i, 0, i]
  return { scale, x, y, transform: `matrix3d(${m.map(n => +n.toPrecision(9)).join(',')})` }
}
