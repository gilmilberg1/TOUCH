import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { TouchCalls } from './TouchCalls'
import { Board } from './Board'
import { useTableClass } from './Settings'
import { Symbols } from './Card'
import { INTRO_MISSED, introMiss, introState } from './intro'
import { translate, type Language } from './language'
import { Session, type Command, type Reply } from './session'

const BUDGET = 20000
/** How long the computer seems to think before its (scripted) move. */
const COMPUTER_DELAY = 1100
type Stage = 'move' | 'watch' | 'call' | 'prove' | 'done'

const coach: Record<Stage, { title: string; body: string; task?: string; target: string }> = {
  move: {
    title: 'Your move',
    body: 'You drew the 10♦. It fits nowhere on the table, so discard it to end your turn.',
    task: 'Tap Discard (or flick the card up).',
    target: '[data-slot="drawn-0"], footer .discard',
  },
  watch: { title: 'The computer’s turn', body: 'Watch what the computer does with its reserve…', target: '[data-slot="reserve-1"]' },
  call: {
    title: 'Spot the missed move',
    body: 'The computer played its 2♥ on the 3♠. Could it have played to the center instead?',
    task: 'If you spot a missed route, call TOUCH.',
    target: '.lane[data-slot="tableau-0"]',
  },
  prove: {
    title: 'Prove it',
    body: 'The table goes back to just before the computer’s move. Show the route it skipped.',
    task: 'Select the computer’s 2♥.',
    target: '[data-slot="reserve-1"]',
  },
  done: {
    title: 'Correct TOUCH!',
    body: 'You caught the missed route, so the turn is yours. In a real game each player may make three wrong calls, so call TOUCH when you are sure.',
    target: '.foundation-slot[data-slot="foundation-0"]',
  },
}
const order: Stage[] = ['move', 'call', 'prove', 'done']

/** Marks the intro as seen, so the lobby stops offering it. */
export function introSeen(complete = false) {
  try {
    localStorage.setItem('touch-intro-seen', '1')
    if (complete) localStorage.setItem('touch-intro-complete', '1')
  } catch { /* Storage is optional. */ }
}

/**
 * A one-minute first round on a real table with a prepared opening: the player makes one move, the
 * computer then skips a foundation route, and the player calls TOUCH and proves it with the same
 * engine and proof rules as a real game. Nothing here touches the saved game or the statistics.
 */
