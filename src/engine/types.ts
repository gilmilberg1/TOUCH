export type Player = 0 | 1
export type Pair<T> = readonly [T, T]
export type Card = number
export type Pile = readonly Card[]
export type Slot =
  | { readonly kind: 'tableau' | 'foundation'; readonly index: number }
  | { readonly kind: 'reserve' | 'waste' | 'drawn'; readonly player: Player }
export type Move = { readonly from: Slot; readonly to: Slot }
export type Action =
  | { readonly kind: 'move'; readonly move: Move }
  | { readonly kind: 'chain'; readonly from: number; readonly to: number; readonly count: number }
  | { readonly kind: 'draw' | 'discard' | 'pass' }

export type Personal = {
  readonly reserve: Pile
  readonly stock: Pile
  readonly waste: Pile
  readonly drawn: Card | null
}
export type Board<P> = {
  readonly players: Pair<P>
  readonly tableau: readonly Pile[]
  readonly foundations: readonly Pile[]
  readonly active: Player
  readonly phase: 'preDraw' | 'drawn'
}
export type Position = Board<Personal>
export type VisiblePersonal = {
  readonly reserve: Card | null
  readonly reserveCount: number
  readonly stockCount: number
  readonly waste: Card | null
  readonly wasteCount: number
  readonly drawn: Card | null
}
export type PublicPosition = Board<VisiblePersonal>
export type End =
  | { readonly kind: 'win'; readonly player: Player }
  | { readonly kind: 'draw'; readonly reason: 'repetition' }
  | { readonly kind: 'unresolved'; readonly reason: 'starting-tie-exhaustion' }
