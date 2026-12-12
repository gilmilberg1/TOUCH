import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react'
import { translate, type Language } from './language'

/** Successful learner actions after which idle offers and rule reminders step back. */
export const COACH_FADE = 10
/** Seconds of stillness on the learner's turn before help is offered. */
export const COACH_IDLE_MS = 10_000

/** A friendlier reason for each rejection the table can return (keys are the session's messages). */
const explanations: Record<string, string> = {
  'Play your reserve before drawing.': 'Your reserve card fits on a tableau pile, so it has to be played before you draw.',
  'That move cannot be made.': 'Tableau cards go down one rank in alternating colours. Foundations build up from the Ace in one suit.',
  'It is the other player’s turn.': 'Wait for the computer to finish its turn.',
  'Play a move before calling TOUCH.': 'Call TOUCH when the computer has just missed a card that could reach a foundation.',
  'The turn cannot pass from this position.': 'You can pass only when your stock and waste are both empty.',
  'That action is unavailable in this phase.': 'After drawing, only the drawn card can be placed or discarded.',
}

export type CoachProps = {
  language: Language
  /** The table's latest message (a rejection, a TOUCH outcome or nothing). */
  message: string
  /** The learner may act now: their turn, no proof, the table idle. */
  ready: boolean
  /** Before the learner's draw: foundation routes and the reserve come first. */
  preDraw: boolean
  /** The computer is proving a TOUCH call against the learner. */
  challenged: boolean
  /** Count of the learner's accepted actions in this game. */
  actions: number
  /** Changes on every table update, so the idle timer restarts. */
  tick: unknown
  showMove: () => void
  stop: () => void
}

/**
 * One gentle coaching line for the first game after the lessons. It explains rejections and a
 * computer TOUCH call, reminds the pre-draw order, and offers a suggested move after a pause.
 * Offers and reminders fade after a few successful actions; explanations stay until opt-out.
 */
export function Coach(props: CoachProps) {
  const { language, message, ready, preDraw, challenged, actions, tick } = props
  const t = (text: string) => translate(language, text)
  const [idle, setIdle] = useState(false)
  // Each successful action quiets the coach; a rejection brings it back a little.
  const [credit, setCredit] = useState(0)
  const seen = useRef(actions)
  useEffect(() => {
    if (actions > seen.current) setCredit(c => c + (actions - seen.current))
    seen.current = actions
  }, [actions])
  const explanation = explanations[message]
  useEffect(() => { if (explanation) setCredit(c => Math.max(0, c - 2)) }, [explanation, tick])
  const fading = credit >= COACH_FADE
  useEffect(() => {
    setIdle(false)
    if (!ready || fading) return
    const timer = setTimeout(() => setIdle(true), COACH_IDLE_MS)
    return () => clearTimeout(timer)
  }, [ready, fading, tick])

  // Sit in the open felt above the foundations, between the inner tableau lanes, on every layout.
  const [place, setPlace] = useState<CSSProperties>()
  useLayoutEffect(() => {
    const measure = () => {
      const found = document.querySelector('.surface .foundations')?.getBoundingClientRect()
      if (!found) return setPlace(undefined)
      let left = 0, right = innerWidth
      for (const lane of document.querySelectorAll('.surface [data-slot^="tableau-"]:not(.lane)')) {
        const r = lane.getBoundingClientRect()
        if (r.right <= found.left) left = Math.max(left, r.right)
        else if (r.left >= found.right) right = Math.min(right, r.left)
      }
      setPlace({ top: 'auto', bottom: innerHeight - found.top + 10, left: (left + right) / 2,
        maxWidth: Math.min(460, right - left - 16) })
    }
    measure()
    const surface = document.querySelector('.surface')
    const watch = new ResizeObserver(measure)
    if (surface) watch.observe(surface)
    addEventListener('resize', measure)
    return () => { watch.disconnect(); removeEventListener('resize', measure) }
  }, [])

  let line: string | undefined
  let offer = false
  if (challenged) line = 'The computer found a card you could have sent to a foundation. Follow its proof; the turn passes to it.'
  else if (explanation) line = explanations[message]
  else if (ready && idle) { line = 'Need a hand? See one good move.'; offer = true }
  else if (ready && preDraw && !fading && credit < 4) line = 'Before you draw: send any card that can reach a foundation, then play your reserve if it fits.'
  if (!line) return null
  return <aside className="coach" aria-live="polite" dir={language === 'he' ? 'rtl' : 'ltr'} style={place}>
    <span className="coach-mark" aria-hidden="true">♠</span>
    <p>{t(line)}</p>
    {offer && <button className="coach-show" onClick={() => { setIdle(false); props.showMove() }}>{t('Show me')}</button>}
    <button className="coach-stop" onClick={props.stop}>{t('Stop help')}</button>
  </aside>
}
