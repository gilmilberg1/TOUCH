import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { canMove } from '../engine'
import { Board, type Hint } from './Board'
import { Face, Symbols } from './Card'
import { translate, type Language } from './language'
import { checkpoint, finishLessons, rememberLesson } from './learning'
import { advise, onTheWay, partnerStep, wayUp, whyNot } from './learn/guide'
import { GoldenTouch, type TouchHandle } from './learn/GoldenTouch'
import { navPlace, sayPlace, type Box } from './learn/openFelt'
import { StageDots, StageNav } from './learn/StageNav'
import { examples, scenes, stages, type SceneName } from './learn/scenes'
import { commandOf, sameStep, stepOf, type Place, type Step } from './learn/script'
import { reducedMotion } from './motion'
import type { Orientation } from './preferences'
import { Session, type Command, type Reply } from './session'
import { useTableClass } from './Settings'
import { cue, cueFor } from './sound'
import { useSureTap } from './sureTap'
import { TouchCalls } from './TouchCalls'

const BUDGET = 20000
/** The stillness before the touch shows the move the player is asked for: at once in a stage, later where they look for it themselves. */
const HELP_AFTER = 900, HELP_TO_FIND = 4200, HELP_IN_GAME = 3000

/** One short sentence: while watching, on the player's move, or when something went well. `n` is a place in an order. */
type Line = { text: string; mode: 'watch' | 'do' | 'done' | 'no'; n?: number; cards?: readonly number[]; title?: string }
/** What the player is asked for: `fits` accepts a step, `help` is the step the touch shows. */
type Ask = { fits: (step: Step) => boolean; help: Step; after: number; find: boolean; misses: number; resolve: (step: Step) => void }
/** One playing of one stage. Leaving it stops its clock, so nothing of it goes on. */
type Life = { dead: boolean }

/** Where a pile lies on the real table: its top card, or its empty place. */
function spot(root: HTMLElement, place: Place, count = 1): HTMLElement | null {
  const [kind, n] = place.split('-')
  if (kind === 'stock') return root.querySelector(`[data-stock="${n}"]`)
  const scope = kind === 'tableau' ? `.lane[data-slot="${place}"] ` : kind === 'foundation' ? `.foundation-slot[data-slot="${place}"] ` : ''
  return root.querySelector(`${scope}button.piece[data-slot="${place}"][data-count="${count}"]`) ?? root.querySelector(`${scope}button.vacant[data-slot="${place}"]`)
}
const middle = (el: Element) => { const r = el.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 } }
/** Where the finger touches a pile: low on the card, so its rank and suit stay in sight, and on the open edge of a covered card. */
const grip = (el: Element) => {
  const r = el.getBoundingClientRect(), y = r.top + r.height * (el.closest('.surface') ? .64 : .5)
  const open = [.5, .2, .8, .1, .9].find(x => document.elementFromPoint(r.left + r.width * x, y)?.closest('button') === el)
  return { x: r.left + r.width * (open ?? .5), y }
}
const ease = (t: number) => t < .5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2
/** The golden touch's own events. Everything else on the table comes from the player. */
const byTouch = new WeakSet<Event>()
/** The golden touch works the table with pointer events, which the table handles like a finger's: a shown move is the game's own drag. */
function finger(target: Element, type: 'pointerdown' | 'pointermove' | 'pointerup' | 'click', { x, y }: { x: number; y: number }) {
  const where = { bubbles: true, cancelable: true, composed: true, clientX: x, clientY: y }
  const event = type === 'click' ? new MouseEvent(type, where) : new PointerEvent(type, {
    ...where, pointerId: 7001, pointerType: 'touch', isPrimary: true,
    button: type === 'pointermove' ? -1 : 0, buttons: type === 'pointerup' ? 0 : 1,
  })
  byTouch.add(event)
  target.dispatchEvent(event)
}

/**
 * The guided tutorial. It is played on the game's own table: the same board, header, footer, sounds and card
 * motion as a game against the computer, over a real local session. Only three things are added to it: one short
 * sentence in the felt, the progress in the header, and a golden touch that shows a move by dragging the real card.
 */
