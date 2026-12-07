import type { Store } from './store'

/**
 * Records that must outlive the free server's wiped disk (scheduled events, settings, the admin log, a running
 * event's tournament), mirrored to the durable store (Turso in production). The server keeps working on its
 * local copy; writes go out a moment later, coalesced per record, and are retried until they land.
 */
export class Durable {
  private pending = new Map<string, { scope: string; id: string; value: string | null }>()
  private ready: Promise<void>
  private flushing?: Promise<void>
  failing = false
  constructor(readonly store: Store) {
    this.ready = store.query('CREATE TABLE IF NOT EXISTS durable (scope TEXT, id TEXT, value TEXT, updated INTEGER, PRIMARY KEY(scope, id))').then(() => undefined)
  }
  get kind() { return this.store.kind }
  put(scope: string, id: string, value: unknown) { this.pending.set(scope + '\u0000' + id, { scope, id, value: JSON.stringify(value) }) }
  remove(scope: string, id: string) { this.pending.set(scope + '\u0000' + id, { scope, id, value: null }) }
  /** Writes what is pending; on failure everything stays pending for the next try (newer writes win). */
  flush() {
    if (this.flushing) return this.flushing
    if (!this.pending.size) return Promise.resolve()
    const batch = [...this.pending.entries()]
    this.pending.clear()
    const now = Date.now()
    this.flushing = this.ready.then(() => this.store.transaction(batch.map(([, w]) => w.value === null
      ? { sql: 'DELETE FROM durable WHERE scope=? AND id=?', args: [w.scope, w.id] }
      : { sql: 'INSERT INTO durable(scope,id,value,updated) VALUES (?,?,?,?) ON CONFLICT(scope,id) DO UPDATE SET value=excluded.value, updated=excluded.updated', args: [w.scope, w.id, w.value, now] })))
      .then(() => { this.failing = false }, error => {
        this.failing = true
        console.error('Durable write failed:', error instanceof Error ? error.message : error)
        for (const [key, write] of batch) if (!this.pending.has(key)) this.pending.set(key, write)
      })
      .finally(() => { this.flushing = undefined })
    return this.flushing
  }
  /** Every record of a scope, as stored. */
  async all<T>(scope: string): Promise<{ id: string; value: T }[]> {
    await this.ready
    const rows = await this.store.query('SELECT id, value FROM durable WHERE scope=? ORDER BY updated', [scope])
    return rows.map(row => ({ id: String(row.id), value: JSON.parse(String(row.value)) as T }))
  }
}
