import { deal, other, players } from './deck'
import { canMove, isAceViolation, listMoves, moveLive, movePublic, publicPosition, moveKey, reserveObligations, updatePersonal } from './moves'
import { findChainTransfer, findFoundationRoute, type SearchOptions } from './search'
import type { Action, End, Move, Pair, Player, Position, PublicPosition } from './types'

export * from './types'
export { deal, rank, red, resolveStartingTie, suit, top } from './deck'
export { canMove, listMoves, movePublic, publicPosition, reserveObligations, tableauSlot } from './moves'
export { findChainTransfer, findFoundationRoute, type SearchOptions, type SearchResult } from './search'

type LiveEntry = {
  readonly kind: 'action'; readonly actor: Player; readonly action: Action
  readonly before: Position; readonly moves: readonly Move[]
}
/** A live action no TOUCH call can dispute any more: its board before is dropped to keep the state small (see `settle`). */
type PastEntry = Omit<LiveEntry, 'before'>
type TouchEntry = {
  readonly kind: 'touch'; readonly actor: Player; readonly outcome: 'correct' | 'wrong'
  readonly baseline: number; readonly moves: readonly Move[]; readonly retained: boolean
  /** Why the computer ruled as it did, for the players to read: the reason, the shortest route it found and the routes' lengths. */
  readonly ruling?: Ruling
}
export type Ruling = {
  readonly reason: 'missed' | 'no-foundation' | 'not-shortest' | 'original-as-short'
  readonly shortest?: number; readonly proved: number; readonly original: number
}
type Entry = LiveEntry | PastEntry | TouchEntry
type Proof = {
  readonly challenger: Player
  readonly baseline: number
  readonly original: readonly LiveEntry[]
  readonly board: PublicPosition
  readonly moves: readonly Move[]
  readonly closed: boolean
  readonly foundation: boolean
}
type DiscardWindow = { readonly start: number; readonly actor: Player }
export type GameState = {
  readonly position: Position
  readonly history: readonly Entry[]
  readonly wrongCalls: Pair<number>
  readonly proof?: Proof
  readonly end?: End
  readonly turnStart: number
  readonly discardWindow?: DiscardWindow
  readonly boundaries: Readonly<Record<string, number>>
  readonly repeatLimit: number | null
}
type Reason = 'not-active' | 'wrong-phase' | 'structural' | 'reserve-gate' | 'search-unknown' | 'cannot-pass'
  | 'no-dispute' | 'calls-exhausted' | 'invalid-baseline'

export type Transition =
  | { readonly kind: 'accepted'; readonly state: GameState }
  | { readonly kind: 'rejected'; readonly state: GameState; readonly reason: Reason }

const accept = (state: GameState): Transition => ({ kind: 'accepted', state })
const reject = (state: GameState, reason: Reason): Transition => ({ kind: 'rejected', state, reason })

/** Create a seeded round. Set repeatLimit to null to disable the provisional repetition draw. */
export function createGame(seed: number | (() => number), options: { repeatLimit?: number | null } = {}): GameState {
  const { position, starter } = deal(seed)
  const repeatLimit = options.repeatLimit === null ? null
    : Number.isSafeInteger(options.repeatLimit) && options.repeatLimit! >= 2 ? options.repeatLimit! : 3
  const state: GameState = { position, history: [], wrongCalls: [0, 0], turnStart: 0, boundaries: {}, repeatLimit }
  return starter === null ? { ...state, end: { kind: 'unresolved', reason: 'starting-tie-exhaustion' } } : boundary(state)
}

/** Return public cards, counts, and a redacted audit log. The interrupted board stays concealed during proof. */
export function getPlayerView(state: GameState) {
  const { proof, end } = state
  return {
    position: proof ? structuredClone(proof.board) : publicPosition(state.position),
    phase: end ? 'ended' as const : proof ? 'proof' as const : state.position.phase,
    end, wrongCalls: [...state.wrongCalls] as Pair<number>,
    proof: proof && { challenger: proof.challenger, baseline: proof.baseline, moves: structuredClone(proof.moves), closed: proof.closed },
    history: state.history.map(entry => entry.kind === 'touch' ? structuredClone(entry)
      : { kind: 'action' as const, actor: entry.actor, action: structuredClone(entry.action), moves: structuredClone(entry.moves) }),
  }
}

