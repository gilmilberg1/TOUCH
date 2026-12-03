import { createGame } from '../engine'
import { getAiSearchBudget } from '../ai'
import { Session, type Request } from './session'

let session: Session
// Each reply carries the full round when no TOUCH dispute is open, so the page can save it for resuming.
const post = (message: object) => {
  const { state, interruption } = session.checkpoint()
  self.postMessage(interruption || state.proof ? message : { ...message, saved: state })
}
self.onmessage = ({ data }: MessageEvent<Request>) => {
  if (data.kind === 'start') {
    session = new Session(data.initial ?? createGame(data.seed), data.mode)
    post(session.view())
  } else if (data.kind === 'command') {
    post({ ...session.execute(data.command, data.budget), id: data.id, kind: 'command' })
  } else if (data.kind === 'plan') {
    const budget = data.budget ?? getAiSearchBudget(data.difficulty)
    const planned = session.plan(data.difficulty, data.seed, budget)
    self.postMessage({ ...session.view(session.planMessage()), id: data.id, kind: 'plan', planned, budget, step: session.plannedKind() })
  } else if (data.kind === 'hint') {
    self.postMessage({ kind: 'hint', id: data.id, action: session.hint(data.seed, data.budget) })
  } else if (data.kind === 'undo') {
    post({ ...session.undo(), id: data.id, kind: 'command' })
  } else if (data.kind === 'replay') {
    post({ ...session.replay(data.budget), id: data.id, kind: 'replay', planned: session.hasPlan(), budget: data.budget })
  } else {
    const reply = session.advance(data.budget)
    post({ ...reply, id: data.id, kind: 'advance', planned: session.hasPlan(), budget: data.budget })
  }
}
