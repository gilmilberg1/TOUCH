import { createServer, request, type Server } from 'node:http'
import { afterEach, describe, expect, it } from 'vitest'
import { Live } from '../server/live'

/** Opens a stream to the test server and collects what arrives. */
function listen(port: number) {
  const got: string[] = []
  const req = request({ host: '127.0.0.1', port, path: '/' }, res => res.on('data', chunk => got.push(String(chunk))))
  req.end()
  return { got, close: () => req.destroy() }
}
const tick = (ms = 60) => new Promise(resolve => setTimeout(resolve, ms))

describe('live channel', () => {
  let server: Server | undefined
  afterEach(() => { server?.close(); server = undefined })

  it('says hello with the version and tells only the right player about their wallet', async () => {
    const live = new Live('9.9.9')
    let next = 0
    server = createServer((req, res) => live.open(req, res, ['a', 'b'][next++]))
    await new Promise<void>(resolve => server!.listen(0, '127.0.0.1', resolve))
    const port = (server.address() as { port: number }).port
    const a = listen(port); await tick()
    const b = listen(port); await tick()
    expect(live.count).toBe(2)
    expect(a.got.join('')).toContain('event: hello\ndata: {"version":"9.9.9"}')
    live.player('b', 'wallet'); await tick()
    expect(b.got.join('')).toContain('event: wallet')
    expect(a.got.join('')).not.toContain('event: wallet')
    a.close(); b.close(); await tick()
    expect(live.count).toBe(0)
  })

  it('joins a burst of shared changes into one message', async () => {
    const live = new Live('1')
    server = createServer((req, res) => live.open(req, res, 'a'))
    await new Promise<void>(resolve => server!.listen(0, '127.0.0.1', resolve))
    const a = listen((server.address() as { port: number }).port); await tick()
    for (let i = 0; i < 5; i++) live.all('config')
    await tick(1200)
    expect(a.got.join('').match(/event: config/g)).toHaveLength(1)
    a.close(); await tick()
  })
})