export function IntroRound({ language, picker, tableColor = 'emerald', close, play, lessons, guided = false }: {
  guided?: boolean; language: Language; picker: ReactNode; tableColor?: string; close: () => void; play: () => void; lessons: () => void
}) {
  const roomTable = useTableClass(tableColor)
  const t = (text: string) => translate(language, text)
  const [game] = useState(() => new Session(introState(), 'local'))
  const [reply, setReply] = useState<Reply>(() => game.view())
  const [stage, setStage] = useState<Stage>('move')
  const [hint, setHint] = useState('')
  const [placement, setPlacement] = useState<'top' | 'bottom'>('bottom')
  const root = useRef<HTMLElement>(null)
  const view = reply.view
  const [selected, setSelected] = useState<number>()
  const [alarm, setAlarm] = useState(false)
  const alarmEnd = useCallback(() => setAlarm(false), [])
  const [clue, setClue] = useState(0)
  useEffect(() => {
    if (stage !== 'call') return
    const first = setTimeout(() => setClue(1), 5500)
    const second = setTimeout(() => setClue(2), 11500)
    return () => { clearTimeout(first); clearTimeout(second) }
  }, [stage])
  const step = coach[stage]
  const ready = !!view.proof?.closed
  const picked = selected === INTRO_MISSED
  const instruction = stage === 'prove'
    ? ready ? 'Submit your proof.' : picked ? 'Now tap the A♥ in the center.' : step.task
    : stage === 'call' && clue ? clue === 1 ? 'Look at the hearts in the center.' : 'The 2♥ fits on the A♥. Call TOUCH.' : step.task
  const focus = stage === 'prove' && ready ? 'footer .submit'
    : stage === 'prove' && picked ? '.foundation-slot[data-slot="foundation-0"]'
    : stage === 'call' && clue ? '.foundation-slot[data-slot="foundation-0"]' : step.target
  useEffect(() => { introSeen() }, [])

  // The computer answers the player's discard with its scripted move after a short pause.
  useEffect(() => {
    if (stage !== 'watch') return
    const timer = setTimeout(() => { setReply(game.execute(introMiss, BUDGET)); setStage('call') }, COMPUTER_DELAY)
    return () => clearTimeout(timer)
  }, [stage, game])

  function send(command: Command) {
    if (stage === 'move') {
      if (command.kind !== 'play' || command.action.kind !== 'discard') { setHint('The 10♦ fits nowhere. Discard it to end your turn.'); return }
      setReply(game.execute(command, BUDGET)); setHint(''); setStage('watch'); return
    }
    if (stage === 'call') {
      if (command.kind !== 'call') { setHint('It is the computer’s turn. Tap Call TOUCH first.'); return }
      const next = game.execute(command, BUDGET)
      setReply(next); setHint(next.message)
      if (next.view.proof) { setAlarm(true); setHint(''); setStage('prove') }
      return
    }
    if (stage !== 'prove' || alarm) return
    if (command.kind === 'prove' && (command.move.from.kind !== 'reserve' ||
        command.move.from.player !== 1 || command.move.to.kind !== 'foundation' || command.move.to.index !== 0)) {
      setHint('Try the 2♥ from the computer’s reserve.'); return
    }
    const next = game.execute(command, BUDGET)
    setReply(next)
    if (command.kind === 'finish') {
      if (next.message.startsWith('Correct TOUCH')) { setHint(''); setStage('done'); introSeen(true); return }
      // A wrong proof restores the table: call again and show the route.
      setHint('Not quite: the route is the computer’s 2♥ onto the A♥. Call TOUCH again.'); setStage('call'); return
    }
    setHint(next.message)
  }

  useLayoutEffect(() => {
    const stageEl = root.current
    if (!stageEl) return
    const targets = [...stageEl.querySelectorAll<HTMLElement>(focus)]
    targets.forEach((target, index) => target.classList.add(index ? 'tutorial-ring' : 'tutorial-focus'))
    // The coach card never covers the footer actions: it sits just above the footer or below the
    // header, whichever hides less of the highlighted cards.
    const place = () => {
      const height = stageEl.querySelector('.tutorial-card')?.getBoundingClientRect().height ?? 240
      const foot = stageEl.querySelector('footer')?.getBoundingClientRect().height ?? 0
      stageEl.style.setProperty('--intro-foot', foot + 'px')
      const cards = targets.filter(target => !target.closest('footer'))
      const covered = (from: number, to: number) => cards.reduce((sum, target) => {
        const rect = target.getBoundingClientRect()
        return sum + Math.max(0, Math.min(to, rect.bottom) - Math.max(from, rect.top))
      }, 0)
      setPlacement(covered(innerHeight - foot - height - 12, innerHeight - foot) > covered(56, 56 + height) ? 'top' : 'bottom')
    }
    place(); addEventListener('resize', place)
    return () => {
      removeEventListener('resize', place)
      targets.forEach(target => target.classList.remove('tutorial-focus', 'tutorial-ring'))
    }
  }, [step, reply, focus, hint, alarm, language])

  const proving = !!view.proof
  const index = Math.max(0, order.indexOf(stage === 'watch' ? 'move' : stage))
  return <main ref={root} className={`room orientation-auto ${roomTable} tutorial-stage intro-round`} dir={language === 'he' ? 'rtl' : 'ltr'}>
    <Symbols /><header><div className="brand"><span>♠</span>TOUCH</div>{picker}</header>
    <Board language={language} view={view} send={send} onPick={setSelected} onAlarmEnd={alarmEnd} busy={alarm || stage === 'watch' || stage === 'done'} guide={stage === 'move'} />
    <footer>
      <div className="status"><strong>{t(proving ? 'Prove the route' : view.position.active ? 'Partner’s turn' : 'Your turn')}</strong></div>
      <div className="controls">
        {stage === 'move' && <button className="discard" onClick={() => send({ kind: 'play', action: { kind: 'discard' } })}>{t('Discard')}</button>}
        {proving
          ? <>
            <button disabled={alarm || stage !== 'prove'} onClick={() => send({ kind: 'call', baseline: view.proof!.baseline })}>{t('Reset proof')}</button>
            <button className="gold submit" disabled={alarm || !ready} onClick={() => send({ kind: 'finish' })}>{t('Submit proof')}</button></>
          : <button className="gold touch" disabled={stage !== 'call'} onClick={() => send({ kind: 'call' })}><TouchCalls left={3 - view.wrongCalls[0]} />{t('Call TOUCH')}</button>}
      </div>
    </footer>
    <section hidden={alarm} className={`tutorial-card ${placement}${stage === 'done' ? ' done' : ''}`} role="dialog" aria-modal="false" aria-labelledby="intro-title">
      <div className="tutorial-progress" aria-label={`${index + 1} / ${order.length}`}>{order.map((_, i) => <i key={i} className={i < index ? 'on' : i === index ? 'now' : ''} />)}</div>
      <p>{t(guided ? 'LEARN TO PLAY' : 'ONE-MINUTE INTRO')} · {index + 1}/{order.length}</p>
      <h2 id="intro-title">{t(step.title)}</h2>
      <div className="tutorial-body">{t(step.body)}</div>
      {instruction && <div className="tutorial-task" aria-live="polite"><b>{t('Your move')}</b>{t(instruction)}</div>}
      {stage === 'done' && <div className="tutorial-result" role="status"><b aria-hidden="true">✓</b>{t('Correct TOUCH. The turn is yours.')}</div>}
      {hint && stage !== 'done' && <div className="tutorial-hint" role="status">{t(hint)}</div>}
      <nav>
        {stage === 'done'
          ? <>
            <button className="tutorial-skip" onClick={close}>{t('Close')}</button>
            <button onClick={lessons}>{t(guided ? 'Previous' : 'All lessons')}</button>
            <button className="gold" onClick={play}>{t(guided ? 'Next' : 'Play a real game')}</button></>
          : <>
            <button className="tutorial-skip" onClick={close}>{t('Skip')}</button>
            <button onClick={lessons}>{t(guided ? 'Previous' : 'All lessons')}</button></>}
      </nav>
    </section>
  </main>
}