export function Tutorial({ language, tableColor = 'emerald', orientation = 'auto', highlightLastMove = true, close, play }: {
  language: Language; tableColor?: string; orientation?: Orientation; highlightLastMove?: boolean; close: () => void; play?: () => void
}) {
  const roomTable = useTableClass(tableColor)
  const t = (text: string) => translate(language, text)
  const [stage, setStage] = useState(() => checkpoint(stages.length, stages) ?? 0)
  const [round, setRound] = useState(0)
  useEffect(() => rememberLesson(stages[stage]), [stage])

  const session = useRef<Session>(undefined)
  const begin = (name: SceneName) => { session.current = new Session(scenes[name](), 'local'); return session.current.view() }
  const first: readonly SceneName[] = ['goal', 'center', 'sides', 'wrong', 'clearWatch', 'runWatch', 'loadWatch', 'wayWatch', 'orderWatch', 'stock', 'out', 'touchWatch', 'hidden', 'game']
  const [reply, setReply] = useState<Reply>(() => begin(first[stage]))
  /** Changes with every new position, so the table deals it afresh. */
  const [table, setTable] = useState(0)
  const [line, setLine] = useState<Line>({ text: '', mode: 'watch' })
  /** Why the last step was refused, over the sentence for a moment. */
  const [note, setNote] = useState<Line>()
  const noteTimer = useRef<ReturnType<typeof setTimeout>>(undefined)
  const hush = () => { clearTimeout(noteTimer.current); setNote(undefined) }
  const [asking, setAsking] = useState(false)
  const [hint, setHint] = useState<Hint & { tap?: 'call' | 'finish' | 'pass' }>()
  const [celebrating, setCelebrating] = useState(false)
  const [over, setOver] = useState<'won' | 'lost' | 'ready'>()
  const [menu, setMenu] = useState(false)
  const view = reply.view, proof = view.proof

  const root = useRef<HTMLElement>(null)
  const touch = useRef<TouchHandle>(null)
  const dialog = useRef<HTMLDialogElement>(null)
  const ask = useRef<Ask>(undefined)
  const now = useRef(reply)
  now.current = reply
  /** Set while the touch plays: its step is carried out as it is. */
  const showing = useRef<Step>(undefined)
  /** The shown step is a wrong one on purpose: the table sends the card back by itself. */
  const trying = useRef(false)
  const alarmEnded = useRef<() => void>(undefined)
  const paused = useRef(false)
  paused.current = menu
  /** A finger is down on the table: the helping touch waits until it lifts. */
  const held = useRef(false)
  /** Ends whatever the stage is in the middle of. */
  const stopStage = useRef<() => void>(undefined)
  /** The help the touch gives after a pause; `restart` counts the stillness from now. */
  const help = useRef<{ restart: (after?: number) => void; now: () => void; stop: () => void }>(undefined)

  useEffect(() => {
    if (menu && !dialog.current?.open) dialog.current?.showModal()
    else if (!menu) dialog.current?.close()
  }, [menu])

  // The same sounds as in a game, for whatever changed on the table.
  const heard = useRef<Reply['view']>(undefined)
  useEffect(() => {
    const before = heard.current
    heard.current = reply.view
    if (!before || before === reply.view) return
    const kind = cueFor(before, reply.view, reply.message) ??
      ((reply.view.proof?.moves.length ?? 0) > (before.proof?.moves.length ?? 0) ? 'place' : undefined)
    if (kind) cue(kind)
  }, [reply])

  /** Carries out a command on the real session. False when the rules refuse it. */
  function apply(command: Command): boolean {
    const before = now.current.view
    // TOUCH is called on the move just watched, not on the first one of the partner's turn.
    if (command.kind === 'call') command = { kind: 'call', baseline: before.proof?.baseline ?? before.history.length - 1 }
    const next = session.current!.execute(command, BUDGET)
    const done = next.message === '' || next.message.startsWith('Correct TOUCH')
    if (done) { now.current = next; setReply(next) } else now.current = { ...now.current, view: before }
    return done
  }
  /** A step that is not the one asked for: the card goes back to its place, one short sentence says why, and the right piles glow. */
  function refuse(command: Command, step: Step) {
    cue('refuse')
    const { position } = now.current.view
    // The table already flies back a card that cannot lie there; one that could is flown back by a fresh view.
    if (command.kind === 'prove' || command.kind === 'play' && (command.action.kind === 'chain' || command.action.kind === 'discard' ||
      command.action.kind === 'move' && canMove(position, command.action.move))) setReply({ ...now.current, view: { ...now.current.view } })
    const wanted = ask.current
    if (!wanted) return
    if (!('tap' in step) || step.tap === 'stock') {
      const proving = !!now.current.view.proof, why = whyNot(position, step)
      setNote({ text: proving && why.startsWith('Allowed') ? 'Show the shortest way to the center.' : why, mode: 'no' })
      clearTimeout(noteTimer.current)
      noteTimer.current = setTimeout(() => setNote(undefined), 2600)
    }
    // Where the player looks for the place, the first wrong try gets only the reason.
    if (wanted.find && !wanted.misses++) return help.current?.restart(HELP_TO_FIND)
    point(wanted.help)
    help.current?.restart(1900)
  }
  /** Every command of the table and the footer, from the player's finger or from the golden touch. */
  function send(command: Command) {
    const step = stepOf(command, now.current.view.position.active)
    if (showing.current) {
      if (!sameStep(showing.current, step)) return
      if (!trying.current && apply(command)) showing.current = undefined
      return
    }
    const wanted = ask.current
    if (!wanted) return
    if (!wanted.fits(step) || !apply(command)) return refuse(command, step)
    ask.current = undefined
    setAsking(false)
    setHint(undefined)
    hush()
    help.current?.stop()
    wanted.resolve(step)
  }
  /** Lets the piles of a step glow the way the game's own Hint does. */
  const pointTimer = useRef<ReturnType<typeof setTimeout>>(undefined)
  function point(step: Step) {
    clearTimeout(pointTimer.current)
    setHint('from' in step ? { from: step.from, to: step.to, count: step.count, key: Date.now() }
      : step.tap === 'stock' ? { from: 'stock-0', key: Date.now() } : { tap: step.tap, key: Date.now() })
    pointTimer.current = setTimeout(() => setHint(undefined), 2600)
  }
  useEffect(() => () => { clearTimeout(pointTimer.current); clearTimeout(noteTimer.current) }, [])

  useEffect(() => {
    const life: Life = { dead: false }
    const calm = reducedMotion()
    ask.current = undefined
    showing.current = undefined
    trying.current = false
    hush()
    setLine({ text: '', mode: 'watch' })
    setAsking(false)
    setHint(undefined)
    setOver(undefined)
    setCelebrating(false)
    touch.current?.hide()

    // ---- the stage's clock: it stands still while the menu is open or the page is hidden, and ends with the stage ----
    const tween = (ms: number, draw?: (t: number) => void, alive = () => true) => new Promise<void>(resolve => {
      let spent = 0, last = performance.now()
      const tick = (at: number) => {
        if (life.dead) return
        if (!alive()) return resolve()
        if (!paused.current && !held.current) spent += Math.min(60, at - last)
        last = at
        const part = ms ? Math.min(1, spent / ms) : 1
        draw?.(part)
        if (part < 1) requestAnimationFrame(tick)
        else resolve()
      }
      requestAnimationFrame(tick)
    })
    const wait = (ms: number) => tween(ms)
    let opening: string | undefined = `${stage + 1} · ${t(stages[stage])}`
    const say = (text: string, mode: Line['mode'] = 'watch', more: Partial<Line> = {}) => { setLine({ text, mode, title: opening, ...more }); opening = undefined }
    const deal = async (name: SceneName) => {
      const next = begin(name)
      now.current = next
      heard.current = undefined
      setReply(next)
      setTable(n => n + 1)
      setCelebrating(false)
      await wait(60)
    }

    // ---- the golden touch ----
    const surface = () => root.current?.querySelector<HTMLElement>('.surface')
    const element = (step: Step | Place): HTMLElement | null => {
      const stageEl = root.current
      if (!stageEl) return null
      if (typeof step === 'string') return spot(stageEl, step)
      if ('from' in step) return spot(stageEl, step.from, step.count)
      return step.tap === 'stock' ? spot(stageEl, 'stock-0') : stageEl.querySelector(`footer [data-step="${step.tap}"]`)
    }
    const glide = async (to: { x: number; y: number }, ms: number, alive?: () => boolean, carry?: (p: { x: number; y: number }) => void, fade = false) => {
      const from = { ...touch.current!.at() }
      await tween(ms, t => {
        const e = ease(t), p = { x: from.x + (to.x - from.x) * e, y: from.y + (to.y - from.y) * e - Math.sin(t * Math.PI) * (carry ? 8 : 14) }
        touch.current?.put(p.x, p.y, fade ? Math.min(1, t * 3) : 1)
        carry?.(p)
      }, alive)
    }
    let out = false
    const reach = async (to: { x: number; y: number }, alive?: () => boolean) => {
      if (!out) touch.current?.put(Math.min(innerWidth - 10, to.x + 22), Math.min(innerHeight, to.y + 44), 0)
      const fresh = !out
      out = true
      await glide(to, fresh ? 360 : 380, alive, undefined, fresh)
    }
    const leave = async () => {
      if (!out) return
      out = false
      const at = { ...touch.current!.at() }
      await tween(200, t => touch.current?.put(at.x, at.y + 10 * t, 1 - t))
      touch.current?.hide()
    }
    /** The touch plays a step for the player to watch: it drags the real card, or taps the real button. */
    const show = async (step: Step, wrong = false) => {
      const source = element(step), table = surface()
      if (!source || !table) return
      const start = grip(source)
      await reach(start)
      touch.current?.press(true)
      await wait(170)
      showing.current = step
      trying.current = wrong
      if ('from' in step) {
        const end = grip(element(step.to) ?? source)
        finger(source, 'pointerdown', start)
        await glide(end, 850, undefined, p => finger(table, 'pointermove', p))
        finger(table, 'pointerup', end)
      } else {
        finger(source, 'pointerdown', start)
        finger(source, 'pointerup', start)
        finger(source, 'click', start)
      }
      // Whatever kept the table from taking the drag (a resize in the middle), the step itself still happens.
      if (showing.current) { showing.current = undefined; if (!wrong) apply(commandOf(step, !!now.current.view.proof)) }
      trying.current = false
      if (wrong) return touch.current?.refuse()
      await wait(80)
      touch.current?.press(false)
      await wait(150)
    }
    /** The touch tries a step the rules refuse: the card comes back, and one sentence says why. */
    const showWrong = async (step: Step, why: string) => {
      await show(step, true)
      cue('refuse')
      say(why, 'no')
      await wait(1700)
    }

    // ---- asking the player ----
    let helpRound = 0
    help.current = {
      stop: () => { helpRound++; out = false; touch.current?.hide() },
      now: () => { if (ask.current) { point(ask.current.help); help.current?.restart(1) } },
      restart: (after = ask.current?.after ?? HELP_AFTER) => {
        const mine = ++helpRound, alive = () => mine === helpRound && !!ask.current
        out = false
        touch.current?.hide()
        void (async () => {
          for (let pause = after; ; pause = 1700) {
            await tween(pause, undefined, alive)
            if (!alive()) return
            const step = ask.current!.help, source = element(step)
            if (!source) continue
            await reach(grip(source), alive)
            if (!alive()) return
            touch.current?.press(true)
            await tween(140, undefined, alive)
            if ('from' in step) { const end = element(step.to); if (end && alive()) await glide(grip(end), 850, alive, () => {}) }
            await tween(120, undefined, alive)
            if (!alive()) return
            touch.current?.press(false)
            await leave()
          }
        })()
      },
    }
    /** Waits for the player's own step. */
    const turn = (step: Step, { fits = (s: Step) => sameStep(s, step), find = false, after = find ? HELP_TO_FIND : HELP_AFTER }: { fits?: (step: Step) => boolean; after?: number; find?: boolean } = {}) =>
      new Promise<Step>(resolve => {
        out = false
        touch.current?.hide()
        ask.current = { fits, help: step, after, find, misses: 0, resolve }
        setAsking(true)
        help.current?.restart(after)
      })
    const carry = (from: Place, to: Place, count?: number) => count ? { from, to, count } : { from, to }
    /** The player's own way to the center, one move at a time: any shortest way is right. */
    const climb = async (texts: readonly string[], options: { after?: number; find?: boolean } = {}) => {
      for (const text of texts) {
        const { position } = now.current.view, up = wayUp(position)
        if (!up) return
        say(text, 'do')
        await turn({ from: up.from, to: up.to }, { ...options, fits: s => onTheWay(position, s, up.cost) })
      }
    }
    /** The partner's card is played by the table, as the computer's is in a game. */
    const partner = async (step: Step) => { apply(commandOf(step)); await wait(420) }
    const alarm = () => new Promise<void>(resolve => { alarmEnded.current = () => { alarmEnded.current = undefined; if (!life.dead) resolve() } })
    const praise = async (text: string) => { say(text, 'done'); await wait(700) }
    const celebrate = async () => { setCelebrating(true); await wait(calm ? 600 : 1200) }

    const lessons: (() => Promise<void>)[] = [
      // 1. The goal
      async () => {
        await deal('goal')
        say('The first with no cards left wins.')
        for (let i = 0; i < 3; i++) await show(carry('reserve-0', 'foundation-0'))
        await leave()
        say('One card left. Drag it to the center.', 'do')
        await turn(carry('reserve-0', 'foundation-0'))
        say('You win! This is how it ends.', 'done')
        await celebrate()
        await wait(400)
      },
      // 2. The center
      async () => {
        await deal('center')
        say('The center climbs from the ace, in one suit.', 'watch', { cards: examples.center })
        await wait(700)
        await show(carry('reserve-0', 'foundation-0'))
        await show(carry('reserve-0', 'foundation-0'))
        await leave()
        say('Now you.', 'do')
        await turn(carry('reserve-0', 'foundation-0'))
        say('One more.', 'do')
        await turn(carry('reserve-0', 'foundation-1'))
        say('An ace opens a new pile.', 'do')
        await turn(carry('reserve-0', 'foundation-3'), { fits: s => 'from' in s && s.from === 'reserve-0' && /^foundation-[3-7]$/.test(s.to) })
        await praise('Well done!')
      },
      // 3. The sides
      async () => {
        await deal('sides')
        say('On the sides, go down by one and switch color.', 'watch', { cards: examples.sides })
        await wait(700)
        await show(carry('reserve-0', 'tableau-3'))
        await leave()
        say('Now you.', 'do')
        await turn(carry('reserve-0', 'tableau-3'))
        say('One more.', 'do')
        await turn(carry('reserve-0', 'tableau-1'))
        await praise('Exactly!')
      },
      // 4. Not allowed: the touch is wrong three times, then the player finds the place
      async () => {
        await deal('wrong')
        say('Not every card fits. Watch.')
        await showWrong(carry('reserve-0', 'tableau-0'), 'Black on black? No. Switch colors.')
        await showWrong(carry('reserve-0', 'tableau-1'), 'A nine on a jack? No. Down by exactly one.')
        await showWrong(carry('reserve-0', 'foundation-0'), 'A spade on hearts? No. The center keeps one suit.')
        await leave()
        say('So where does the nine go?', 'do')
        await turn(carry('reserve-0', 'tableau-3'), { find: true })
        say('And where does the six go?', 'do')
        await turn(carry('reserve-0', 'tableau-4'), { find: true })
        await praise('Exactly!')
      },
      // 5. Clearing a place
      async () => {
        await deal('clearWatch')
        say('The king has no place. Let us make one.')
        await wait(400)
        await show(carry('tableau-0', 'tableau-3'))
        say('An empty side place takes any card.')
        await show(carry('reserve-0', 'tableau-0'))
        say('Your reserve got shorter. That is the idea.')
        await leave()
        await wait(900)
        await deal('clear')
        say('Now you. Clear a place for the queen.', 'do')
        await turn(carry('tableau-4', 'tableau-1'), { find: true })
        say('And now the queen.', 'do')
        await turn(carry('reserve-0', 'tableau-4'))
        await praise('Great!')
      },
      // 6. A run of cards
      async () => {
        await deal('runWatch')
        say('Cards in a run move together.')
        await wait(300)
        await show(carry('tableau-0', 'tableau-3', 2))
        say('One empty place carries two cards.')
        await leave()
        await wait(1300)
        await deal('run')
        say('Two empty places carry three. Now you.', 'do')
        await turn(carry('tableau-6', 'tableau-1', 3))
        say('Another place is free. Use it.', 'do')
        await turn(carry('reserve-0', 'tableau-6'), { fits: s => 'from' in s && s.from === 'reserve-0' && s.to.startsWith('tableau-') })
        await praise('Great!')
      },
      // 7. Loading the opponent
      async () => {
        await deal('loadWatch')
        say('You can load a card on your opponent.')
        await wait(300)
        await show(carry('reserve-0', 'reserve-1'))
        say('One less for you, one more for them.')
        await wait(1300)
        say('The same suit, one up or one down.')
        await wait(500)
        await showWrong(carry('reserve-0', 'reserve-1'), 'A spade on hearts? No. The same suit only.')
        await leave()
        await deal('load')
        say('Now you. Load their reserve.', 'do')
        await turn(carry('reserve-0', 'reserve-1'))
        say('Their waste takes a card too.', 'do')
        await turn(carry('reserve-0', 'waste-1'))
        say('A side card too, and its place is free.', 'do')
        await turn(carry('tableau-4', 'reserve-1'))
        say('Now the king has a place.', 'do')
        await turn(carry('reserve-0', 'tableau-4'))
        say('They can load you too.', 'done')
        await wait(1300)
      },
      // 8. The way to the center
      async () => {
        await deal('wayWatch')
        say('The seven is stuck. Clear the card on it.')
        await wait(400)
        await show(carry('tableau-1', 'tableau-5'))
        say('And up to the center.')
        await show(carry('tableau-1', 'foundation-2'))
        await leave()
        say('Even in two moves, the center is a must.')
        await wait(1500)
        await deal('way')
        await climb(['Now you. Free the nine.', 'And up.'], { find: true })
        await deal('wayRival')
        await climb(['The eight has no place. Load it on them.', 'And up.'])
        await praise('Great!')
      },
      // 9. The order
      async () => {
        await deal('orderWatch')
        say('First the center.', 'watch', { n: 1 })
        await show(carry('tableau-1', 'foundation-0'))
        say('Then the reserve to the sides.', 'watch', { n: 2 })
        await show(carry('reserve-0', 'tableau-3'))
        say('Now you may load and clear.', 'watch', { n: 3 })
        await show(carry('reserve-0', 'reserve-1'))
        await leave()
        say('Only then the stock.', 'watch', { n: 4 })
        point({ tap: 'stock' })
        await wait(1500)
        await deal('order')
        say('Now you, in that order.', 'do', { n: 1 })
        await turn(carry('tableau-1', 'foundation-1'), { find: true })
        say('And now?', 'do', { n: 2 })
        await turn(carry('reserve-0', 'tableau-0'), { find: true })
        say('And now?', 'do', { n: 3 })
        await turn(carry('reserve-0', 'reserve-1'), { find: true })
        say('And now?', 'do', { n: 4 })
        await turn({ tap: 'stock' }, { find: true })
        await praise('Great!')
      },
      // 10. The stock
      async () => {
        await deal('stock')
        say('No move? Draw a card.')
        await show({ tap: 'stock' })
        say('Now only the drawn card may play.')
        await wait(500)
        await show(carry('drawn-0', 'tableau-3'))
        await leave()
        say('Now you. Tap the stock.', 'do')
        await turn({ tap: 'stock' })
        say('Find it a place.', 'do')
        await turn(carry('drawn-0', 'tableau-1'), { find: true })
        say('You may draw again.', 'do')
        await turn({ tap: 'stock' })
        say('No place? Drag it to the waste.', 'do')
        await turn(carry('drawn-0', 'waste-0'))
        say('Discarding passes the turn.', 'done')
        await wait(1300)
      },
      // 11. When a pile runs out
      async () => {
        await deal('out')
        say('The last reserve card. Play it.', 'do')
        await turn(carry('reserve-0', 'tableau-0'))
        say('An empty reserve stays empty.')
        await wait(1500)
        say('The stock is empty? Tap it. The waste turns over.', 'do')
        await turn({ tap: 'stock' })
        say('The first card you threw comes back first.', 'do')
        await turn(carry('drawn-0', 'tableau-5'))
        say('Nothing to draw and no move? The turn passes.', 'done')
        await wait(1700)
      },
      // 12. TOUCH
      async () => {
        await deal('touchWatch')
        say('Your opponent plays. Watch.')
        await wait(900)
        await partner(carry('reserve-1', 'tableau-2'))
        say('They missed a card for the center!')
        setHint({ from: 'tableau-2', to: 'foundation-0', key: Date.now() })
        await wait(1500)
        setHint(undefined)
        say('Press TOUCH.')
        const called = alarm()
        await show({ tap: 'call' })
        await leave()
        await called
        say('Show the move they missed.')
        await show(carry('reserve-1', 'foundation-0'))
        say('Submit, and the turn is yours.')
        await show({ tap: 'finish' })
        await leave()
        await wait(900)
        await deal('touch')
        say('Now you. Watch your opponent.', 'do')
        await wait(900)
        await partner(carry('reserve-1', 'tableau-0'))
        const mine = alarm()
        await turn({ tap: 'call' }, { after: 2600 })
        await mine
        say('Which move did they miss?', 'do')
        await turn(carry('reserve-1', 'foundation-1'), { find: true })
        say('Submit your proof.', 'do')
        await turn({ tap: 'finish' })
        say('You may be wrong 3 times in a game.', 'done')
        await wait(1500)
      },
      // 13. A hidden miss: two moves
      async () => {
        await deal('hidden')
        say('A miss can hide under a card. Watch.', 'do')
        await wait(1100)
        await partner(carry('reserve-1', 'tableau-0'))
        say('The eight of hearts could climb. TOUCH!', 'do')
        const mine = alarm()
        await turn({ tap: 'call' }, { after: 2200 })
        await mine
        await climb(['First clear the card on it.', 'And up.'], { find: true })
        say('Submit your proof.', 'do')
        await turn({ tap: 'finish' })
        say('Always prove the shortest way.', 'done')
        await wait(1500)
        say('They can call TOUCH on you too.', 'done')
        await wait(1500)
      },
      // 14. A short game
      async () => { await shortGame() },
    ]

    /** A short real game. After a quiet moment one sentence names what to look for. */
    const shortGame = async () => {
      await deal('game')
      say('A short game. We are right here.')
      await wait(1100)
      say('The higher reserve card starts. That is you.')
      await wait(1400)
      let missed = false, steps = 0
      const quiet = (text: string, ms: number) => { const wanted = ask.current; void wait(ms).then(() => { if (wanted && ask.current === wanted) say(text, 'do') }) }
      // Loose play can leave the table with nothing but drawing and discarding; the lesson is over by then.
      while (!now.current.view.end && steps < 45) {
        const { position } = now.current.view
        if (position.active === 0) {
          const advice = advise(position)
          say(position.phase === 'drawn' ? 'Where does it go?' : 'Your turn', 'do')
          const done = turn(advice.step, { fits: advice.fits, after: HELP_IN_GAME })
          quiet(advice.say, 1500)
          await done
          steps++
          await wait(300)
          continue
        }
        say('Your opponent plays. Watch.')
        await wait(700)
        const next = partnerStep(position, !missed)
        await partner(next.step)
        if (next.load) { say('They loaded a card on you.'); await wait(1100) }
        if (!next.missed) continue
        missed = true
        const route = next.missed
        const mine = alarm(), called = turn({ tap: 'call' }, { after: HELP_IN_GAME })
        quiet('They missed a card for the center.', 1800)
        await called
        await mine
        say('Which move did they miss?', 'do')
        await turn(route, { fits: s => 'from' in s && s.from === route.from && s.to.startsWith('foundation-'), find: true })
        say('Submit your proof.', 'do')
        await turn({ tap: 'finish' })
        await wait(600)
      }
      const end = now.current.view.end, won = end?.kind === 'win' && end.player === 0
      if (won) { say('You win!', 'done'); await celebrate() } else await wait(700)
      finishLessons()
      setOver(won ? 'won' : end ? 'lost' : 'ready')
    }

    void lessons[stage]().then(() => { if (!life.dead && stage < stages.length - 1) setStage(stage + 1) })
    const stop = () => {
      life.dead = true
      ask.current = undefined
      showing.current = undefined
      alarmEnded.current = undefined
      help.current?.stop()
      help.current = undefined
      clearTimeout(pointTimer.current)
    }
    stopStage.current = stop
    return stop
  }, [stage, round])

  const felt = useOpenFelt(root, over, [reply, table, roomTable, orientation])
  /** Any stage, from its start: the next one, the one before, or this one again. Whatever was going on stops where it is. */
  const go = (to: number) => { setMenu(false); if (to === stage) setRound(n => n + 1); else setStage(to) }
  const finish = () => { finishLessons(); close() }
  const start = () => { finishLessons(); (play ?? close)() }

  // While the touch shows something, the player's own touches rest: they neither move a card nor press a footer button.
  const rest = (event: React.SyntheticEvent) => {
    if (asking || byTouch.has(event.nativeEvent) || !(event.target as Element).closest('.surface, footer')) return
    event.stopPropagation()
    event.preventDefault()
  }
  // A finger on the table puts the helping touch away and starts the quiet moment again.
  const touched = (event: React.SyntheticEvent) => {
    rest(event)
    if (!asking || byTouch.has(event.nativeEvent)) return
    held.current = true
    help.current?.restart()
  }
  const lifted = (event: React.SyntheticEvent) => { if (!byTouch.has(event.nativeEvent)) held.current = false }

  // Each footer button as it stands in a game against the computer in the same position.
  const partnersTurn = view.position.active === 1 && !proof
  const me = view.position.players[0]
  const passes = view.phase === 'preDraw' && !view.position.active && me.stockCount + me.wasteCount === 0 && hint?.tap === 'pass'
  const glow = (tap: 'call' | 'finish' | 'pass') => hint?.tap === tap ? ' hint-source' : ''
  const sureTap = useSureTap()
  const title = `${t(stages[stage])} · ${stage + 1}/${stages.length}`
  return <main ref={root} className={`room orientation-${orientation} ${roomTable} learn-room${proof ? ' proving' : ''}`}
    {...sureTap} onPointerDownCapture={touched} onPointerUpCapture={lifted} onPointerCancelCapture={lifted} onClickCapture={rest}>
    <Symbols />
    <header>
      <div className="brand"><span aria-hidden="true">♠</span> TOUCH</div>
      <StageDots names={stages.map(t)} stage={stage} language={language} go={go} />
      <nav>
        <button className="table-leave" aria-label={t('Leave the tutorial')} title={t('Leave the tutorial')} onClick={finish}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14 4h4a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-4M10 16l-4-4 4-4M6 12h10" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/></svg>
        </button>
        <button className="table-menu" aria-haspopup="dialog" aria-label={t('Tutorial menu')} onClick={() => setMenu(true)}><span aria-hidden="true">⚙</span></button>
      </nav>
    </header>
    {over ? <section className="result">
      <div className="big-spade">♠</div>
      <h1>{t(over === 'won' ? 'You win' : over === 'lost' ? 'Partner wins' : 'Well done!')}</h1>
      <p>{t(over === 'lost' ? 'Another round?' : 'You are ready to play.')}</p>
      <button className="gold" onClick={over === 'lost' ? () => go(stage) : start}>{t(over === 'lost' ? 'Once more' : 'Start playing')}</button>
      <button onClick={over === 'lost' ? start : () => go(stage)}>{t(over === 'lost' ? 'Start playing' : 'Once more')}</button>
    </section> : <>
      <Board key={table} language={language} view={view} send={send} highlightLastMove={highlightLastMove} guide busy={celebrating || partnersTurn} celebrate={celebrating}
        hint={hint?.tap ? undefined : hint} onAlarmEnd={() => alarmEnded.current?.()} />
      <Say line={note ?? line} language={language} box={felt.say} />
      <StageNav box={felt.nav} stage={stage} last={stages.length - 1} language={language} go={go} end={() => { stopStage.current?.(); finishLessons(); setOver('ready') }} />
      <footer dir={language === 'he' ? 'rtl' : 'ltr'} className={proof ? 'proof' : ''}>
        <div className={'status' + (!proof ? ' turn-announcement' : '')} role="status">
          <strong>{proof ? (language === 'he' ? 'הוכחת TOUCH · ' : 'TOUCH proof · ') + t('Me') : t(view.position.active === 0 ? 'Your turn' : 'Partner’s turn')}</strong>
          {proof && <small>{t(proof.closed ? 'Submit or reset this demonstration.' : 'Demonstrate your route, then submit.')}</small>}
        </div>
        <div className="controls">
          {proof ? <>
            <button onClick={() => send({ kind: 'call', baseline: proof.baseline })}>{t('Reset proof')}</button>
            <button className={'gold' + glow('finish')} data-step="finish" onClick={() => send({ kind: 'finish' })}>{t('Submit proof')}</button>
          </> : <>
            {view.phase === 'drawn' ? <button disabled={partnersTurn} onClick={() => send({ kind: 'play', action: { kind: 'discard' } })}>{t('Discard')}</button>
              : passes && <button className={glow('pass').trim()} data-step="pass" onClick={() => send({ kind: 'play', action: { kind: 'pass' } })}>{t('Pass turn')}</button>}
            <button className="hint-button" disabled={!asking} onClick={() => help.current?.now()}>{t('Hint')}</button>
            <button className={'gold touch' + glow('call')} data-step="call" disabled={view.wrongCalls[view.challenger] >= 3 || view.challenger !== 0}
              onClick={() => send({ kind: 'call' })} title={t('Wrong calls left') + ': ' + (3 - view.wrongCalls[view.challenger])}>
              <TouchCalls left={3 - view.wrongCalls[view.challenger]} />{t('Call TOUCH')}
            </button>
          </>}
        </div>
      </footer>
    </>}
    <GoldenTouch ref={touch} />
    <dialog className="game-dialog game-dialog-controls" dir={language === 'he' ? 'rtl' : 'ltr'} ref={dialog} onCancel={e => { e.preventDefault(); setMenu(false) }} aria-labelledby="learn-menu-title">
      <div className="dialog-heading">
        <div><p className="dialog-kicker">{title}</p><h2 id="learn-menu-title">{t('Learn to play')}</h2></div>
        <button className="dialog-close" type="button" aria-label={t('Close dialog')} onClick={() => setMenu(false)}>×</button>
      </div>
      <div className="table-menu-body">
        <button className="menu-resume gold" onClick={() => setMenu(false)}>{t('Continue')}</button>
        {stage < stages.length - 1 && <button className="menu-skip" onClick={() => go(stage + 1)}>{t('Skip to the next stage')}</button>}
        <div className="menu-options learn-stages">
          {stages.map((name, i) => <button key={name} aria-current={i === stage ? 'step' : undefined} onClick={() => go(i)}><b>{i + 1}</b><span>{t(name)}</span></button>)}
          <button onClick={finish}>{t('Leave the tutorial')}</button>
        </div>
      </div>
    </dialog>
  </main>
}

