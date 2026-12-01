import { useMemo, useState, type ReactNode } from 'react'
import { createGame } from '../engine'
import { Board } from './Board'
import { Symbols } from './Card'
import { translate, type Language } from './language'
import { screen } from './session'

const steps = [
  ['Welcome to TOUCH', 'Be the first to empty your stock, waste, reserve and drawn card. Both players use the same central table.'],
  ['Your side of the table', 'Your stock, waste and reserve are always closest to you. The highlighted name shows whose turn it is.'],
  ['Your three personal piles', 'Draw from the stock. Your waste shows discarded cards. Before drawing, play the exposed reserve card whenever it has a legal route.'],
  ['Tableau piles', 'Build downward one rank at a time and alternate red and black. You may move an exposed card or a valid descending chain.'],
  ['Foundation piles', 'Build each foundation upward from ace to king in one suit. When a foundation route is available, take the shortest legal route.'],
  ['Start your turn', 'First play a required reserve or foundation route. Then tap your stock to draw one card.'],
  ['Play the drawn card', 'Move the drawn card to a legal pile, or discard it. Discarding ends your turn and gives the table to your partner.'],
  ['Call TOUCH', 'If your partner misses a required foundation route, call TOUCH and demonstrate the shortest route. Each player gets three incorrect calls.'],
  ['You are ready', 'Empty every personal pile to win. Watch the active-player highlight, plan foundation routes and call TOUCH at the right moment.'],
] as const

export function Tutorial({ language, picker, close }: { language: Language; picker: ReactNode; close: () => void }) {
  const [step, setStep] = useState(0)
  const t = (text: string) => translate(language, text)
  const view = useMemo(() => screen(createGame(3)), [])
  const finish = () => {
    try { localStorage.setItem('touch-tutorial-complete', '1') } catch { /* Storage is optional. */ }
    close()
  }
  return <main className={`room orientation-auto table-emerald tutorial-stage tutorial-step-${step}`} dir={language === 'he' ? 'rtl' : 'ltr'}>
    <Symbols />
    <header><div className="brand">♠ TOUCH</div>{picker}</header>
    <Board language={language} view={view} send={() => {}} busy />
    <footer><div className="status"><strong>{t('Your turn')}</strong></div><button className="gold touch">{t('Call TOUCH')}</button></footer>
    <section className="tutorial-card" role="dialog" aria-modal="true" aria-labelledby="tutorial-title">
      <div className="tutorial-progress" aria-label={`${step + 1} / ${steps.length}`}>
        {steps.map((_, index) => <i key={index} className={index <= step ? 'on' : ''} />)}
      </div>
      <p>{t('LEARN TO PLAY')} · {step + 1}/{steps.length}</p>
      <h2 id="tutorial-title">{t(steps[step][0])}</h2>
      <div>{t(steps[step][1])}</div>
      <nav>
        <button onClick={finish}>{t('Skip')}</button>
        {step > 0 && <button onClick={() => setStep(step - 1)}>{t('Previous')}</button>}
        <button className="gold" onClick={() => step === steps.length - 1 ? finish() : setStep(step + 1)}>
          {t(step === steps.length - 1 ? 'Start playing' : 'Next')}
        </button>
      </nav>
    </section>
  </main>
}
