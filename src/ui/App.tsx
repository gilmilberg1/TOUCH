import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react'
import type { Action, GameState, Slot } from '../engine'
import type { AiDifficulty } from '../ai'
import { Board, seats } from './Board'
import { Back, Symbols } from './Card'
import type { Command, Mode, Reply, Request } from './session'
import { RendererErrorBoundary } from './RendererErrorBoundary'
import type { CameraPreset, GraphicsQuality, TableColor } from './threeLayout'
import './table.css'

const ThreeTable = lazy(() => import('./ThreeTable').then(({ ThreeTable }) => ({ default: ThreeTable })))

const rules = [
  [
    'Clear your piles',
    'Empty your stock, waste, reserve and drawn card to win. Both players share the tableau and foundations.',
  ],
  [
    'Build the table',
    'Foundations run from ace to king in one suit. Tableau cards descend in alternating colors. An empty tableau accepts any rank. You may load an adjacent rank of the same suit onto the opponent’s exposed waste or reserve.',
  ],
  [
    'Play your turn',
    'Take the shortest available route to a foundation. Before drawing, play your reserve if possible. Play or discard the drawn card. Discarding passes the turn. An empty stock recycles the waste in order.',
  ],
  [
    'Move cards',
    'Drag a card or tap it and then its destination. A drawn card is selected automatically. Select a covered tableau card to move its chain. Use Tab and Enter with a keyboard, or Escape to cancel selection. Long fans scroll sideways.',
  ],
  [
    'Call TOUCH',
    'Challenge a missed foundation route. Choose the disputed move and demonstrate the shortest route one card at a time. A correct call transfers the turn. Each player can make three incorrect calls.',
  ],
]
function describe(action: Action) {
  if (action.kind === 'move') return `${action.move.from.kind} → ${action.move.to.kind}`
  if (action.kind === 'chain') return `Chain · ${action.count} cards`
  return action.kind
}
function describeSlot(slot: Slot) {
  return 'index' in slot ? `${slot.kind} ${slot.index + 1}` : `${seats[slot.player]} ${slot.kind}`
}
const MAX_SEARCH_BUDGET = 100_000

