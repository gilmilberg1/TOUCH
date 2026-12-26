import { useEffect, useRef } from 'react'
import { matchToken, roomsApi, roomsEnabled } from './OnlineRoom'

/**
 * The live channel from the room server (server/live.ts): one stream per open game that says what changed,
 * so coins, owned items, settings, events and ratings update without a refresh. Each screen listens for the
 * kinds it shows and reloads them through its usual request.
 *
 * It uses fetch with a streamed body rather than EventSource, so the player's token travels in the
 * Authorization header and never in an address that could end up in a log.
 */
export type LiveKind = 'wallet' | 'config' | 'events' | 'rating' | 'hello'
type Listener = (kind: LiveKind, data: Record<string, unknown>) => void

const listeners = new Set<Listener>()
let started = false
/** The build the server reported last, for the new-version check. */
export let serverVersion: string | undefined

/** Calls `listener` for every live message until the returned function is called. */
export function onLive(listener: Listener) {
  listeners.add(listener)
  return () => { listeners.delete(listener) }
}
const emit = (kind: LiveKind, data: Record<string, unknown> = {}) => { for (const listener of [...listeners]) listener(kind, data) }

/** Opens the channel once for the whole app; it reconnects by itself and pauses while the game is hidden. */
export function startLive() {
  if (started || !roomsEnabled || typeof fetch !== 'function' || typeof ReadableStream === 'undefined') return
  started = true
  let controller: AbortController | undefined
  let retry: ReturnType<typeof setTimeout> | undefined
  let hiddenSince: number | undefined
  let delay = 2000
  let wasOpen = false

  const hidden = () => document.visibilityState === 'hidden'
  const connect = async () => {
    clearTimeout(retry)
    if (controller || hidden()) return
    controller = new AbortController()
    let token = ''
    try { token = matchToken() } catch { return }
    try {
      const res = await fetch(roomsApi + '/api/updates', { headers: { Authorization: 'Bearer ' + token, Accept: 'text/event-stream' }, cache: 'no-store', signal: controller.signal })
      if (!res.ok || !res.body) throw new Error('live ' + res.status)
      delay = 2000
      // Anything may have changed while the channel was down: reload everything once.
      if (wasOpen) for (const kind of ['wallet', 'config', 'events', 'rating'] as const) emit(kind)
      wasOpen = true
      const reader = res.body.pipeThrough(new TextDecoderStream()).getReader()
      let buffer = ''
      for (;;) {
        const { value, done } = await reader.read()
        if (done) break
        buffer += value
        let end
        while ((end = buffer.indexOf('\n\n')) >= 0) {
          const block = buffer.slice(0, end); buffer = buffer.slice(end + 2)
          const kind = /^event: (\w+)$/m.exec(block)?.[1] as LiveKind | undefined
          if (!kind) continue
          let data: Record<string, unknown> = {}
          try { data = JSON.parse(/^data: (.*)$/m.exec(block)?.[1] ?? '{}') } catch { /* an empty message is fine */ }
          if (kind === 'hello' && typeof data.version === 'string') serverVersion = data.version
          emit(kind, data)
        }
      }
    } catch { /* closed, offline or the server is waking: try again below */ }
    controller = undefined
    if (!hidden()) { retry = setTimeout(() => void connect(), delay); delay = Math.min(delay * 2, 30_000) }
  }

  // A game in the background for more than a minute lets go of its channel and catches up on return.
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') {
      hiddenSince = Date.now()
      setTimeout(() => { if (hiddenSince && Date.now() - hiddenSince >= 60_000) { controller?.abort(); controller = undefined } }, 60_000)
    } else {
      hiddenSince = undefined
      delay = 2000
      void connect()
    }
  })
  window.addEventListener('online', () => { delay = 2000; void connect() })
  void connect()
}

/** Runs `reload` whenever one of these kinds arrives, while the component is shown. */
export function useLive(kinds: readonly LiveKind[], reload: () => void) {
  const latest = useRef(reload)
  latest.current = reload
  const key = kinds.join()
  useEffect(() => onLive(kind => { if (kinds.includes(kind)) latest.current() }), [key]) // eslint-disable-line react-hooks/exhaustive-deps
}
