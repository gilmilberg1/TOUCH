import { describe, it, expect } from 'vitest'
import { publicPosition, canMove } from '../src/engine/moves'
import { rank, suit, red } from '../src/engine/deck'
import { drawn, fixture, foundation, move, personal, reserve, table, waste } from './fixtures'

// Define expected values independently of the engine's arithmetic.
const suits = ['clubs', 'diamonds', 'spades', 'hearts'] as const
const cards = [0, 1].flatMap((deck) =>
  suits.flatMap((symbol, s) =>
    Array.from({ length: 13 }, (_, i) => ({
      id: deck * 52 + s * 13 + i,
      rank: i + 1,
      suit: symbol,
      red: symbol === 'diamonds' || symbol === 'hearts',
    })),
  ),
)
describe.each(cards)('physical card $id ($rank of $suit)', (card) => {
  it('decodes correctly and obeys every destination pairing from each playable source', () => {
    expect([rank(card.id), suits[suit(card.id)], red(card.id)]).toEqual([card.rank, card.suit, card.red])
    for (const target of cards) {
      if (target.id === card.id) continue
      const board = publicPosition(
        fixture({
          tableau: [[card.id], [target.id], [], [], [], [], [], []],
          foundations: [[target.id], [], [], [], [], [], [], []],
          players: [
            personal({ reserve: [card.id], drawn: card.id }),
            personal({ reserve: [target.id], waste: [target.id] }),
          ],
        }).position,
      )
      const load = card.suit === target.suit && Math.abs(card.rank - target.rank) === 1
      const expected = [
        card.red !== target.red && card.rank + 1 === target.rank,
        card.suit === target.suit && card.rank === target.rank + 1,
        load,
        load,
        false,
        false,
        false,
      ]
      const destinations = [table(1), foundation(), reserve(1), waste(1), reserve(), waste(0), drawn()]
      for (const from of [table(0), reserve(), drawn()]) {
        const position = from.kind === 'drawn' ? { ...board, phase: 'drawn' as const } : board
        expect(
          destinations.map((to) => canMove(position, move(from, to))),
          'target ' + target.id,
        ).toEqual(expected)
      }
    }
  })
})