/** A short digest of a text (two 53-bit string hashes), so repetition keys stay small. */
function digest(text: string): string {
  const hash = (seed: number) => {
    let h1 = 0xdeadbeef ^ seed, h2 = 0x41c6ce57 ^ seed
    for (let i = 0; i < text.length; i++) {
      const c = text.charCodeAt(i)
      h1 = Math.imul(h1 ^ c, 2654435761); h2 = Math.imul(h2 ^ c, 1597334677)
    }
    h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909)
    h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909)
    return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36)
  }
  return hash(0) + '.' + hash(7)
}
/**
 * Drop the stored boards of actions no TOUCH call can reach any more (before the current turn and any open discard
 * window), so the saved state does not grow by a whole board with every action of the game.
 */
function settle(state: GameState): GameState {
  const keep = Math.min(state.turnStart, state.discardWindow?.start ?? Infinity)
  let history: Entry[] | undefined
  for (let i = keep - 1; i >= 0; i--) {
    const entry = state.history[i]
    if (entry.kind !== 'action') continue
    if (!('before' in entry)) break
    history ??= [...state.history]
    const { before: _, ...rest } = entry
    history[i] = rest
  }
  return history ? { ...state, history } : state
}

function boundary(state: GameState): GameState {
  if (state.repeatLimit === null) return state
  const { players, tableau, foundations, active, phase } = state.position
  const key = digest(JSON.stringify([players, tableau, foundations, active, phase, state.wrongCalls]))
  const count = (state.boundaries[key] ?? 0) + 1
  return { ...state, boundaries: { ...state.boundaries, [key]: count },
    end: count >= state.repeatLimit ? { kind: 'draw', reason: 'repetition' } : undefined }
}
function victory(state: GameState): GameState {
  const winner = players.find(player => {
    const p = state.position.players[player]
    return !p.reserve.length && !p.stock.length && !p.waste.length && p.drawn === null
  })
  return winner === undefined ? state : { ...state, end: { kind: 'win', player: winner } }
}
function transfer(state: GameState, discardWindow?: DiscardWindow): GameState {
  const next: GameState = settle({ ...state, position: { ...state.position, active: other(state.position.active), phase: 'preDraw' },
    turnStart: state.history.length, discardWindow })
  // A challengeable discard has transferred control, but its boundary is not final yet.
  return discardWindow ? next : boundary(next)
}

function draw(position: Position): Position {
  const player = position.active
  const p = position.players[player]
  const stock = p.stock.length ? p.stock : [...p.waste].reverse()
  const waste = p.stock.length ? p.waste : []
  const card = stock.at(-1)!
  return { ...updatePersonal(position, player, { ...p, stock: stock.slice(0, -1), waste, drawn: card }), phase: 'drawn' }
}
function wasteDrawn(position: Position): Position {
  const player = position.active
  const p = position.players[player]
  if (p.drawn === null) return position
  return { ...updatePersonal(position, player, { ...p, drawn: null, waste: [...p.waste, p.drawn] }), phase: 'preDraw' }
}