export function App({ initial }: { initial?: GameState }) {
  const worker = useRef<Worker | null>(null),
    pending = useRef(false)
  const generation = useRef(0)
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const retryPlan = useRef<(() => void) | undefined>(undefined)
  const planBudget = useRef(0)
  const actionBudget = useRef(10_000)
  const settings = useRef({ difficulty: 'normal' as AiDifficulty, speed: 500 })
  const [playing, setPlaying] = useState(!!initial)
  const [mode, setMode] = useState<Mode>('local')
  const [difficulty, setDifficulty] = useState<AiDifficulty>('normal')
  const [speed, setSpeed] = useState(500)
  const [orientation, setOrientation] = useState<'auto' | 'portrait' | 'landscape'>('auto')
  const [tableColor, setTableColor] = useState<TableColor>('emerald')
  const [renderer, setRenderer] = useState<'2d' | '3d'>('2d')
  const [camera, setCamera] = useState<CameraPreset>('player')
  const [quality, setQuality] = useState<GraphicsQuality>(() =>
    typeof window !== 'undefined' && window.innerWidth < 700 ? 'low' : 'medium',
  )
  const [animationSpeed, setAnimationSpeed] = useState(1)
  const [rendererNotice, setRendererNotice] = useState('')
  const [thinking, setThinking] = useState(false)
  const [stalled, setStalled] = useState(false)
  settings.current = { difficulty, speed }
  const [round, newRound] = useState(0),
    [reply, setReply] = useState<Reply>(),
    [busy, setBusy] = useState(false)
  const last = useRef<{ command: Command; budget: number } | undefined>(undefined)
  const [modal, setModal] = useState<'rules' | 'restart' | 'settings' | 'controls'>()
  const [started, setStarted] = useState(Date.now),
    [ended, setEnded] = useState(0)
  const dialog = useRef<HTMLDialogElement>(null)
  const tap = useRef<{ button: HTMLButtonElement; x: number; y: number } | null>(null)
  // Some touch browsers suppress the compatibility click just after a drag.
  // Activate a stationary single-finger tap once, using the same button action as a keyboard click.
  function startTap(e: React.TouchEvent) {
    const button = (e.target as Element).closest('button')
    const point = e.touches[0]
    tap.current =
      button && !button.disabled && e.touches.length === 1 ? { button, x: point.clientX, y: point.clientY } : null
  }
  function trackTap(e: React.TouchEvent) {
    const point = e.changedTouches[0],
      start = tap.current
    if (start && Math.hypot(point.clientX - start.x, point.clientY - start.y) > 6) tap.current = null
  }
  function endTap(e: React.TouchEvent) {
    trackTap(e)
    const start = tap.current,
      point = e.changedTouches[0]
    tap.current = null
    if (
      !start ||
      !e.cancelable ||
      e.touches.length ||
      !start.button.contains(document.elementFromPoint(point.clientX, point.clientY))
    )
      return
    e.preventDefault()
    start.button.click()
  }
  useEffect(() => {
    if (!playing) return
    const w = new Worker(new URL('./table.worker.ts', import.meta.url), { type: 'module' })
    worker.current = w
    pending.current = true
    setBusy(true)
    setReply(undefined)
    setStalled(false)
    planBudget.current = 0
    actionBudget.current = 10_000
    setStarted(Date.now())
    last.current = undefined
    const schedule = (kind: 'plan' | 'advance', delay: number) => {
      const id = generation.current
      clearTimeout(timer.current)
      timer.current = setTimeout(() => {
        if (worker.current !== w || generation.current !== id) return
        if (kind === 'plan') {
          setThinking(true)
          w.postMessage({ kind, id, difficulty: settings.current.difficulty,
            seed: crypto.getRandomValues(new Uint32Array(1))[0], budget: planBudget.current || undefined } satisfies Request)
        } else {
          pending.current = true
          setBusy(true)
          w.postMessage({ kind, id, budget: actionBudget.current } satisfies Request)
        }
      }, delay)
    }
    retryPlan.current = () => schedule('plan', 0)
    w.onmessage = ({ data }: MessageEvent<Reply & { id?: number; kind?: 'plan' | 'advance' | 'command' | 'replay'; planned?: boolean; budget?: number }>) => {
      if (worker.current !== w) return
      if (data.id !== undefined && data.id !== generation.current) return
      if (data.kind === 'plan') {
        setThinking(false)
        if (data.planned) {
          setStalled(false)
          retryPlan.current = () => schedule('plan', 0)
          actionBudget.current = data.budget ?? 10_000
          planBudget.current = 0
          schedule('advance', settings.current.speed)
        } else if (data.message) {
          retryPlan.current = () => schedule('plan', 0)
          actionBudget.current = data.budget ?? 10_000
          planBudget.current = Math.min(MAX_SEARCH_BUDGET, actionBudget.current * 2)
          setStalled(true)
          setReply(data)
        }
        return
      }
      pending.current = false
      setBusy(false)
      setReply(data)
      if (data.view.end) setEnded(Date.now())
      if (data.kind === 'advance' && data.unknown && data.planned) {
        setStalled(true)
        planBudget.current = Math.min(
          MAX_SEARCH_BUDGET,
          Math.max(data.budget ?? 0, actionBudget.current) * 2,
        )
        retryPlan.current = () => {
          setStalled(false)
          actionBudget.current = planBudget.current
          planBudget.current = 0
          schedule('advance', 0)
        }
        return
      }
      if (data.kind === 'advance') setStalled(false)
      if (mode === 'computer' && !data.view.end) {
        if (data.kind === 'advance' && data.planned && !data.view.proof) schedule('advance', settings.current.speed)
        else if (!data.view.proof) schedule('plan', 0)
      }
    }
    w.onerror = () => {
      if (worker.current === w) {
        pending.current = false
        setBusy(false)
        setModal('restart')
      }
    }
    w.postMessage({
      kind: 'start',
      seed: crypto.getRandomValues(new Uint32Array(1))[0],
      initial: round === 0 ? initial : undefined,
      mode,
    } satisfies Request)
    return () => {
      generation.current++
      clearTimeout(timer.current)
      retryPlan.current = undefined
      setThinking(false)
      setStalled(false)
      planBudget.current = 0
      worker.current = null
      w.terminate()
    }
  }, [round, initial, mode, playing])
  useEffect(() => {
    if (modal && !dialog.current?.open) dialog.current?.showModal()
    else if (!modal) dialog.current?.close()
  }, [modal])
  const send = useCallback((command: Command, budget = 10000) => {
    if (pending.current || !worker.current) return
    clearTimeout(timer.current)
    generation.current++
    setThinking(false)
    setStalled(false)
    planBudget.current = 0
    last.current = { command, budget }
    pending.current = true
    setBusy(true)
    worker.current.postMessage({ kind: 'command', command, budget, id: generation.current } satisfies Request)
  }, [])
  const restart = () => {
    setModal(undefined)
    newRound((n) => n + 1)
  }
  const rendererFailure = useCallback((error: Error) => {
    setRenderer('2d')
    setRendererNotice(`3D rendering failed; switched to 2D. ${error.message}`)
  }, [])
  const proofStep = (kind: 'advance' | 'replay') => {
    if (pending.current || !worker.current) return
    clearTimeout(timer.current)
    pending.current = true
    setBusy(true)
    worker.current.postMessage({ kind, id: generation.current, budget: actionBudget.current } satisfies Request)
  }
  const view = reply?.view,
    proof = view?.proof,
    computerTurn = mode === 'computer' && !!view && view.position.active === 1,
    computerProof = mode === 'computer' && proof?.challenger === 1
  if (!playing) {
    return (
      <main className="lobby">
        <Symbols />
        <section className="lobby-shell" aria-labelledby="lobby-title">
          <div className="lobby-intro">
            <div className="lobby-brand"><span aria-hidden="true">♠</span> TOUCH</div>
            <div className="lobby-cards" aria-hidden="true">
              <Back player={1} /><Back player={0} />
            </div>
            <p className="lobby-eyebrow">A game of opportunity</p>
            <h1 id="lobby-title">A place at the table.</h1>
            <p>Two decks. Shared foundations. Every move is a chance to call TOUCH.</p>
          </div>
          <div className="lobby-setup">
            <p className="lobby-eyebrow">New round</p>
            <h2>Choose your game</h2>
            <div className="mode-options" role="group" aria-label="Game mode">
              <button type="button" className={'mode-choice' + (mode === 'local' ? ' chosen' : '')}
                aria-pressed={mode === 'local'} onClick={() => setMode('local')}>
                <span aria-hidden="true">♧</span><strong>Local two-player</strong><small>Share this device</small>
              </button>
              <button type="button" className={'mode-choice' + (mode === 'computer' ? ' chosen' : '')}
                aria-pressed={mode === 'computer'} onClick={() => setMode('computer')}>
                <span aria-hidden="true">♢</span><strong>Play the computer</strong><small>Take the South seat</small>
              </button>
            </div>
            {mode === 'computer' && (
              <div className="lobby-options">
                <label>Computer difficulty
                  <select value={difficulty} onChange={(e) => setDifficulty(e.target.value as AiDifficulty)}>
                    <option value="easy">Easy</option><option value="normal">Normal</option>
                    <option value="hard">Hard</option><option value="expert">Expert</option>
                  </select>
                </label>
                <label>Move delay · {speed} ms
                  <input type="range" min="200" max="2000" step="100" value={speed} onChange={(e) => setSpeed(Number(e.target.value))} />
                </label>
              </div>
            )}
            <button className="gold deal" onClick={() => setPlaying(true)}>Deal cards <span aria-hidden="true">→</span></button>
            <p className="lobby-note">Local play · No account required</p>
          </div>
        </section>
      </main>
    )
  }
  return (
    <main
      className={'room orientation-' + orientation + ' table-' + tableColor}
      onTouchStartCapture={startTap}
      onTouchMoveCapture={trackTap}
      onTouchEndCapture={endTap}
      onTouchCancelCapture={() => {
        tap.current = null
      }}
    >
      <Symbols />
      <header>
        <div className="brand">
          <span aria-hidden="true">♠</span> TOUCH
        </div>
        <div className="mode">
          {mode === 'local' ? 'Local two-player' : 'Computer · ' + difficulty} <small className="build-version" aria-label={'Build ' + __BUILD_SHA__}>{__BUILD_SHA__}</small>
        </div>
        <nav>
          <button aria-haspopup="dialog" onClick={() => setModal('controls')}>Table menu</button>
        </nav>
      </header>
      {view && reply && (
        <>
          {view.end ? (
            <section className="result">
              <div className="big-spade">♠</div>
              <h1>
                {view.end.kind === 'win'
                  ? (mode === 'computer' && view.end.player === 1 ? 'Computer' : seats[view.end.player]) + ' wins'
                  : view.end.kind === 'draw'
                    ? 'Round drawn'
                    : 'Starting tie unresolved'}
              </h1>
              <p>
                {Math.max(0, Math.round((ended - started) / 1000))} seconds ·{' '}
                {view.history.filter((e) => e.kind === 'action').length} actions
              </p>
              <button className="gold" onClick={restart}>
                Rematch
              </button>
              <button onClick={() => { setModal(undefined); setPlaying(false); newRound(n => n + 1) }}>Menu</button>
            </section>
          ) : (
            <>
              {renderer === '3d' ? (
                <RendererErrorBoundary onError={rendererFailure}>
                  <Suspense fallback={<div className="three-stage three-loading" role="status">Loading 3D table…</div>}>
                    <ThreeTable
                      key={round}
                      view={view}
                      send={send}
                      busy={busy || (!!computerTurn && !proof) || !!computerProof}
                      camera={camera}
                      quality={quality}
                      tableColor={tableColor}
                      animationSpeed={animationSpeed}
                      onUnavailable={rendererFailure}
                    />
                  </Suspense>
                </RendererErrorBoundary>
              ) : (
                <Board key={round} view={view} send={send} busy={busy || (!!computerTurn && !proof) || !!computerProof} computer={mode === 'computer'} />
              )}
              <footer className={proof ? 'proof' : ''}>
                <div className="status" role="status">
                  <strong>
                    {proof ? 'TOUCH proof · ' + (mode === 'computer' && proof.challenger === 1 ? 'Computer' : seats[proof.challenger]) : (computerTurn ? 'Computer' : seats[view.position.active]) + ' to play'}
                  </strong>
                  <small>
                    {rendererNotice || (busy || thinking
                      ? 'Checking…'
                      : reply.message ||
                        (proof
                          ? computerProof
                            ? proof.moves.length
                              ? `Move ${proof.moves.length}: ${describeSlot(proof.moves[proof.moves.length - 1].from)} → ${describeSlot(proof.moves[proof.moves.length - 1].to)}${proof.closed ? ' · Review before continuing.' : ''}`
                              : 'Inspect the disputed position, then advance each proof move.'
                            : proof.closed
                            ? 'Submit or reset this demonstration.'
                            : proof.moves.length
                              ? proof.moves.length +
                                ' proof move' +
                                (proof.moves.length === 1 ? '' : 's') +
                                ' · Continue or submit.'
                              : 'Demonstrate your route, then submit.'
                          : view.phase === 'drawn'
                            ? 'Play or discard the drawn card.'
                            : 'Select a card or draw from your stock.'))}
                  </small>
                </div>
                <div className="controls">
                  {stalled && (
                    <button disabled={busy || thinking || actionBudget.current >= MAX_SEARCH_BUDGET}
                      onClick={() => retryPlan.current?.()}>
                      {actionBudget.current >= MAX_SEARCH_BUDGET
                        ? 'Search limit reached'
                        : reply.message.includes('TOUCH') ? 'Retry TOUCH search' : 'Retry computer search'}
                    </button>
                  )}
                  {reply.unknown && last.current && !stalled && (
                    <button
                      disabled={busy || !!computerProof || last.current.budget >= MAX_SEARCH_BUDGET}
                      onClick={() => {
                        const attempt = last.current!
                        send(attempt.command, Math.min(MAX_SEARCH_BUDGET, attempt.budget * 2))
                      }}
                    >
                      {last.current.budget >= MAX_SEARCH_BUDGET ? 'Search limit reached' : 'Retry search'}
                    </button>
                  )}
                  {computerProof ? (
                    <>
                      <button disabled={busy || stalled} onClick={() => proofStep('replay')}>Replay proof</button>
                      <button className="gold" disabled={busy || stalled} onClick={() => proofStep('advance')}>
                        {proof.closed ? 'Accept and continue' : 'Next proof move'}
                      </button>
                    </>
                  ) : proof ? (
                    <>
                      <label className="baseline">
                        Before move{' '}
                        <select
                          aria-label="Disputed move"
                          value={proof.baseline}
                          disabled={busy}
                          onChange={(e) => send({ kind: 'call', baseline: Number(e.target.value) })}
                        >
                          {view.decisions.map((d) => (
                            <option key={d.index} value={d.index}>
                              {d.index + 1} · {describe(d.action)}
                            </option>
                          ))}
                        </select>
                      </label>
                      <button disabled={busy || !!computerProof} onClick={() => send({ kind: 'call', baseline: proof.baseline })}>
                        Reset proof
                      </button>
                      <button className="gold" disabled={busy || !!computerProof} onClick={() => send({ kind: 'finish' })}>
                        Submit proof
                      </button>
                    </>
                  ) : (
                    <>
                      {view.phase === 'drawn' ? (
                        <button
                          disabled={busy || !!computerTurn}
                          onClick={() => send({ kind: 'play', action: { kind: 'discard' } })}
                        >
                          Discard
                        </button>
                      ) : (
                        view.position.players[view.position.active].stockCount +
                          view.position.players[view.position.active].wasteCount ===
                          0 && (
                          <button disabled={busy || !!computerTurn} onClick={() => send({ kind: 'play', action: { kind: 'pass' } })}>
                            Pass turn
                          </button>
                        )
                      )}
                      <button
                        className="gold touch"
                        disabled={busy || view.wrongCalls[view.challenger] >= 3 || (mode === 'computer' && view.challenger !== 0)}
                        onClick={() => send({ kind: 'call' })}
                      >
                        Call TOUCH
                      </button>
                    </>
                  )}
                </div>
              </footer>
            </>
          )}
        </>
      )}
      <dialog ref={dialog} onCancel={() => setModal(undefined)} aria-labelledby="dialog-title">
        <h2 id="dialog-title">
          {modal === 'rules' ? 'Table rules' : modal === 'restart' ? 'Restart this round?' : modal === 'settings' ? 'Table settings' : 'Table menu'}
        </h2>
        {modal === 'rules' ? (
          rules.map(([title, body]) => (
            <section key={title}>
              <h3>{title}</h3>
              <p>{body}</p>
            </section>
          ))
        ) : modal === 'restart' ? (
          <p>A new deal will replace this round.</p>
        ) : modal === 'settings' ? (
          <div className="settings">
            <label>Rendering mode
              <select
                value={renderer}
                onChange={(e) => {
                  const next = e.target.value as '2d' | '3d'
                  setRenderer(next)
                  setRendererNotice('')
                }}
              >
                <option value="2d">2D table</option>
                <option value="3d">3D table</option>
              </select>
            </label>
            <label>Table color
              <select value={tableColor} onChange={(e) => setTableColor(e.target.value as typeof tableColor)}>
                <option value="emerald">Emerald</option>
                <option value="navy">Navy blue</option>
                <option value="burgundy">Burgundy red</option>
                <option value="slate">Slate</option>
              </select>
            </label>
            <label>Camera view
              <select value={camera} onChange={(e) => setCamera(e.target.value as CameraPreset)}>
                <option value="player">Player</option>
                <option value="cinematic">Cinematic</option>
                <option value="top">Top</option>
              </select>
            </label>
            <label>Graphics quality
              <select value={quality} onChange={(e) => setQuality(e.target.value as GraphicsQuality)}>
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
              </select>
            </label>
            <label>3D animation speed · {animationSpeed.toFixed(1)}×
              <input
                type="range"
                min="0.5"
                max="1.5"
                step="0.25"
                value={animationSpeed}
                onChange={(e) => setAnimationSpeed(Number(e.target.value))}
              />
            </label>
            {rendererNotice && <p role="status">{rendererNotice}</p>}
            <label>Game mode
              <select value={mode} onChange={(e) => { setModal(undefined); setMode(e.target.value as Mode); newRound(n => n + 1) }}>
                <option value="local">Local two-player</option>
                <option value="computer">Human vs computer</option>
              </select>
            </label>
            <label>Computer difficulty
              <select value={difficulty} onChange={(e) => setDifficulty(e.target.value as AiDifficulty)}>
                <option value="easy">Easy</option><option value="normal">Normal</option>
                <option value="hard">Hard</option><option value="expert">Expert</option>
              </select>
            </label>
            <label>Computer move delay · {speed} ms
              <input type="range" min="200" max="2000" step="100" value={speed} onChange={(e) => setSpeed(Number(e.target.value))} />
            </label>
            <label>Layout
              <select value={orientation} onChange={(e) => setOrientation(e.target.value as typeof orientation)}>
                <option value="auto">Auto</option><option value="portrait">Portrait</option><option value="landscape">Landscape (compact)</option>
              </select>
            </label>
          </div>
        ) : (
          <div className="menu-options">
            <button onClick={() => setModal('rules')}>Rules</button>
            <button onClick={() => setModal('settings')}>Settings</button>
            <button onClick={() => setModal('restart')}>Restart</button>
          </div>
        )}
        <div className="controls">
          <button onClick={() => setModal(undefined)}>{modal === 'rules' ? 'Close' : 'Back'}</button>
          {(modal === 'restart' || modal === 'settings') && (
            <button className="gold" onClick={restart}>
              {modal === 'restart' ? 'Restart round' : 'New round'}
            </button>
          )}
        </div>
      </dialog>
    </main>
  )
}
