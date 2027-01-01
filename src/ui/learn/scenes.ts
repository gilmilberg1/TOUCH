import type { GameState, Player, Position } from '../../engine'

/** The stages of the guided tutorial, one idea each, in the order a new player needs them. The names are translation keys and the saved checkpoint. */
export const stages = ['The goal', 'The center', 'The sides', 'Not allowed', 'Clearing a place', 'A run of cards', 'Loading your opponent',
  'The way to the center', 'The order', 'The stock', 'When a pile runs out', 'TOUCH', 'A hidden miss', 'A short game',
  // After the rules: how the table is handled.
  'Tap and place', 'Two quick taps', 'A quick flick', 'Hint and Undo'] as const

const SUITS = 'CDSH', RANKS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K']
/** '10H' to a card id. A trailing ' is the card of the second deck. */
export function cardId(name: string): number {
  const second = name.endsWith("'"), plain = second ? name.slice(0, -1) : name
  return SUITS.indexOf(plain.at(-1)!) * 13 + RANKS.indexOf(plain.slice(0, -1)) + (second ? 52 : 0)
}
export const cardIds = (names = '') => names.trim() ? names.trim().split(/\s+/).map(cardId) : []
/** A center pile from the ace up to `to`. */
const upTo = (suitName: string, to: number) => RANKS.slice(0, to).map(r => cardId(r + suitName))

/** Piles are written bottom to top, so the last card is the one in play. `side` lists the left column from the top, then the right. */
type Layout = {
  reserve?: string; stock?: string; waste?: string; partner?: string; partnerStock?: string; partnerWaste?: string
  side: readonly string[]; center: readonly (readonly number[])[]; active?: Player; phase?: Position['phase']
}
function scene({ reserve, stock, waste, partner, partnerStock, partnerWaste, side, center, active = 0, phase = 'preDraw' }: Layout): GameState {
  return {
    position: {
      players: [
        { reserve: cardIds(reserve), stock: cardIds(stock), waste: cardIds(waste), drawn: null },
        { reserve: cardIds(partner), stock: cardIds(partnerStock), waste: cardIds(partnerWaste), drawn: null },
      ],
      tableau: side.map(cardIds),
      foundations: Array.from({ length: 8 }, (_, i) => center[i] ?? []),
      active, phase,
    },
    history: [], wrongCalls: [0, 0], turnStart: 0, boundaries: {}, repeatLimit: null,
  }
}

const PARTNER = { partner: "4H' QH' 6H'", partnerStock: "2D' 3D' 4D'" }

