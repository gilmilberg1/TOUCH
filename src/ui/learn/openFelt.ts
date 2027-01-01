/** A box on the screen, in its pixels. */
export type Box = { left: number; top: number; right: number; bottom: number }

/** Everything the tutorial's own sentence and buttons must leave in sight: cards, empty places, plates and buttons. */
const KEEP = '.surface .lane button, .surface .foundation-slot, .surface .personal-pile, .surface .seat-name, .surface > .seat, ' +
  'header .brand, header .learn-progress, header nav button, footer button, footer .status'
export function keptClear(root: ParentNode): Box[] {
  return [...root.querySelectorAll(KEEP)].map(el => el.getBoundingClientRect()).filter(r => r.width > 1 && r.height > 1)
}
/** The gaps nothing stands in, from top to bottom, in the strip between `left` and `right`. */
export function gaps(kept: readonly Box[], left: number, right: number, height: number): Box[] {
  const found: Box[] = []
  let top = 0
  for (const box of kept.filter(b => b.right > left && b.left < right).sort((a, b) => a.top - b.top)) {
    if (box.top > top) found.push({ left, right, top, bottom: box.top })
    top = Math.max(top, box.bottom)
  }
  if (height > top) found.push({ left, right, top, bottom: height })
  return found
}
/** The strip of the center piles, out to the side piles on both sides, and the center itself. */
function middle(root: ParentNode, width: number) {
  const slots = [...root.querySelectorAll('.surface .foundation-slot')].map(slot => slot.getBoundingClientRect())
  const center: Box = { left: Math.min(...slots.map(r => r.left)), right: Math.max(...slots.map(r => r.right)),
    top: Math.min(...slots.map(r => r.top)), bottom: Math.max(...slots.map(r => r.bottom)) }
  let left = 0, right = width
  for (const pile of root.querySelectorAll('.surface .lane button')) {
    const r = pile.getBoundingClientRect(), x = (r.left + r.right) / 2
    if (x < center.left) left = Math.max(left, r.right)
    else if (x > center.right) right = Math.min(right, r.left)
  }
  return { center, left: left + 6, right: right - 6 }
}

const BUTTON = 44, ROOM = 50, STACK = 2 * BUTTON + 10
/** The open strip beside the left side piles, on a screen that is wider than its table. */
function beside(root: ParentNode, kept: readonly Box[], height: number): Box[] {
  const right = Math.min(...[...root.querySelectorAll('.surface .lane button')].map(el => el.getBoundingClientRect().left)) - 3
  return right >= 92 ? gaps(kept, 8, right, height) : []
}
/**
 * Where the Previous and Next buttons stand: on a table in perspective in the open felt between the player's piles and
 * the plates, on a flat one right under the center piles, and where the table leaves neither, one over the other beside it. Always the same place while the table keeps its shape.
 */
export function navPlace(root: ParentNode, width: number, height: number): Box | undefined {
  if (!root.querySelector('.surface .foundation-slot')) return undefined
  const kept = keptClear(root), { center, left, right } = middle(root, width)
  const mine = [...root.querySelectorAll('.surface > .seat:last-of-type .personal-pile')].map(el => el.getBoundingClientRect().bottom)
  const near = gaps(kept, 10, width - 10, height).find(g => g.top >= Math.max(...mine) - 1 && g.bottom - g.top >= ROOM)
  const under = gaps(kept, left, right, height).find(g => g.top >= center.bottom - 1 && g.bottom - g.top >= ROOM - 4)
  const at = (gap: Box, top: number): Box => ({ left: gap.left, right: gap.right, top, bottom: top + BUTTON })
  const plane = !!root.querySelector('.table-plane') || (root as Element).matches?.('.table-plane')
  const strip = near || under && !plane ? undefined : beside(root, kept, height).filter(g => g.bottom - g.top >= STACK + 12).at(-1)
  if (strip) return { left: strip.left, right: strip.left + 84, top: strip.bottom - STACK - 10, bottom: strip.bottom - 10 }
  if (near && (plane || !under)) return at(near, near.bottom - BUTTON - Math.min(10, (near.bottom - near.top - BUTTON) / 2))
  if (under) return at(under, under.top + Math.min(14, (under.bottom - under.top - BUTTON) / 2))
  const open = [...gaps(kept, 10, width - 10, height), ...gaps(kept, left, right, height)].sort((a, b) => b.bottom - b.top - (a.bottom - a.top))[0]
  return open && at(open, (open.top + open.bottom - BUTTON) / 2)
}
/** The best open place for the sentence: tall and wide enough to read, above the center piles when there is a choice. */
export function sayPlace(root: ParentNode, nav: Box | undefined, width: number, height: number): Box | undefined {
  if (!root.querySelector('.surface .foundation-slot')) return undefined
  const stacked = !!nav && nav.bottom - nav.top > BUTTON
  const buttons = !nav ? [] : stacked ? [nav] : [{ ...nav, right: nav.left + 112 }, { ...nav, left: nav.right - 112 }]
  const kept = [...keptClear(root), ...buttons], { center, left, right } = middle(root, width)
  const worth = (g: Box) => Math.min(g.bottom - g.top - 12, 84) + Math.min(g.right - g.left, 320) / 20
    + (g.bottom <= center.top + 1 ? 12 : 0) - (g.right - g.left < 180 ? 40 : 0) - (g.bottom - g.top < 46 ? 60 : 0)
  const open = [...gaps(kept, 8, width - 8, height), ...gaps(kept, left, right, height)]
  if (stacked) open.push(...beside(root, kept, height))
  else if (nav && nav.right - nav.left > 300) open.push(...gaps(kept, nav.left + 120, nav.right - 120, height))
  return open.sort((a, b) => worth(b) - worth(a))[0]
}
