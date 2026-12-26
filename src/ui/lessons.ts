import type { End, GameState, Pair, Personal, Pile, Player, Position } from '../engine'
import { introState } from './intro'
import type { Command, Screen } from './session'

/**
 * Guided tutorial lessons. A "watch" lesson only explains; a "task" lesson gives the
 * player a real position and waits until their own move satisfies `done`.
 * Card ids: rank = id % 13 + 1, suit = floor(id / 13) % 4 (clubs, diamonds, spades, hearts).
 */
export type Lesson = {
  title: string
  body: string
  /** Short instruction shown with a play marker while the task is open. */
  task?: string
  /** Elements to spotlight. The first match gets the dimming spotlight; the rest a ring. */
  target: string
  state: GameState
  /** Moves the partner makes before the player acts (played as the active partner). */
  setup?: readonly Command[]
  /** Commands that are refused in this lesson, with the hint shown instead. */
  guard?: (command: Command, view: Screen) => string | undefined
  done?: (view: Screen, message: string) => boolean
  independent?: boolean
  intro?: boolean
  solution?: string
  praise?: string
}

const personal = (reserve: Pile, stock: Pile, waste: Pile = [], drawn: number | null = null): Personal => ({ reserve, stock, waste, drawn })
const cards = (length: number, from: number) => Array.from({ length }, (_, index) => from + index)
const empty = () => Array.from({ length: 8 }, (): number[] => [])
const mine = () => personal(cards(13, 78), cards(13, 91))
const theirs = () => personal(cards(13, 52), cards(13, 65))
const baseTableau = () => [[3], [16], [29], [42], [7], [20], [33], [46]]

function state({ players, tableau, foundations, active = 0, phase = 'preDraw', end }: {
  players?: Pair<Personal>; tableau?: readonly Pile[]; foundations?: readonly Pile[]
  active?: Player; phase?: Position['phase']; end?: End
} = {}): GameState {
  return {
    position: {
      players: players ?? [mine(), theirs()],
      tableau: tableau ?? baseTableau(),
      foundations: foundations ?? empty(), active, phase,
    },
    history: [], wrongCalls: [0, 0], turnStart: 0, boundaries: {}, repeatLimit: null, end,
  }
}
const slot = (...keys: string[]) => keys.map(key => `:is(.lane, .foundation-slot)[data-slot="${key}"]`).join(', ')
const mySeat = '.surface>.seat:last-of-type'

function touchLesson(): Lesson {
  // The partner skips a two-step foundation route (8♦ aside, then 9♣ up) and plays the queen instead.
  const tableau = empty(); tableau[3] = [8, 20]
  const foundations = empty(); foundations[4] = cards(8, 0)
  return {
    title: 'Call TOUCH',
    body: 'Your partner just played a queen. Did they miss a route to the center?',
    independent: true,
    task: 'Find and prove the shortest route on your own.',
    solution: 'Tap Call TOUCH, show the route (8♦ to an empty pile, 9♣ to the foundation), then Submit proof.',
    target: `footer .touch, ${slot('tableau-3', 'tableau-2', 'foundation-4')}`,
    state: state({ players: [personal([50], [44]), personal([11], [42])], tableau, foundations, active: 1 }),
    setup: [{ kind: 'play', action: { kind: 'move', move: { from: { kind: 'reserve', player: 1 }, to: { kind: 'tableau', index: 4 } } } }],
    guard: (command, view) => !view.proof && command.kind === 'play' ? 'It is your partner’s turn. Tap Call TOUCH first.' : undefined,
    done: (_, message) => message.startsWith('Correct TOUCH'),
    praise: 'Correct TOUCH! The turn is yours. Each player may make only three incorrect calls, so call when you are sure.',
  }
}

