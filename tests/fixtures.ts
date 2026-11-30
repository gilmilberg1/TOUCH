import { createGame, type Card, type GameState, type Move, type Personal, type Slot } from '../src/engine'

export const table = (index: number): Slot => ({ kind: 'tableau', index })
export const foundation = (index = 0): Slot => ({ kind: 'foundation', index })
export const reserve = (player: 0 | 1 = 0): Slot => ({ kind: 'reserve', player })
export const waste = (player: 0 | 1 = 1): Slot => ({ kind: 'waste', player })
export const drawn = (player: 0 | 1 = 0): Slot => ({ kind: 'drawn', player })
export const move = (from: Slot, to: Slot): Move => ({ from, to })
export const emptySlots = () => Array.from({ length: 8 }, (): Card[] => [])
export const personal = (override: Partial<Personal> = {}): Personal =>
  ({ reserve: [], stock: [], waste: [], drawn: null, ...override })

export function fixture(board: Partial<GameState['position']> = {}): GameState {
  return {
    ...createGame(1), boundaries: {},
    position: {
      players: [personal({ reserve: [11], stock: [42] }), personal({ reserve: [50], stock: [44] })],
      tableau: emptySlots(), foundations: emptySlots(), active: 0, phase: 'preDraw', ...board,
    },
  }
}

export function routeBoard() {
  const tableau = emptySlots()
  tableau[0] = [8, 20]
  const foundations = emptySlots()
  foundations[0] = Array.from({ length: 8 }, (_, i) => i)
  return { tableau, foundations }
}

export function cards(state: GameState) {
  const board = state.position
  return [...board.tableau.flat(), ...board.foundations.flat(), ...board.players.flatMap(p =>
    [...p.reserve, ...p.stock, ...p.waste, ...(p.drawn === null ? [] : [p.drawn])])].sort((a, b) => a - b)
}

export function accepted(result: import('../src/engine').Transition): GameState {
  if (result.kind === 'rejected') throw new Error(`Unexpected rejection: ${result.reason}`)
  return result.state
}
