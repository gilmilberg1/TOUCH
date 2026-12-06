import type { GameState } from '../engine'

// Checkpoint after 18 legal actions from deal 3. All 104 cards retain their identities.
export const clubPreview: GameState = {
  history: [], boundaries: {}, repeatLimit: 3, wrongCalls: [0, 0], turnStart: 0,
  position: {
    active: 0, phase: 'preDraw',
    tableau: [[15], [35, 47, 33], [38, 50, 62, 74], [42], [20, 6], [51], [17], [58]],
    foundations: [[26, 79], [13, 14], [39], [], [], [], [], []],
    players: [
      { reserve: [12, 2, 5, 4, 21], stock: [37, 1, 22, 3, 36, 49, 46, 7, 11, 23, 8, 48, 28, 18, 30, 32, 43, 24, 9, 45, 16, 25, 31, 0, 34, 41, 27, 19, 10, 29, 40, 44], waste: [], drawn: null },
      { reserve: [52, 80, 90, 59, 57, 89, 71, 87, 82, 60, 75, 88, 78, 94], stock: [96, 85, 70, 102, 100, 73, 97, 91, 83, 81, 92, 95, 54, 103, 72, 84, 64, 101, 61, 67, 69, 93, 63, 98, 56, 77, 68, 86, 76, 53, 99, 55, 65, 66], waste: [], drawn: null },
    ],
  },
}
