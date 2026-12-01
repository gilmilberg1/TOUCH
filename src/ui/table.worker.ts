import { createGame } from '../engine'
import { getAiSearchBudget } from '../ai'
import { Session, type Request } from './session'

let session: Session
self.onmessage = ({ data }: MessageEvent<Request>) => {
  if (data.kind === 'start') {
    session = new Session(data.initial ?? createGame(data.seed), data.mode)
    self.postMessage(session.view())
  } else if (data.kind === 'command') {
    self.postMessage({ ...session.execute(data.command, data.budget), id: data.id, kind: 'command' })
  } else if (data.kind === 'plan') {
    const budget = data.budget ?? getAiSearchBudget(data.difficulty)
    const planned = session.plan(data.difficulty, data.seed, budget)
    self.postMessage({ ...session.view(session.planMessage()), id: data.id, kind: 'plan', planned, budget })
  } else if (data.kind === 'replay') {
    self.postMessage({ ...session.replay(data.budget), id: data.id, kind: 'replay', planned: session.hasPlan(), budget: data.budget })
  } else {
    const reply = session.advance(data.budget)
    self.postMessage({ ...reply, id: data.id, kind: 'advance', planned: session.hasPlan(), budget: data.budget })
  }
}