/** Apply a deliberate live action. Structural failures and the direct reserve draw gate do not enter history. */
export function applyAction(state: GameState, actor: Player, action: Action, options: SearchOptions = {}): Transition {
  if (state.proof || state.end) return reject(state, 'wrong-phase')
  const before = state.position
  if (actor !== before.active) return reject(state, 'not-active')
  const view = publicPosition(before)
  const p = before.players[actor]
  let position = before
  let moves: readonly Move[] = []
  switch (action.kind) {
    case 'move':
      if (!canMove(view, action.move)) return reject(state, 'structural')
      moves = [action.move]
      position = moveLive(before, action.move)
      break
    case 'chain': {
      if (before.phase !== 'preDraw') return reject(state, 'wrong-phase')
      const chain = findChainTransfer(view, action.from, action.to, action.count, options)
      if (chain.kind === 'unknown') return reject(state, 'search-unknown')
      if (chain.kind !== 'found') return reject(state, 'structural')
      moves = chain.moves
      position = moves.reduce(moveLive, before)
      break
    }
    case 'draw': {
      if (before.phase !== 'preDraw') return reject(state, 'wrong-phase')
      if (!p.stock.length && !p.waste.length) return reject(state, 'structural')
      if (reserveObligations(view).length) return reject(state, 'reserve-gate')
      position = draw(before)
      break
    }
    case 'discard':
      if (before.phase !== 'drawn' || p.drawn === null) return reject(state, 'wrong-phase')
      position = wasteDrawn(before)
      break
    case 'pass': {
      if (before.phase !== 'preDraw' || p.stock.length || p.waste.length
        || reserveObligations(view).length) return reject(state, 'cannot-pass')
      const route = findFoundationRoute(view, options)
      if (route.kind === 'unknown') return reject(state, 'search-unknown')
      if (route.kind === 'found') return reject(state, 'cannot-pass')
      break
    }
  }
  if (state.discardWindow) {
    state = boundary({ ...state, discardWindow: undefined })
    if (state.end) return accept(state)
  }
  const stored = structuredClone(action)
  const entry: LiveEntry = { kind: 'action', actor, before, action: stored, moves: structuredClone(moves) }
  const next = victory({ ...state, position, discardWindow: undefined, history: [...state.history, entry] })
  if (next.end) return accept(next)
  if (action.kind === 'discard') {
    const missed = listMoves(view).some(move => move.to.kind === 'foundation')
    return accept(transfer(next, missed ? { start: state.turnStart, actor } : undefined))
  }
  return accept(action.kind === 'pass' ? transfer(next) : next)
}

/** Whether the active player has not acted yet in this turn (the turn clock of online tables runs only then). */
export function awaitingTurn(state: GameState): boolean {
  return !state.proof && !state.end && state.position.phase === 'preDraw' && state.history.length === state.turnStart
}

/**
 * The active player ran out of time before acting: the turn passes to the opponent without a move.
 * A pending discard window closes first, as it would on any action. A skipped turn is not a repetition
 * boundary, so two idle players reach the missed-turn limit instead of a repetition draw.
 */
export function skipTurn(state: GameState): GameState {
  if (!awaitingTurn(state)) return state
  if (state.discardWindow) {
    state = boundary({ ...state, discardWindow: undefined })
    if (state.end) return state
  }
  return settle({ ...state, position: { ...state.position, active: other(state.position.active), phase: 'preDraw' }, turnStart: state.history.length })
}

const endsRoute = (entry: LiveEntry) =>
  entry.action.kind === 'draw' || entry.action.kind === 'discard' || entry.action.kind === 'pass'
    || entry.moves.some(move => move.to.kind === 'foundation' || move.from.kind === 'drawn')

/** Start a demonstration from a live decision index. By default challenge the latest uninterrupted route. */
export function callTouch(state: GameState, challenger: Player, baseline?: number): Transition {
  if (state.proof || state.end) return reject(state, 'wrong-phase')
  if (state.wrongCalls[challenger] >= 3) return reject(state, 'calls-exhausted')
  const actor = state.discardWindow?.actor ?? state.position.active
  if (challenger !== other(actor)) return reject(state, 'not-active')
  const start = state.discardWindow?.start ?? state.turnStart
  const decisions = state.history.map((entry, index) => ({ entry, index })).slice(start)
    .filter((record): record is { entry: LiveEntry; index: number } => record.entry.kind === 'action' && 'before' in record.entry && record.entry.actor === actor)
  if (!decisions.length) return reject(state, 'no-dispute')
  let latestBoundary = decisions.length - 2
  while (latestBoundary >= 0 && !endsRoute(decisions[latestBoundary].entry)) latestBoundary--
  const first = baseline === undefined ? latestBoundary + 1 : decisions.findIndex(({ index }) => index === baseline)
  if (first < 0) return reject(state, 'invalid-baseline')
  const route = decisions.slice(first)
  return accept({ ...state, proof: {
    challenger, baseline: route[0].index, original: route.map(({ entry }) => entry),
    board: publicPosition(route[0].entry.before), moves: [], closed: false, foundation: false,
  } })
}

/** Demonstrate one atomic move using the original player's public permissions. */
export function demonstrate(state: GameState, challenger: Player, move: Move): Transition {
  const proof = state.proof
  if (!proof || proof.closed) return reject(state, 'wrong-phase')
  if (proof.challenger !== challenger) return reject(state, 'not-active')
  if (!canMove(proof.board, move) || isAceViolation(proof.board, move)) return reject(state, 'structural')
  const next = movePublic(proof.board, move)
  const foundation = move.to.kind === 'foundation'
  return accept({ ...state, proof: { ...proof, board: next.position, moves: [...proof.moves, structuredClone(move)],
    closed: foundation || next.hidden || proof.board.phase === 'drawn', foundation } })
}

