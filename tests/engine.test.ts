import { describe, expect, it } from 'vitest'
import {
  applyAction, canMove, createGame, deal, findChainTransfer, findFoundationRoute, getPlayerView,
  listMoves, publicPosition, rank, reserveObligations, resolveStartingTie, top,
  type Action, type GameState,
} from '../src/engine'
import { accepted, cards, drawn, emptySlots, fixture, foundation, move, personal, reserve, routeBoard, table, waste } from './fixtures'

const play = (state: GameState, action: Action) => accepted(applyAction(state, state.position.active, action))
const place = (state: GameState, from: ReturnType<typeof table>, to: ReturnType<typeof table>) =>
  play(state, { kind: 'move', move: move(from, to) })

describe('deal and personal piles', () => {
  it('replays a seeded deal, deals tableau before reserve, and conserves both decks', () => {
    const state = createGame(1)
    expect(state).toEqual(createGame(1))
    expect(state).not.toEqual(createGame(2))
    expect(deal(1).position.tableau).toEqual([[24], [44], [23], [10], [65], [61], [100], [60]])
    expect(cards(state)).toEqual(Array.from({ length: 104 }, (_, i) => i))
    expect(state.position.players.map(p => [p.reserve.length, p.stock.length, p.waste.length])).toEqual([[13, 35, 0], [13, 35, 0]])
    const high = (id: number) => rank(id) === 1 ? 14 : rank(id)
    expect(high(top(state.position.players[state.position.active].reserve)!))
      .toBeGreaterThan(high(top(state.position.players[1 - state.position.active].reserve)!))
  })

  it('treats Aces as high only when starting and appends every tied comparison card', () => {
    const tied = resolveStartingTie([
      personal({ reserve: [8], stock: [0, 3] }),
      personal({ reserve: [60], stock: [64, 55] }),
    ])
    expect(tied.starter).toBe(0)
    expect(tied.personal.map(p => p.reserve)).toEqual([[8, 3, 0], [60, 55, 64]])
    expect(tied.personal.map(p => p.stock)).toEqual([[], []])
    expect(resolveStartingTie([personal({ reserve: [0] }), personal({ reserve: [52] })]).starter).toBeNull()
  })

  it('enforces foundation order, suit, locked kings, and exposed sources', () => {
    const state = fixture()
    const tableau = [[1], [13], [0], [25], [], [], [], []]
    const foundations = [[52], [12], [], [], [], [], [], []]
    const view = publicPosition({ ...state.position, tableau, foundations })
    expect(canMove(view, move(table(0), foundation()))).toBe(true)
    expect(canMove(view, move(table(0), foundation(1)))).toBe(false)
    expect(canMove(view, move(table(1), foundation()))).toBe(false)
    expect(canMove(view, move(table(2), foundation(2)))).toBe(true)
    expect(canMove(view, move(foundation(0), table(4)))).toBe(false)
    expect(canMove(view, move(reserve(1), table(4)))).toBe(false)
    expect(canMove(view, move(waste(0), table(4)))).toBe(false)
    expect(canMove(view, move(table(4), table(5)))).toBe(false)
    expect(canMove(view, move(table(0), table(0)))).toBe(false)
  })

  it('uses shared alternating tableau from either side and ignores covered cards', () => {
    const state = fixture({ tableau: [[22, 8], [35], [22 + 52], [9], [], [], [], []] })
    const view = publicPosition(state.position)
    expect(canMove(view, move(table(0), table(2)))).toBe(true)
    expect(canMove(view, move(table(0), table(3)))).toBe(false)
    const after = place(state, table(0), table(2))
    expect(after.position.tableau[0]).toEqual([22])
    expect(after.position.tableau[2]).toEqual([74, 8])
    expect(cards(after)).toEqual(cards(state))
  })

  it('loads both adjacent ranks, rejects wrap and empty destinations, and retires an empty reserve', () => {
    let state = fixture({
      players: [personal({ reserve: [21], stock: [42] }), personal({ reserve: [20], stock: [44] })],
      tableau: [[72], [13], [25], [], [], [], [], []],
    })
    state = place(state, reserve(), reserve(1))
    expect(state.position.players[1].reserve).toEqual([20, 21])
    state = place(state, table(0), reserve(1))
    expect(state.position.players[1].reserve).toEqual([20, 21, 72])
    const view = publicPosition(state.position)
    expect(canMove(view, move(table(1), waste()))).toBe(false)
    expect(canMove(view, move(table(2), reserve(0)))).toBe(false)
    const reversed = { ...view, active: 1 as const }
    expect(canMove(reversed, move(reserve(1), reserve(0)))).toBe(false)
    expect(canMove(publicPosition({ ...state.position,
      players: [state.position.players[0], personal({ reserve: [65], stock: [44] })],
    }), move(table(2), reserve(1)))).toBe(false)
  })
})

