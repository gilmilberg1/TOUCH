import { createGame } from '../engine'
import { Session, type Request } from './session'

let session: Session
self.onmessage = ({ data }: MessageEvent<Request>) => {
  if (data.kind === 'start') {
    session = new Session(data.initial ?? createGame(data.seed))
    self.postMessage(session.view())
  } else {
    self.postMessage(session.execute(data.command, data.budget))
  }
}