function originalWasShortest(proof: Proof, shortest: number, options: SearchOptions): boolean | 'unknown' {
  let board = publicPosition(proof.original[0].before)
  let spent = 0
  for (const entry of proof.original) {
    if (!entry.moves.length) return false
    for (const move of entry.moves) {
      if (isAceViolation(board, move)) return false
      spent++
      if (move.to.kind === 'foundation') return spent <= shortest
      if (spent >= shortest || board.phase === 'drawn') return false
      const next = movePublic(board, move)
      if (next.hidden) return false
      board = next.position
    }
  }
  // A still-in-progress equal shortest prefix is not a missed opportunity.
  const continuation = findFoundationRoute(board, options)
  return continuation.kind === 'unknown' ? 'unknown'
    : continuation.kind === 'found' && spent + continuation.cost <= shortest
}

function recordProof(state: GameState, proof: Proof, outcome: TouchEntry['outcome'], retained: boolean, ruling?: Ruling): readonly Entry[] {
  return [...state.history, { kind: 'touch', actor: proof.challenger, baseline: proof.baseline, moves: proof.moves, outcome, retained, ...(ruling ? { ruling } : {}) }]
}

/** Resolve a submitted demonstration. An inconclusive bounded search leaves proof open and charges nothing. */
export function finishProof(state: GameState, challenger: Player, options: SearchOptions = {}): Transition {
  const proof = state.proof
  if (!proof) return reject(state, 'wrong-phase')
  if (proof.challenger !== challenger) return reject(state, 'not-active')
  const baseline = proof.original[0].before
  const originalLength = proof.original.reduce((n, entry) => n + entry.moves.length, 0)
  const ruled = (reason: Ruling['reason'], shortest?: number): Ruling =>
    ({ reason, ...(shortest === undefined ? {} : { shortest }), proved: proof.moves.length, original: originalLength })
  const wrong = (ruling: Ruling) => {
    const counts: [number, number] = [...state.wrongCalls]
    counts[challenger]++
    return accept({ ...state, proof: undefined, wrongCalls: counts, history: recordProof(state, proof, 'wrong', false, ruling) })
  }
  if (!proof.foundation) return wrong(ruled('no-foundation'))
  const shortest = findFoundationRoute(publicPosition(baseline), options)
  if (shortest.kind === 'unknown') return reject(state, 'search-unknown')
  if (shortest.kind !== 'found' || shortest.cost !== proof.moves.length) return wrong(ruled('not-shortest', shortest.kind === 'found' ? shortest.cost : undefined))
  const original = originalWasShortest(proof, shortest.cost, options)
  if (original === 'unknown') return reject(state, 'search-unknown')
  if (original) return wrong(ruled('original-as-short', shortest.cost))

  // Roll back to the disputed decision. An exposed draw is spent and remains public in waste.
  let restored = baseline
  const firstTerminal = proof.original.find(endsRoute)
  if (firstTerminal?.action.kind === 'draw') restored = draw(restored)
  restored = wasteDrawn(restored)
  let next: Position = { ...restored, active: challenger, phase: 'preDraw' }
  let simulated = publicPosition(next)
  const replayable = proof.moves.every((move, index) => {
    if (!canMove(simulated, move) || isAceViolation(simulated, move)) return false
    const step = movePublic(simulated, move)
    simulated = step.position
    return !step.hidden || index === proof.moves.length - 1
  })
  let retained = false
  if (replayable) {
    const alternative = findFoundationRoute(publicPosition(next), options)
    if (alternative.kind === 'unknown') return reject(state, 'search-unknown')
    retained = alternative.kind === 'found' && alternative.cost === proof.moves.length
    if (retained) next = proof.moves.reduce(moveLive, next)
  }
  const history = recordProof(state, proof, 'correct', retained, ruled('missed', shortest.cost))
  const settled = victory(settle({ ...state, position: next, history, proof: undefined, discardWindow: undefined, turnStart: history.length }))
  return accept(settled.end ? settled : boundary(settled))
}

export { moveKey }