describe('shortest public routes and chain transfers', () => {
  it('finds direct tableau foundation play before a longer route or ordinary reserve move', () => {
    const layout = routeBoard()
    layout.tableau[3] = [60]
    const board = publicPosition(fixture(layout).position)
    expect(findFoundationRoute(board)).toMatchObject({ kind: 'found', cost: 1, moves: [move(table(3), foundation())] })
  })

  it('finds indirect shared routes and loading routes with unit atomic cost', () => {
    const layout = routeBoard()
    const free = publicPosition(fixture(layout).position)
    expect(findFoundationRoute(free)).toMatchObject({ kind: 'found', cost: 2,
      moves: [move(table(0), table(1)), move(table(0), foundation())] })
    const full = publicPosition(fixture({
      ...layout, tableau: [layout.tableau[0], [12], [25], [38], [51], [24], [37], [10]],
      players: [personal({ stock: [42] }), personal({ stock: [44], waste: [21] })],
    }).position)
    expect(findFoundationRoute(full)).toMatchObject({ kind: 'found', cost: 2,
      moves: [move(table(0), waste()), move(table(0), foundation())] })
  })

  it('distinguishes a visited cycle from a budget or cancellation cutoff', () => {
    const board = publicPosition(fixture({
      tableau: [[9, 21], [22], [], [], [], [], [], []],
      players: [personal({ stock: [42] }), personal({ stock: [44] })],
    }).position)
    expect(findFoundationRoute(board, { budget: 1 }).kind).toBe('unknown')
    expect(findFoundationRoute(board, { cancelled: () => true })).toEqual({ kind: 'unknown', explored: 0 })
    expect(findFoundationRoute(board).kind).toBe('no-route')
  })

  it('does not search through hidden reserve ordering or reveal newly exposed cards in public search', () => {
    const layout = routeBoard()
    layout.tableau[0] = []
    const state = fixture({ ...layout, players: [
      personal({ reserve: [60, 20], stock: [42, 13] }), personal({ reserve: [50], stock: [44] }),
    ] })
    const modified = { ...state.position, players: [personal({ reserve: [61, 20], stock: [13, 42] }), state.position.players[1]] as const }
    expect(publicPosition(modified)).toEqual(publicPosition(state.position))
    expect(findFoundationRoute(publicPosition(state.position)).kind).toBe('no-route')
  })

  it('returns an exact three-move chain witness and rejects a saturated incompatible board', () => {
    const open = fixture({ tableau: [[8, 20], [], [], [], [], [], [], []] })
    expect(findChainTransfer(publicPosition(open.position), 0, 1, 2)).toMatchObject({ kind: 'found', cost: 3, moves: [
      move(table(0), table(2)), move(table(0), table(1)), move(table(2), table(1)),
    ] })
    const after = play(open, { kind: 'chain', from: 0, to: 1, count: 2 })
    expect(after.position.tableau[1]).toEqual([8, 20])
    expect(after.history[0]).toMatchObject({ kind: 'action', moves: [expect.anything(), expect.anything(), expect.anything()] })
    expect(cards(after)).toEqual(cards(open))
    const sealed = fixture({ tableau: [[8, 20], [22], [12], [25], [38], [51], [64], [77]] })
    expect(findChainTransfer(publicPosition(sealed.position), 0, 1, 2).kind).toBe('no-route')
    expect(applyAction(open, 0, { kind: 'chain', from: 0, to: 1, count: 2 }, { budget: 1 }))
      .toMatchObject({ kind: 'rejected', reason: 'search-unknown', state: open })
  })
})

