import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { TouchCalls } from './TouchCalls'
import { IntroRound } from './IntroRound'
import { Board } from './Board'
import { useTableClass } from './Settings'
import { Symbols } from './Card'
import { translate, type Language } from './language'
import { checkpoint, rememberLesson } from './learning'
import { lessons } from './lessons'
import { Session, type Command, type Reply } from './session'

const BUDGET = 20000

function begin(step: number): { session: Session; reply: Reply } {
  const lesson = lessons[step]
  const session = new Session(lesson.state, 'local')
  for (const command of lesson.setup ?? []) session.execute(command, BUDGET)
  return { session, reply: session.view() }
}

/** Hands-on tutorial: every task lesson runs a real local session and waits for the player's own move. */
export function Tutorial({ language, picker, tableColor = 'emerald', close, play }: {
  language: Language; picker: ReactNode; tableColor?: string; close: () => void; play?: () => void
}) {
  const roomTable = useTableClass(tableColor)
  const [step, setStep] = useState(() => checkpoint(lessons.length, lessons.map(l => l.title)) ?? 0)
  useEffect(() => rememberLesson(lessons[step].title), [step])
  const [attempt, setAttempt] = useState(0)
  const [placement, setPlacement] = useState<'top' | 'bottom'>('bottom')
  const root = useRef<HTMLElement>(null)
  const lesson = lessons[step]
  const t = (text: string) => translate(language, text)
  const initial = useMemo(() => begin(step), [step, attempt])
  const [game, setGame] = useState(initial)
  const [hint, setHint] = useState('')
  const [tried, setTried] = useState(false)
  if (game.session !== initial.session) { setGame(initial); setHint(''); setTried(false) }
  const current = game.session === initial.session ? game : initial
  const view = current.reply.view
  const task = !!lesson.done
  const done = !lesson.done || lesson.done(view, current.reply.message)

  function send(command: Command) {
    if (!task || done) return
    const refused = lesson.guard?.(command, view)
    if (refused) { setHint(refused); setTried(true); return }
    const reply = current.session.execute(command, BUDGET)
    setGame({ session: current.session, reply })
    setTried(true)
    const solved = lesson.done!(reply.view, reply.message)
    setHint(solved ? '' : reply.message || (lesson.independent && !lesson.setup ? 'Good. What comes next?' : ''))
  }

  useLayoutEffect(() => {
    const stage = root.current
    if (!stage) return
    const targets = lesson.independent ? [] : [...stage.querySelectorAll<HTMLElement>(lesson.target)]
    targets.forEach((target, index) => target.classList.add(index ? 'tutorial-ring' : 'tutorial-focus'))
    // Put the lesson card at whichever screen edge covers less of the highlighted targets.
    const place = () => {
      const height = stage.querySelector('.tutorial-card')?.getBoundingClientRect().height ?? 240
      const covered = (from: number, to: number) => targets.reduce((sum, target) => {
        const rect = target.getBoundingClientRect()
        return sum + Math.max(0, Math.min(to, rect.bottom) - Math.max(from, rect.top))
      }, 0)
      if (lesson.independent) setPlacement('top')
      else if (targets.length) setPlacement(covered(innerHeight - height - 12, innerHeight) > covered(56, 56 + height) ? 'top' : 'bottom')
    }
    place(); addEventListener('resize', place)
    return () => {
      removeEventListener('resize', place)
      targets.forEach(target => target.classList.remove('tutorial-focus', 'tutorial-ring'))
    }
  }, [lesson, current, language, hint, done])

  const complete = () => { rememberLesson(); try { localStorage.setItem('touch-tutorial-complete', '1') } catch { /* optional */ } }
  const finish = () => { complete(); close() }
  const last = step === lessons.length - 1
  const touchLesson = !!lesson.setup
  const proving = !!view.proof
  if (lesson.intro) return <IntroRound guided language={language} picker={picker} tableColor={tableColor}
    close={finish} lessons={() => setStep(step - 1)} play={() => setStep(step + 1)} />
  return <main ref={root} className={`room orientation-auto ${roomTable} tutorial-stage guided-lessons`} dir={language === 'he' ? 'rtl' : 'ltr'}>
    <Symbols /><header><div className="brand"><span>♠</span>TOUCH</div>{picker}</header>
    <Board key={`${step}-${attempt}`} language={language} view={view} send={send} busy={!task || done} guide={!lesson.independent} />
    <footer>
      <div className="status"><strong>{t(view.end ? 'You win' : proving ? 'Prove the route' : view.position.active ? 'Partner’s turn' : 'Your turn')}</strong></div>
      <div className="controls">
        {task && !done && !proving && view.position.phase === 'drawn' && view.position.active === 0 &&
          <button onClick={() => send({ kind: 'play', action: { kind: 'discard' } })}>{t('Discard')}</button>}
        {proving
          ? <button className="gold" disabled={done} onClick={() => send({ kind: 'finish' })}>{t('Submit proof')}</button>
          : <button className="gold touch" disabled={!touchLesson || done} onClick={() => send({ kind: 'call' })}><TouchCalls left={3 - view.wrongCalls[0]} />{t('Call TOUCH')}</button>}
      </div>
    </footer>
    <section className={`tutorial-card ${placement}${lesson.independent ? ' independent' : ''}`} role="dialog" aria-modal="false" aria-labelledby="tutorial-title">
      <div className="tutorial-progress" aria-label={`${step + 1} / ${lessons.length}`}>{lessons.map((_, index) => <i key={index} className={index < step ? 'on' : index === step ? 'now' : ''} />)}</div>
      <p>{t('LEARN TO PLAY')} · {step + 1}/{lessons.length}</p>
      <h2 id="tutorial-title">{t(lesson.title)}</h2>
      <div className="tutorial-body">{t(lesson.body)}</div>
      {task && (done
        ? <div className="tutorial-result" role="status"><b aria-hidden="true">✓</b>{t(lesson.praise ?? 'Well done.')}</div>
        : <div className="tutorial-task"><b>{t('Your move')}</b>{t(lesson.task ?? '')}</div>)}
      {hint && !done && <div className="tutorial-hint" role="status">{t(hint)}</div>}
      <nav>
        <button className="tutorial-skip" onClick={finish}>{t(last ? 'Close' : 'Skip')}</button>
        {step > 0 && <button onClick={() => setStep(step - 1)}>{t('Previous')}</button>}
        {lesson.solution && !done && <button onClick={() => setHint(lesson.solution!)}>{t('Hint')}</button>}
        {task && tried && <button onClick={() => setAttempt(n => n + 1)}>{t('Try again')}</button>}
        <button className="gold" disabled={!done} onClick={() => last ? (complete(), (play ?? close)()) : setStep(step + 1)}>{t(last ? 'Start playing' : 'Next')}</button>
      </nav>
    </section>
  </main>
}
