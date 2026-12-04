import type { GameState, Personal, Pile } from '../engine'
import type { Command } from './session'

/**
 * The one-minute intro round: a real table with a prepared opening.
 * Card ids: rank = id % 13 + 1, suit = floor(id / 13) % 4 (clubs, diamonds, spades, hearts).
 *
 * 1. The player's drawn 10♦ fits nowhere, so they discard it and the turn passes.
 * 2. The computer puts its reserve 2♥ on the 3♠ although the A♥ on a foundation was waiting for it.
 * 3. The player calls TOUCH and proves the missed route: the 2♥ from that reserve up onto the A♥.
 */
const personal = (reserve: Pile, stock: Pile, waste: Pile = [], drawn: number | null = null): Personal => ({ reserve, stock, waste, drawn })

export const INTRO_DRAWN = 22 // 10♦
export const INTRO_MISSED = 40 // 2♥
export const introState = (): GameState => ({
  position: {
    players: [
      // The player: the reserve shows the K♥ (no empty pile for a king), the 10♦ was just drawn.
      personal([5, 31, 51], [1, 14, 27], [], INTRO_DRAWN),
      // The computer: the 2♥ on top of its reserve.
      personal([10, 23, INTRO_MISSED], [2, 15, 41]),
    ],
    // 3♠ K♣ 7♥ Q♦ 5♣ 9♠ J♥ 6♦: no ace or empty pile anywhere, so the only foundation route is the computer's 2♥.
    tableau: [[28], [12], [45], [24], [4], [34], [49], [18]],
    foundations: [[39], [], [], [], [], [], [], []],
    active: 0,
    phase: 'drawn',
  },
  history: [], wrongCalls: [0, 0], turnStart: 0, boundaries: {}, repeatLimit: null,
})

/** The computer's scripted move: reserve 2♥ onto the 3♠ instead of the foundation. */
export const introMiss: Command = { kind: 'play', action: { kind: 'move', move: { from: { kind: 'reserve', player: 1 }, to: { kind: 'tableau', index: 0 } } } }
/** The route the player demonstrates. */
export const introRoute: Command = { kind: 'prove', move: { from: { kind: 'reserve', player: 1 }, to: { kind: 'foundation', index: 0 } } }
