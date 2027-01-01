import { describe, expect, it } from 'vitest'
import { gaps, type Box } from '../src/ui/learn/openFelt'

const box = (left: number, top: number, right: number, bottom: number): Box => ({ left, top, right, bottom })
describe('the open felt of the tutorial', () => {
  // The club table on a 360 x 673 page: header, both rows of piles, the center, the plates and the footer.
  const kept = [box(14, 3, 346, 43), box(105, 137, 252, 173), box(90, 222, 268, 321), box(38, 173, 80, 385), box(281, 173, 322, 385), box(93, 396, 268, 454), box(10, 544, 350, 598), box(109, 618, 251, 656)]
  it('finds every gap over the whole width, top to bottom', () => {
    expect(gaps(kept, 8, 352, 673).map(g => [g.top, g.bottom])).toEqual([[0, 3], [43, 137], [385, 396], [454, 544], [598, 618], [656, 673]])
  })
  it('sees more between the side piles', () => {
    expect(gaps(kept, 86, 275, 673).map(g => [g.top, g.bottom])).toContainEqual([321, 396])
  })
})