/** Every table of the tutorial. In each one the taught move is the only good move (tests/tutorial.test.ts). */
export const scenes = {
  // The end of a game: four hearts are left, and all of them climb to the center.
  goal: () => scene({ reserve: 'KH QH JH 10H', partner: "2C' 4C' 7C'", partnerStock: "6C' 8C' 10D'",
    side: ["2S'", "4S'", "5S'", "6S'", "7S'", "8S'", "9S'", "3S'"], center: [upTo('H', 9), upTo('D', 6), upTo('C', 3)] }),
  center: () => scene({ reserve: 'AS 3D 3C 2C AC', stock: '6H 9D KH', partner: "2C' 4C' 7C'", partnerStock: "6C' 8C' 10D'",
    side: ["5S'", "7S'", "9S'", "QS'", "5C'", "3S'", "9C'", "QC'"], center: [[], upTo('D', 2), upTo('H', 4)] }),
  sides: () => scene({ reserve: '2S 10S 7H 8C', stock: '6H 9C KH', partner: "4H' QH' JD'", partnerStock: PARTNER.partnerStock,
    side: ['8D', 'JH', "5C'", '9D', 'KS', "3S'", "5D'", "5S'"], center: [upTo('S', 1), upTo('D', 3), upTo('C', 1)] }),
  // A black nine with three wrong places and one right one; then a red six the same way.
  wrong: () => scene({ ...PARTNER, reserve: 'KC 6D 9S', stock: '3S 8S QH',
    side: ["10C'", "JH'", "7D'", "10D'", "7S'", "3C'", "KS'", "5S'"], center: [upTo('H', 8), upTo('D', 3), upTo('C', 1)] }),
  // The king fits nowhere until a side card moves over and leaves its place empty.
  clearWatch: () => scene({ ...PARTNER, reserve: 'QH 4H KS', stock: '6S 2C 7C',
    side: ["7C'", "QC'", "3C'", "8D'", "KS'", "5S'", "10S'", "2S'"], center: [upTo('S', 3), upTo('D', 2), upTo('C', 1)] }),
  clear: () => scene({ ...PARTNER, reserve: '9C QD', stock: '6S 2H 7C',
    side: ["3S'", "10H'", "6C'", "8C'", "9S'", "2C'", "JD'", "5S'"], center: [upTo('S', 3), upTo('D', 2), upTo('C', 3)] }),
  // Every empty place carries one more card of a run.
  runWatch: () => scene({ ...PARTNER, reserve: '4H KH', stock: '6S 2H 7C',
    side: ["8S' 7D'", "QC'", "3C'", "9H'", "KS'", '', "5S'", "10S'"], center: [upTo('S', 3), upTo('D', 2), upTo('C', 1)] }),
  run: () => scene({ ...PARTNER, reserve: '4H KH', stock: '6S 2H 7C',
    side: ["QC'", "JH'", '', "3C'", "KS'", "5S'", "10C' 9D' 8S'", ''], center: [upTo('S', 3), upTo('D', 2), upTo('C', 1)] }),
  loadWatch: () => scene({ reserve: 'KH 5S 6H', stock: '4S 2D 7C', partner: "4C' QS' 7H'", partnerStock: PARTNER.partnerStock, partnerWaste: "2C' 10C'",
    side: ["QC'", "JC'", "3C'", "9S'", "KS'", "3S'", "10S'", "8D'"], center: [upTo('S', 3), upTo('C', 1)] }),
  load: () => scene({ reserve: 'KS 4C 10D', stock: '4S 2D 7C', partner: "4H' QS' 9D'", partnerStock: PARTNER.partnerStock, partnerWaste: "2H' 5C'",
    side: ["QC'", "7S'", "3C'", "9S'", "JD'", "3S'", "10S'", "8S'"], center: [upTo('S', 3), upTo('C', 1)] }),
  // The next card of a center pile lies under another card, which was laid on it by the rule of the sides.
  wayWatch: () => scene({ ...PARTNER, reserve: '2H KD', stock: '6S 8H 9C',
    side: ["QC'", "7C' 6D'", "3S'", "10D'", "KS'", "7S'", "5S'", "QD'"], center: [upTo('S', 3), upTo('D', 2), upTo('C', 6)] }),
  way: () => scene({ ...PARTNER, reserve: "2H' KD", stock: '6S 8C 7C',
    side: ["9D'", "3C'", "7S'", "QC'", "9H' 8S'", "KS'", "2S'", "JC'"], center: [upTo('S', 3), upTo('D', 2), upTo('H', 8)] }),
  wayRival: () => scene({ reserve: '2H KD', stock: '6C 10H 7C', partner: "4H' QS' 7H'", partnerStock: PARTNER.partnerStock,
    side: ["QC'", "5S'", "9S' 8H'", "7S'", "KS'", "4C'", "JS'", "QD'"], center: [upTo('S', 8), upTo('D', 4), upTo('C', 1)] }),
  orderWatch: () => scene({ ...PARTNER, reserve: '6S 7H 9C', stock: 'QH 2C 7C',
    side: ["8D'", '4S', "QC'", '10D', "JH'", "6C'", "2S'", "KS'"], center: [upTo('S', 3), upTo('D', 2), upTo('C', 1)] }),
  order: () => scene({ ...PARTNER, reserve: '7C 7H 9S', stock: 'QH 2C 6S',
    side: ['10H', '6C 5D', "QC'", "3C'", 'KS', "KS'", "2S'", "JC'"], center: [upTo('S', 3), upTo('D', 4), upTo('C', 1)] }),
  stock: () => scene({ ...PARTNER, reserve: '9C 2S QC', stock: '3S 8S KH 6D 9S',
    side: ["2S'", '7C', "KS'", '10H', "QS'", "4C'", "QC'", "4S'"], center: [upTo('H', 4), upTo('D', 3), upTo('C', 1)] }),
  // The last reserve card, no stock, and a waste to turn over: its oldest card comes first.
  out: () => scene({ ...PARTNER, reserve: '9D', waste: '5S 8C 3H',
    side: ["10S'", "QC'", "3C'", "JC'", "KS'", "6D'", "2S'", "8S'"], center: [upTo('S', 3), upTo('D', 2), upTo('C', 1)] }),
  touchWatch: () => scene({ reserve: '9C 2S QC', stock: '3S 8S KH', partner: '7D 9D 2H', partnerStock: PARTNER.partnerStock, active: 1,
    side: ["8S'", "6C'", "3S'", "KS'", "10S'", "QS'", "5S'", "8C'"], center: [upTo('H', 1), upTo('D', 4), upTo('C', 1)] }),
  touch: () => scene({ reserve: '9C 2S QC', stock: '3S 8S KH', partner: '7D 9D 5D', partnerStock: PARTNER.partnerStock, active: 1,
    side: ['6C', "10C'", "3S'", "KS'", "10S'", "QS'", "5S'", "8S'"], center: [upTo('H', 2), upTo('D', 4), upTo('C', 1)] }),
  // The partner plays a side card although a center card lies under just one other.
  hidden: () => scene({ reserve: '9C 2S QC', stock: '3S 8S KH', partner: "7D 9D JH'", partnerStock: PARTNER.partnerStock, active: 1,
    side: ["QS'", "6C'", "8H' 7C'", "KS'", "JC'", "8S'", "8D'", "5S'"], center: [upTo('H', 7), upTo('D', 4), upTo('C', 1)] }),
  // A short game with every idea in it: both ways to the center, clearing, loading and being loaded, the waste turning over, and one miss.
  game: () => scene({ reserve: "JC QC' 7H 7H'", stock: 'QS JH', partner: "5C' 9H' 10C 6C", partnerStock: "2C' 8D 8H 8S' QD' QS'", partnerWaste: "3H'",
    side: ["JS'", "5S'", '9C', 'KH', "JC'", "5D' 4C'", "5C 4H'", "9S'"], center: [upTo('C', 4), upTo('H', 6), upTo('D', 7), upTo('S', 5)] }),
  // The handling. Cards to lay by two taps, and a run held by its bottom card.
  taps: () => scene({ ...PARTNER, reserve: 'KH 5D 8C', stock: '6S 2H 7C',
    side: ["9H'", "3C'", "6S'", "JH'", "KS'", "2S'", "10C' 9D'", ''], center: [upTo('S', 3), upTo('D', 2), upTo('C', 1)] }),
  // A long pile to open, and two empty places for two cards of the player's.
  twice: () => scene({ ...PARTNER, reserve: 'QC 9S KH', stock: '6S 2H 7C',
    side: ["QS'", "3C'", "5S'", "JH' 10C' 9D' 8S' 7H' 6C'", "10S'", '', "2S'", ''], center: [upTo('S', 3), upTo('D', 2), upTo('C', 1)] }),
  // A drawn card with no place.
  flickWatch: () => scene({ ...PARTNER, reserve: 'KH QC', stock: '2H 8C 9S',
    side: ["10C'", "3C'", "9H'", "6S'", "KS'", "2S'", "8D'", "JS'"], center: [upTo('S', 3), upTo('D', 2), upTo('C', 1)] }),
  flick: () => scene({ ...PARTNER, reserve: 'KH QC', stock: '2H 9S 4C',
    side: ["10C'", "3C'", "9H'", "6S'", "KS'", "2S'", "8D'", "JS'"], center: [upTo('S', 3), upTo('D', 2), upTo('C', 1)] }),
  buttons: () => scene({ ...PARTNER, reserve: "QC KH' 7H", stock: '2H 9S 4C',
    side: ["8S'", "3C'", "10D'", "6S'", "KS'", "2S'", "JD'", "5S'"], center: [upTo('S', 3), upTo('D', 2), upTo('C', 1)] }),
} satisfies Record<string, () => GameState>
export type SceneName = keyof typeof scenes

/** Jacks, queens and kings stay out of the example rows, so four small cards read at a glance. */
export const examples = { center: cardIds('AC 2C 3C 4C'), sides: cardIds('9D 8C 7H 6S') }
