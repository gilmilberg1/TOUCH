import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import type { End, GameState, Pair, Personal, Pile, Player, Position } from '../engine'
import { Board } from './Board'
import { Symbols } from './Card'
import { translate, type Language } from './language'
import { screen } from './session'

type Demo = { title: string; body: string; target: string; states: readonly GameState[] }
const personal = (reserve: Pile, stock: Pile, waste: Pile = [], drawn: number | null = null): Personal => ({ reserve, stock, waste, drawn })
const cards = (length: number, from: number) => Array.from({ length }, (_, index) => from + index)
function state({ players, tableau, foundations, active = 0, phase = 'preDraw', end }: {
  players?: Pair<Personal>; tableau?: readonly Pile[]; foundations?: readonly Pile[]
  active?: Player; phase?: Position['phase']; end?: End
} = {}): GameState {
  return {
    position: {
      players: players ?? [personal(cards(13, 78), cards(13, 91)), personal(cards(13, 52), cards(13, 65))],
      tableau: tableau ?? [[3], [16], [29], [42], [7], [20], [33], [46]],
      foundations: foundations ?? Array.from({ length: 8 }, () => []), active, phase,
    },
    history: [], wrongCalls: [0, 0], turnStart: 0, boundaries: {}, repeatLimit: 3, end,
  }
}
const commonPlayers: Pair<Personal> = [personal(cards(13, 78), cards(13, 91)), personal(cards(13, 52), cards(13, 65))]
const demos: readonly Demo[] = [
  { title:'Welcome to TOUCH', body:'Be the first to empty your stock, waste, reserve and drawn card. Both players use the same central table.', target:'.surface', states:[state()] },
  { title:'Your side of the table', body:'Your stock, waste and reserve are always closest to you. The highlighted name shows whose turn it is.', target:'.surface>.seat:last-of-type', states:[state()] },
  { title:'Your three personal piles', body:'Draw from the stock. Your waste shows discarded cards. Before drawing, play the exposed reserve card whenever it has a legal route.', target:'.surface>.seat:last-of-type .personal', states:[state()] },
  { title:'Black on red, red on black', body:'Tableau cards descend one rank and alternate color. Watch the black six move onto the red seven. A valid descending chain moves together.', target:'.tableau-column', states:[
    state({tableau:[[19],[5],[29],[42],[7],[20],[33],[46]]}), state({tableau:[[19,5],[],[29],[42],[7],[20],[33],[46]]}),
  ] },
  { title:'Build a foundation', body:'Foundations rise from ace to king in one suit. Watch the three of clubs follow the ace and two. Required foundation routes take priority.', target:'.foundations', states:[
    state({tableau:[[2],[16],[29],[42],[7],[20],[33],[46]],foundations:[[0,1],[],[],[],[],[],[],[]]}),
    state({tableau:[[],[16],[29],[42],[7],[20],[33],[46]],foundations:[[0,1,2],[],[],[],[],[],[],[]]}),
  ] },
  { title:'The reserve must play first', body:'The exposed reserve card is mandatory when it has a legal route. Watch its ace move to an empty foundation before the stock can be drawn.', target:'.surface>.seat:last-of-type .personal', states:[
    state({players:[personal([...cards(12,8),39],cards(13,91)),commonPlayers[1]],tableau:[[3],[21],[22],[23],[24],[25],[38],[40]]}),
    state({players:[personal(cards(12,8),cards(13,91)),commonPlayers[1]],tableau:[[3],[21],[22],[23],[24],[25],[38],[40]],foundations:[[39],[],[],[],[],[],[],[]]}),
  ] },
  { title:'Draw and play one card', body:'Tap the stock to draw. Watch the black nine appear, then move onto the red ten. You may instead discard it to end your turn.', target:'.surface>.seat:last-of-type .personal', states:[
    state({players:[personal(cards(13,78),[...cards(12,91),8]),commonPlayers[1]],tableau:[[22],[16],[29],[42],[7],[20],[33],[46]]}),
    state({players:[personal(cards(13,78),cards(12,91),[],8),commonPlayers[1]],tableau:[[22],[16],[29],[42],[7],[20],[33],[46]],phase:'drawn'}),
    state({players:[personal(cards(13,78),cards(12,91)),commonPlayers[1]],tableau:[[22,8],[16],[29],[42],[7],[20],[33],[46]]}),
  ] },
  { title:'Call TOUCH', body:'If your partner misses a required foundation route, call TOUCH and demonstrate the shortest route. Each player gets three incorrect calls.', target:'footer .touch', states:[state({active:1})] },
  { title:'You are ready', body:'Empty every personal pile to win. Watch the active-player highlight, plan foundation routes and call TOUCH at the right moment.', target:'.surface', states:[state({players:[personal([],[]),commonPlayers[1]],end:{kind:'win',player:0}})] },
]

export function Tutorial({ language, picker, close }: { language: Language; picker: ReactNode; close: () => void }) {
  const [step, setStep] = useState(0), [frame, setFrame] = useState(0)
  const [placement, setPlacement] = useState<'top'|'bottom'>('bottom')
  const root = useRef<HTMLElement>(null), demo = demos[step]
  const t = (text: string) => translate(language, text)
  const views = useMemo(() => demo.states.map(screen), [demo])
  useEffect(() => {
    setFrame(0)
    if (views.length < 2) return
    const timer = setInterval(() => setFrame(current => (current + 1) % views.length), 1500)
    return () => clearInterval(timer)
  }, [views])
  useLayoutEffect(() => {
    const stage = root.current
    if (!stage) return
    const targets = [...stage.querySelectorAll<HTMLElement>(demo.target)]
    targets.forEach(target => target.classList.add('tutorial-focus'))
    const place = () => {
      const rect = targets[0]?.getBoundingClientRect()
      if (rect) setPlacement(rect.top + rect.height / 2 > innerHeight / 2 ? 'top' : 'bottom')
    }
    place(); addEventListener('resize', place)
    return () => { removeEventListener('resize', place); targets.forEach(target => target.classList.remove('tutorial-focus')) }
  }, [demo])
  const finish = () => { try { localStorage.setItem('touch-tutorial-complete', '1') } catch { /* optional */ }; close() }
  return <main ref={root} className="room orientation-auto table-emerald tutorial-stage" dir={language === 'he' ? 'rtl' : 'ltr'}>
    <Symbols /><header><div className="brand">♠ TOUCH</div>{picker}</header>
    <Board key={step} language={language} view={views[frame]} send={() => {}} busy />
    <footer><div className="status"><strong>{t(views[frame].position.active ? 'Partner’s turn' : 'Your turn')}</strong></div><button className="gold touch">{t('Call TOUCH')}</button></footer>
    <section className={`tutorial-card ${placement}`} role="dialog" aria-modal="true" aria-labelledby="tutorial-title">
      <div className="tutorial-progress" aria-label={`${step + 1} / ${demos.length}`}>{demos.map((_, index) => <i key={index} className={index <= step ? 'on' : ''} />)}</div>
      <p>{t('LEARN TO PLAY')} · {step + 1}/{demos.length}</p><h2 id="tutorial-title">{t(demo.title)}</h2><div>{t(demo.body)}</div>
      <nav><button onClick={finish}>{t('Skip')}</button>{step > 0 && <button onClick={() => setStep(step - 1)}>{t('Previous')}</button>}<button className="gold" onClick={() => step === demos.length - 1 ? finish() : setStep(step + 1)}>{t(step === demos.length - 1 ? 'Start playing' : 'Next')}</button></nav>
    </section>
  </main>
}
