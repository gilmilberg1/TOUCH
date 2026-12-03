/** A pausable stopwatch: it accumulates time only while it runs. */
export class Stopwatch {
  private total: number
  private since: number | undefined

  constructor(total = 0, private now: () => number = Date.now) {
    this.total = total
  }

  /** Start or stop counting. Calling it again with the same value changes nothing. */
  run(on: boolean) {
    const time = this.now()
    if (on && this.since === undefined) this.since = time
    else if (!on && this.since !== undefined) {
      this.total += time - this.since
      this.since = undefined
    }
  }

  get running() { return this.since !== undefined }

  /** Milliseconds counted so far, including the current running stretch. */
  get elapsed() { return this.total + (this.since === undefined ? 0 : this.now() - this.since) }
}
