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
 * The Mahogany room's landscape photograph: the same table seen across its long side. Its table units are laid
 * out for a wide screen: the opponent's piles above the foundations' frame and the player's below it, between the
 * lane columns. The plane was built as a ground plane seen from the player's side: it vanishes where the table's
 * side edges meet in the photo (836, -1061), the player's piles (y 562 units) lie at row 815, 1.6 px a unit across,
 * and a near card is drawn at 0.8 of its depth.
 */
export const WIDE_PHOTO = { width: 1672, height: 941 }
export const TABLE_TO_WIDE = homography(
  [[0, 0], [460, 0], [0, 398], [460, 398]],
  [[570, 295], [1102, 295], [505, 626.2], [1167, 626.2]],
)
/** Rows of the wide photo the piles span, from the far piles to the near ones' front edge. */
const WIDE_ROWS = { far: 190, near: 835 }

/**
 * Fits the photo into a surface of `width` x `height` CSS pixels: where the photo goes (`scale`, `x`, `y`) and the
 * homography from table units to the surface's pixels (`matrix`). Upright, the photo fills the width when it can;
 * on a short screen it slides up, so the room above the table is cut and the table stays whole; on a wide screen
 * it is centred and scaled to fit the table in the height. With `wide`, the landscape photo covers the surface,
 * scaled down only when the piles would not fit between the header and the footer (`footer`), and as low as it
 * can go with the near piles still above the footer.
 */
export function photoLayout(width: number, height: number, header = 50, wide = false, footer = 90) {
  let scale: number, x: number, y: number, base: Matrix, photoWidth: number
  if (wide) {
    scale = Math.max(0.01, Math.min(Math.max(width / WIDE_PHOTO.width, height / WIDE_PHOTO.height),
      (height - header - footer) / (WIDE_ROWS.near - WIDE_ROWS.far)))
    x = (width - WIDE_PHOTO.width * scale) / 2
    y = Math.max(height - WIDE_PHOTO.height * scale, Math.min(0, height - footer - WIDE_ROWS.near * scale))
    base = TABLE_TO_WIDE
    photoWidth = WIDE_PHOTO.width * scale
  } else {
    scale = Math.max(0.01, Math.min(width / PHOTO.width, (height - header) / (PHOTO.height - VISIBLE_FROM)))
    x = (width - PHOTO.width * scale) / 2
    y = Math.min(0, height - PHOTO.height * scale)
    base = TABLE_TO_PHOTO
    photoWidth = PHOTO.width * scale
  }
  const [a, b, c, d, e, f, g, h, i] = base
  // Surface = translate(x, y) . scale . base.
  const matrix: Matrix = [scale * a + x * g, scale * b + x * h, scale * c + x * i, scale * d + y * g, scale * e + y * h, scale * f + y * i, g, h, i]
  return { scale, x, y, matrix, photoWidth }
}

/**
 * A flat CSS transform (`transform-origin: 0 0`) that lays a box of the table, laid out in table units at
 * (x, y) in the surface, onto the photo: the perspective at the box's centre. A 2D transform keeps the cards
 * sharp (they are drawn at their size on screen, not as a 3D layer), and for a card-sized box it is within a
 * pixel or so of the exact projection.
 */
export function boxTransform(m: Matrix, x: number, y: number, width: number, height: number, skew = true) {
  const cx = x + width / 2, cy = y + height / 2
  const X = m[0] * cx + m[1] * cy + m[2], Y = m[3] * cx + m[4] * cy + m[5], W = m[6] * cx + m[7] * cy + m[8]
  // The Jacobian of the projection at the centre.
  const a = (m[0] * W - X * m[6]) / W ** 2, d = (m[4] * W - Y * m[7]) / W ** 2
  // Without skew the box keeps only its scale along each axis (it still shrinks with distance), centred on the
  // same point; its edges stay parallel to the screen's.
  const b = skew ? (m[3] * W - Y * m[6]) / W ** 2 : 0, c = skew ? (m[1] * W - X * m[7]) / W ** 2 : 0
  const e = X / W - (a * width + c * height) / 2 - x, f = Y / W - (b * width + d * height) / 2 - y
  return `matrix(${[a, b, c, d, e, f].map(n => +n.toPrecision(7)).join(',')})`
}