export const lessons: readonly Lesson[] = [
  {
    title: 'Welcome to TOUCH',
    body: 'Two players race on one shared table. Be the first to empty your reserve, stock and waste. In the next few lessons you will make every move yourself.',
    target: `${mySeat} .personal`,
    state: state(),
  },
  {
    title: 'Your side of the table',
    body: 'Your stock, waste and reserve are always closest to you. The highlighted name shows whose turn it is.',
    target: `${mySeat} .personal`,
    state: state(),
  },
  {
    title: 'Free your reserve',
    body: 'Only the top card is available. Play it to reveal the next card. An empty reserve stays empty.',
    target: `${mySeat} .personal-pile:last-child`,
    state: state(),
  },
  {
    title: 'Stock and waste',
    body: 'Draw one card from your stock. Discarding ends your turn. When the stock runs out, the waste turns over in order.',
    target: `${mySeat} .personal-pile:not(:last-child)`,
    state: state({ players: [personal(cards(13, 78), cards(12, 91), [103]), theirs()] }),
  },
  {
    title: 'Eight shared piles',
    body: 'Both players can use the side piles. Build down by one, switching between red and black.',
    target: '.rows .tableau-column',
    state: state(),
  },
  {
    title: 'The center comes first',
    body: 'Build from ace to king in the same suit. Take a shortest route to a foundation before any other play.',
    target: '.rows .foundations',
    state: state({ foundations: [[0, 1], [], [], [], [], [], [], []] }),
  },
  {
    title: 'Black on red, red on black',
    body: 'Tableau piles build downward one rank at a time, alternating color.',
    task: 'Move the black six onto the red seven. Drag it, or tap the six and then the seven.',
    target: slot('tableau-0', 'tableau-1'),
    state: state({ tableau: [[19], [5], [29], [42], [7], [20], [33], [46]] }),
    done: view => view.position.tableau.some(pile => pile.length > 1 && pile.at(-1) === 5),
    praise: 'Well done. A descending, alternating chain can also move together.',
  },
  {
    title: 'Build a foundation',
    body: 'Foundations climb from ace to king in one suit. When a card can reach a foundation, that route comes first.',
    task: 'Move the three of clubs onto the clubs foundation.',
    target: slot('tableau-0', 'foundation-0'),
    state: state({ tableau: [[2], [16], [29], [42], [7], [20], [33], [46]], foundations: [[0, 1], [], [], [], [], [], [], []] }),
    done: view => view.position.foundations[0].length === 3,
    praise: 'Perfect. Eight foundations are shared by both players.',
  },
  {
    title: 'The reserve plays first',
    body: 'Before you draw: if your top reserve card fits one of the eight side piles, you must play it first.',
    task: 'Drag your reserve 8♣ onto the 9♦.',
    // The nine lies lower on the table, so the lesson card never covers it; both cards are lit.
    target: `${mySeat} .personal-pile:last-child, ${slot('tableau-2')}`,
    state: state({ players: [personal([...cards(12, 8), 7], cards(13, 91)), theirs()], tableau: [[3], [22], [21], [23], [24], [25], [38], [40]] }),
    guard: command => {
      const action = command.kind === 'play' ? command.action : undefined
      // Drawing is left to the table: it refuses, flashes the reserve and says why.
      if (action?.kind === 'draw') return
      if (action?.kind === 'move' && action.move.from.kind === 'reserve' && action.move.to.kind === 'tableau' && action.move.to.index === 2) return
      return 'The reserve comes first: drag 8♣ onto 9♦.'
    },
    solution: 'The reserve comes first: drag 8♣ onto 9♦.',
    done: view => view.position.tableau[2].at(-1) === 7,
    praise: 'Exactly. Emptying the reserve is the heart of the game.',
  },
  {
    title: 'Draw and play one card',
    body: 'When nothing is required, draw one card from your stock and play it.',
    task: 'Tap your stock to draw, then move the black nine onto the red ten.',
    target: `${mySeat} .personal, ${slot('tableau-3')}`,
    state: state({ players: [personal(cards(13, 78), [...cards(12, 91), 8]), theirs()], tableau: [[16], [29], [42], [22], [7], [20], [33], [46]] }),
    done: view => view.position.tableau[3].at(-1) === 8,
    praise: 'Nice. After playing a drawn card you keep your turn and may draw again.',
  },
  {
    title: 'Discard to end your turn',
    body: 'Sometimes the drawn card has nowhere to go. Discarding it to your waste ends your turn.',
    task: 'Tap the drawn five, then your waste (or use the Discard button).',
    target: `${mySeat} .personal`,
    state: state({ players: [personal(cards(13, 78), cards(12, 91), [], 30), theirs()], phase: 'drawn' }),
    done: view => view.position.active === 1,
    praise: 'Turn passed. Your partner plays next.',
  },
  {
    title: 'Load your partner',
    body: 'You may slow your partner down: put a card of the same suit, one rank away, on their reserve or waste.',
    task: 'Move your queen of clubs onto your partner’s king of clubs.',
    target: `.surface>.seat:first-of-type .personal, ${slot('tableau-0')}`,
    state: state({ tableau: [[11], [16], [29], [42], [7], [20], [33], [46]] }),
    done: view => view.position.players[1].reserve === 11,
    praise: 'Loaded! Your partner now has one more card to clear.',
  },
  {
    title: 'Which move comes first?',
    body: 'Your reserve fits a side pile. Another card can reach the center.',
    task: 'Play both cards in the right order.',
    independent: true,
    target: '.rows',
    state: state({
      players: [personal([51, 33], [48]), theirs()],
      tableau: [[16], [47], [2], [42], [7], [20], [35], [46]],
      foundations: [[0, 1], [], [], [], [], [], [], []],
    }),
    guard: (command, view) => {
      const center = view.position.foundations[0].length === 2
      const action = command.kind === 'play' ? command.action : undefined
      if (action?.kind === 'move') {
        const { from, to } = action.move
        if (center && from.kind === 'tableau' && from.index === 2 && to.kind === 'foundation' && to.index === 0) return
        if (!center && from.kind === 'reserve' && to.kind === 'tableau' && to.index === 1) return
      }
      return center ? 'A direct foundation move takes priority. Look for the next club.' :
        'Now play your reserve before drawing. Look for a red nine.'
    },
    done: view => view.position.tableau[1].at(-1) === 33,
    praise: 'First the foundation, then the reserve. Now you can draw.',
  },
  { title: 'Spot the missed move', intro: true, target: '.surface', body: '', state: introState() },
  touchLesson(),
  {
    title: 'You are ready',
    body: 'Clear your reserve, keep foundation routes in mind and watch your partner for TOUCH. Good luck at the table!',
    target: '.surface',
    state: state({ players: [personal([], []), theirs()], end: { kind: 'win', player: 0 } }),
  },
]
