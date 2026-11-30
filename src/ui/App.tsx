import { useCallback, useEffect, useRef, useState } from 'react'
import type { Action, GameState } from '../engine'
import { Board, seats } from './Board'
import { Symbols } from './Card'
import type { Command, Reply, Request } from './session'
import './table.css'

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
    'Drag a card or tap it and then its destination. Select a covered tableau card to move its chain. Use Tab and Enter with a keyboard, or Escape to cancel selection. Long fans scroll sideways.',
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
export function App({ initial }: { initial?: GameState }) {
  const worker = useRef<Worker | null>(null),
    pending = useRef(false)
  const [round, newRound] = useState(0),
    [reply, setReply] = useState<Reply>(),
    [busy, setBusy] = useState(false)
  const last = useRef<{ command: Command; budget: number } | undefined>(undefined)
  const [modal, setModal] = useState<'rules' | 'restart' | 'menu'>()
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
    const w = new Worker(new URL('./table.worker.ts', import.meta.url), { type: 'module' })
    worker.current = w
    pending.current = true
    setBusy(true)
    setReply(undefined)
    setStarted(Date.now())
    last.current = undefined
    w.onmessage = ({ data }: MessageEvent<Reply>) => {
      if (worker.current !== w) return
      pending.current = false
      setBusy(false)
      setReply(data)
      if (data.view.end) setEnded(Date.now())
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
    } satisfies Request)
    return () => {
      worker.current = null
      w.terminate()
    }
  }, [round, initial])
  useEffect(() => {
    if (modal && !dialog.current?.open) dialog.current?.showModal()
    else if (!modal) dialog.current?.close()
  }, [modal])
  const send = useCallback((command: Command, budget = 10000) => {
    if (pending.current || !worker.current) return
    last.current = { command, budget }
    pending.current = true
    setBusy(true)
    worker.current.postMessage({ kind: 'command', command, budget } satisfies Request)
  }, [])
  const restart = () => {
    setModal(undefined)
    newRound((n) => n + 1)
  }
  const view = reply?.view,
    proof = view?.proof
  return (
    <main
      className="room"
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
          Local two-player <small className="build-version" aria-label={'Build ' + __BUILD_SHA__}>{__BUILD_SHA__}</small>
        </div>
        <nav>
          <button onClick={() => setModal('rules')}>Rules</button>
          <button onClick={() => setModal('restart')}>Restart</button>
        </nav>
      </header>
      {view && reply && (
        <>
          {view.end ? (
            <section className="result">
              <div className="big-spade">♠</div>
              <h1>
                {view.end.kind === 'win'
                  ? seats[view.end.player] + ' wins'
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
              <button onClick={() => setModal('menu')}>Menu</button>
            </section>
          ) : (
            <>
              <Board key={round} view={view} send={send} busy={busy} />
              <footer className={proof ? 'proof' : ''}>
                <div className="status" role="status">
                  <strong>
                    {proof ? 'TOUCH proof · ' + seats[proof.challenger] : seats[view.position.active] + ' to play'}
                  </strong>
                  <small>
                    {busy
                      ? 'Checking…'
                      : reply.message ||
                        (proof
                          ? proof.closed
                            ? 'Submit or reset this demonstration.'
                            : proof.moves.length
                              ? proof.moves.length +
                                ' proof move' +
                                (proof.moves.length === 1 ? '' : 's') +
                                ' · Continue or submit.'
                              : 'Demonstrate your route, then submit.'
                          : view.phase === 'drawn'
                            ? 'Play or discard the drawn card.'
                            : 'Select a card or draw from your stock.')}
                  </small>
                </div>
                <div className="controls">
                  {reply.unknown && last.current && (
                    <button
                      disabled={busy}
                      onClick={() => {
                        const attempt = last.current!
                        send(attempt.command, attempt.budget * 2)
                      }}
                    >
                      Retry search
                    </button>
                  )}
                  {proof ? (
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
                      <button disabled={busy} onClick={() => send({ kind: 'call', baseline: proof.baseline })}>
                        Reset proof
                      </button>
                      <button className="gold" disabled={busy} onClick={() => send({ kind: 'finish' })}>
                        Submit proof
                      </button>
                    </>
                  ) : (
                    <>
                      {view.phase === 'drawn' ? (
                        <button
                          disabled={busy}
                          onClick={() => send({ kind: 'play', action: { kind: 'discard' } })}
                        >
                          Discard
                        </button>
                      ) : (
                        view.position.players[view.position.active].stockCount +
                          view.position.players[view.position.active].wasteCount ===
                          0 && (
                          <button disabled={busy} onClick={() => send({ kind: 'play', action: { kind: 'pass' } })}>
                            Pass turn
                          </button>
                        )
                      )}
                      <button
                        className="gold touch"
                        disabled={busy || view.wrongCalls[view.challenger] >= 3}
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
          {modal === 'rules' ? 'Table rules' : modal === 'restart' ? 'Restart this round?' : 'Local table'}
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
        ) : (
          <p>Play a new two-player round on this device.</p>
        )}
        <div className="controls">
          <button onClick={() => setModal(undefined)}>{modal === 'rules' ? 'Close' : 'Back'}</button>
          {modal !== 'rules' && (
            <button className="gold" onClick={restart}>
              {modal === 'restart' ? 'Restart round' : 'Start round'}
            </button>
          )}
        </div>
      </dialog>
    </main>
  )
}
