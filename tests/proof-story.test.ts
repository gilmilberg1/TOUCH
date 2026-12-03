import { describe, expect, it } from 'vitest'
import { publicPosition } from '../src/engine'
import { cardAt, routeCards } from '../src/ui/proofStory'
import { fixture, foundation, move, reserve, routeBoard, table } from './fixtures'

describe('proof story', () => {
  it('names the card each route move carries', () => {
    const board = publicPosition(fixture(routeBoard()).position)
    // Tableau 0 holds [8, 20]: its top moves first, then the card under it.
    expect(cardAt(board, table(0))).toBe(20)
    expect(cardAt(board, reserve())).toBe(11)
    expect(routeCards(board, [move(table(0), table(1)), move(table(0), foundation())])).toEqual([20, 8])
    expect(routeCards(board, [move(reserve(), table(2)), move(reserve(), table(3))])).toEqual([11, undefined])
  })
})