/** The open places of this table for the sentence and the stage buttons, measured again whenever the piles change. */
function useOpenFelt(root: React.RefObject<HTMLElement | null>, over: unknown, ticks: readonly unknown[]): { nav?: Box; say?: Box } {
  const [felt, setFelt] = useState<{ nav?: Box; say?: Box }>({})
  useLayoutEffect(() => {
    const room = root.current
    if (!room || over) return
    const measure = () => {
      const nav = navPlace(room, innerWidth, innerHeight), say = sayPlace(room, nav, innerWidth, innerHeight)
      setFelt(was => JSON.stringify(was) === JSON.stringify({ nav, say }) ? was : { nav, say })
    }
    measure()
    // Once more when the cards have come to rest.
    const settled = setTimeout(measure, 480)
    const watch = new ResizeObserver(measure)
    for (const el of room.querySelectorAll(':scope > .surface, :scope > footer')) watch.observe(el)
    addEventListener('resize', measure)
    return () => { clearTimeout(settled); watch.disconnect(); removeEventListener('resize', measure) }
  }, [over, ...ticks])
  return felt
}

/** The one short sentence, in the open felt: it never covers a card, a plate or a button. */
function Say({ line, language, box }: { line: Line; language: Language; box?: Box }) {
  const t = (text: string) => translate(language, text)
  const el = useRef<HTMLElement>(null)
  // A new sentence comes in the way the coach does.
  useLayoutEffect(() => {
    if (!reducedMotion()) el.current?.animate?.([{ opacity: 0, translate: '0 -6px' }, { opacity: 1, translate: '0 0' }], { duration: 320, easing: 'ease-out' })
  }, [line.text])
  // Where the felt is narrow or low the sentence gets smaller, then goes without the example cards.
  useLayoutEffect(() => {
    const say = el.current
    if (!say || !box) return
    const room = box.bottom - box.top
    for (const fit of ['', 'small', ...line.cards ? ['tiny'] : [], 'bare']) {
      say.dataset.fit = fit
      if (say.getBoundingClientRect().height <= room - 6) break
    }
    say.style.top = Math.round(box.top + Math.max(0, (room - say.getBoundingClientRect().height) / 2)) + 'px'
  }, [line, box, language])
  if (!line.text || !box) return null
  return <aside ref={el} className={'coach learn-say ' + line.mode + (box.right - box.left < 240 ? ' narrow' : '')} aria-live="polite" dir={language === 'he' ? 'rtl' : 'ltr'}
    style={{ left: (box.left + box.right) / 2, maxWidth: Math.min(460, box.right - box.left - 4) }}>
    {line.cards && <span className="learn-cards" aria-hidden="true">{line.cards.map(id => <span key={id} className="learn-card"><Face id={id} /></span>)}</span>}
    <div>
      {line.title && <small className="learn-title">{line.title}</small>}
      <p><span className={'coach-mark' + (line.n ? ' learn-count' : '')} aria-hidden="true">{line.n ?? (line.mode === 'done' ? '✓' : line.mode === 'no' ? '!' : '♠')}</span>{t(line.text)}</p>
    </div>
  </aside>
}
