import type { IncomingMessage, ServerResponse } from 'node:http'

/**
 * One live channel per open game, so screens update without a refresh. The channel only says what changed
 * ("wallet", "config", "events", "rating"); the game then reloads that one thing through the usual routes.
 *
 * It is a Server-Sent Events stream: one idle HTTP response per player, no polling. A comment line every
 * 25 s keeps proxies from closing it. With about 200 players online that is 200 open sockets and about
 * 8 tiny writes a second for the keep-alives, which the free 0.1 CPU instance handles easily.
 */
export type LiveKind = 'wallet' | 'config' | 'events' | 'rating'

const MAX_CLIENTS = 3000
const PER_PLAYER = 4
const KEEPALIVE_MS = 25_000

export class Live {
  private readonly clients = new Map<ServerResponse, string>()
  private timer: NodeJS.Timeout | undefined
  private readonly pending = new Map<LiveKind, NodeJS.Timeout>()

  constructor(private readonly version: string) {}

  get count() { return this.clients.size }

  /** Opens a stream for the player with this digest. */
  open(req: IncomingMessage, res: ServerResponse, digest: string) {
    let mine = 0
    for (const owner of this.clients.values()) if (owner === digest) mine++
    if (this.clients.size >= MAX_CLIENTS || mine >= PER_PLAYER) { res.writeHead(429, { 'Content-Type': 'application/json' }).end('{"error":"Too many live channels"}'); return }
    res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-store', 'X-Accel-Buffering': 'no', Connection: 'keep-alive' })
    res.flushHeaders?.()
    // The build this server runs, so a game left open learns of a new version without a refresh.
    res.write(`retry: 5000\nevent: hello\ndata: ${JSON.stringify({ version: this.version })}\n\n`)
    this.clients.set(res, digest)
    req.socket.setKeepAlive(true)
    req.socket.setTimeout(0)
    const close = () => { this.clients.delete(res); if (!this.clients.size) this.stop() }
    req.on('close', close)
    res.on('error', close)
    this.timer ??= setInterval(() => { for (const client of this.clients.keys()) client.write(':\n\n') }, KEEPALIVE_MS).unref()
  }

  /** Tells one player's open games that something of theirs changed. */
  player(digest: string, kind: LiveKind) {
    for (const [client, owner] of this.clients) if (owner === digest) client.write(`event: ${kind}\ndata: {}\n\n`)
  }

  /**
   * Tells every open game. Bursts (an admin saving several fields, many registrations) are joined into one
   * message a second later, so a busy moment costs one write per player, not dozens.
   */
  all(kind: LiveKind) {
    if (this.pending.has(kind)) return
    this.pending.set(kind, setTimeout(() => {
      this.pending.delete(kind)
      for (const client of this.clients.keys()) client.write(`event: ${kind}\ndata: {}\n\n`)
    }, 1000).unref())
  }

  /** Ends every stream, for a clean shutdown; the games reconnect to the next server. */
  closeAll() {
    for (const client of this.clients.keys()) client.end()
    this.clients.clear()
    this.stop()
  }

  private stop() { if (this.timer) { clearInterval(this.timer); this.timer = undefined } }
}
