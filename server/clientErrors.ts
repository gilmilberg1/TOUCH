/**
 * Error reports from players' devices: a short message and where it happened, written to the server log so the
 * owner can see what breaks in the field. Nothing is stored. Addresses lose their query and fragment (which can hold
 * room keys), text is cut short, repeats of one error are logged once per window, and a global cap stops floods.
 */
export class ClientErrors {
  private seen = new Map<string, number>()
  private window: number[] = []

  constructor(private log: (line: string) => void = line => console.log(line), private now = () => Date.now(),
    private repeatMs = 10 * 60_000, private perMinute = 30) {}

  report(body: unknown): { ok: true } {
    const input = typeof body === 'object' && body ? body as Record<string, unknown> : {}
    const text = (value: unknown, max: number) => typeof value === 'string'
      ? value.replace(/https?:\/\/[^\s)]+/g, url => url.replace(/[?#].*$/, '')).replace(/[\r\n\t]+/g, ' ').replace(/[^\x20-\x7e֐-׿]/g, '').slice(0, max) : ''
    const message = text(input.message, 240)
    if (!message) return { ok: true }
    const at = text(input.at, 160), version = text(input.version, 20), platform = input.platform === 'android' ? 'android' : 'web'
    const now = this.now()
    const key = message + '|' + at
    if ((this.seen.get(key) ?? -Infinity) > now - this.repeatMs) return { ok: true }
    this.window = this.window.filter(t => t > now - 60_000)
    if (this.window.length >= this.perMinute) return { ok: true }
    this.window.push(now)
    this.seen.set(key, now)
    if (this.seen.size > 500) for (const [k, t] of this.seen) if (t <= now - this.repeatMs) this.seen.delete(k)
    this.log(`Client error [${platform} ${version}]: ${message}${at ? ' @ ' + at : ''}`)
    return { ok: true }
  }
}