describe('draw phase and end', () => {
  it('blocks draw while any direct reserve placement exists and permits a non-empty destination', () => {
    const state = fixture({ tableau: [[25], [], [], [], [], [], [], []] })
    expect(applyAction(state, 0, { kind: 'draw' })).toEqual({ kind: 'rejected', reason: 'reserve-gate', state })
    const after = place(state, reserve(), table(0))
    expect(after.position.tableau[0]).toEqual([25, 11])
    expect(after.position.phase).toBe('preDraw')
  })

  it('does not block a draw when the reserve could only load the opponent', () => {
    // The reserve queen of clubs fits only on the opponent's jack of clubs; no tableau top accepts it.
    const state = fixture({
      tableau: [[12], [38], [64], [90], [4], [5], [17], [18]],
      players: [personal({ reserve: [11], stock: [42] }), personal({ reserve: [10], stock: [44] })],
    })
    const view = publicPosition(state.position)
    expect(listMoves(view).some(m => m.from.kind === 'reserve' && m.to.kind === 'reserve')).toBe(true)
    expect(reserveObligations(view)).toEqual([])
    expect(play(state, { kind: 'draw' }).position.players[0].drawn).toBe(42)
  })

  it('allows only the drawn card, permits optional discard, and recycles oldest first', () => {
    const state = fixture({
      players: [personal({ waste: [42, 43, 45] }), personal({ stock: [44] })],
      tableau: [[9], ...emptySlots().slice(1)],
    })
    const shown = play(state, { kind: 'draw' })
    expect(shown.position.players[0]).toEqual(personal({ stock: [45, 43], drawn: 42 }))
    expect(getPlayerView(shown).phase).toBe('drawn')
    expect(applyAction(shown, 0, { kind: 'draw' })).toMatchObject({ kind: 'rejected', reason: 'wrong-phase' })
    expect(applyAction(shown, 0, { kind: 'move', move: move(table(0), table(1)) })).toMatchObject({ kind: 'rejected' })
    expect(listMoves(publicPosition(shown.position)).some(m => m.from.kind === 'drawn' && m.to.kind === 'tableau')).toBe(true)
    const discarded = play(shown, { kind: 'discard' })
    expect(discarded.position.players[0].waste).toEqual([42])
    expect(discarded.position.active).toBe(1)
    expect(discarded.discardWindow).toBeUndefined()
    expect(cards(discarded)).toEqual(cards(state))
  })

  it('reinstates the reserve draw gate immediately after playing the drawn card', () => {
    const state = fixture({
      tableau: [[12], [25], [38], [51], [64], [77], [90], [103]],
      players: [personal({ reserve: [10], stock: [42, 24] }), personal({ stock: [44] })],
    })
    const shown = play(state, { kind: 'draw' })
    const played = place(shown, drawn(), table(0))
    expect(played.position.phase).toBe('preDraw')
    expect(applyAction(played, 0, { kind: 'draw' })).toMatchObject({ kind: 'rejected', reason: 'reserve-gate' })
    expect(place(played, reserve(), table(0)).position.tableau[0]).toEqual([12, 24, 10])
    expect(cards(played)).toEqual(cards(state))
  })

  it('returns to reserve priority on playing a drawn card and wins only once all personal cards are gone', () => {
    const state = fixture({ players: [personal({ stock: [42] }), personal({ stock: [44] })] })
    const shown = play(state, { kind: 'draw' })
    expect(shown.end).toBeUndefined()
    const after = place(shown, drawn(), table(0))
    expect(after.position.phase).toBe('preDraw')
    expect(after.end).toEqual({ kind: 'win', player: 0 })
    expect(cards(after)).toEqual(cards(state))
    expect(applyAction(after, 0, { kind: 'draw' })).toMatchObject({ kind: 'rejected', reason: 'wrong-phase' })
  })

  it('handles explicit blocked turns and a provisional repetition draw', () => {
    const state = fixture({ tableau: [[12], [25], [38], [51], [64], [77], [90], [103]],
      players: [personal({ reserve: [99] }), personal({ reserve: [47] })],
    })
    expect(applyAction(fixture(), 0, { kind: 'pass' })).toMatchObject({ kind: 'rejected', reason: 'cannot-pass' })
    let loop = state
    for (let i = 0; i < 5; i++) loop = play(loop, { kind: 'pass' })
    expect(loop.end).toEqual({ kind: 'draw', reason: 'repetition' })
    expect(cards(loop)).toEqual(cards(state))
  })

  it('conserves 104 unique IDs through an uninterrupted series of seeded actions', () => {
    let state = createGame(23)
    const original = cards(state)
    for (let step = 0; step < 120 && !state.end; step++) {
      const view = publicPosition(state.position)
      const moves = listMoves(view)
      const direct = moves.find(m => m.to.kind === 'foundation') ?? moves.find(m => m.from.kind === 'reserve')
      let action: Action = direct ? { kind: 'move', move: direct }
        : view.phase === 'drawn' ? { kind: 'discard' } : { kind: 'draw' }
      let next = applyAction(state, view.active, action)
      if (next.kind === 'rejected') next = applyAction(state, view.active, { kind: 'pass' })
      state = accepted(next)
      expect(cards(state)).toEqual(original)
    }
    expect(state.history.length).toBeGreaterThan(40)
  })
})
