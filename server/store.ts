import type { DatabaseSync } from 'node:sqlite'

/** A value bound to or read from SQL: integers and floats as numbers, text as strings. */
export type Value = string | number | null
export type Row = Record<string, Value>
export type Statement = { sql: string; args?: Value[] }

/**
 * The little SQL the ratings need, on either the server's own SQLite file (tests, local runs) or a Turso
 * database (production), so that ratings outlive the free server's wiped disk.
 */
export interface Store {
  readonly kind: 'local' | 'turso'
  /** Runs one statement; a SELECT returns its rows. */
  query(sql: string, args?: Value[]): Promise<Row[]>
  /** Runs the statements in one transaction: all of them, or none. */
  transaction(statements: Statement[]): Promise<void>
}

export function localStore(db: DatabaseSync): Store {
  return {
    kind: 'local',
    async query(sql, args = []) {
      const statement = db.prepare(sql)
      if (/^\s*(select|with)\b/i.test(sql)) return statement.all(...args) as Row[]
      statement.run(...args)
      return []
    },
    async transaction(statements) {
      db.exec('BEGIN')
      try {
        for (const { sql, args = [] } of statements) db.prepare(sql).run(...args)
        db.exec('COMMIT')
      } catch (error) { db.exec('ROLLBACK'); throw error }
    },
  }
}

// Turso's SQL over HTTP ("Hrana" pipeline, JSON): integers travel as strings, floats as numbers.
type Encoded = { type: 'null' } | { type: 'integer'; value: string } | { type: 'float'; value: number } | { type: 'text'; value: string }
type Decoded = Encoded | { type: 'blob'; base64: string }
type Result = { cols: { name: string | null }[]; rows: Decoded[][] }
type Outcome = { type: 'ok'; response: { type: string; result?: unknown } } | { type: 'error'; error: { message: string } }

const encode = (value: Value): Encoded => value === null ? { type: 'null' }
  : typeof value === 'string' ? { type: 'text', value }
    : Number.isInteger(value) ? { type: 'integer', value: String(value) } : { type: 'float', value }
const decode = (value: Decoded): Value => value.type === 'null' ? null
  : value.type === 'integer' ? Number(value.value) : value.type === 'blob' ? value.base64 : value.value
const stmt = ({ sql, args = [] }: Statement) => ({ sql, args: args.map(encode) })

/** A Turso database through its HTTP API, with no client library: `url` is the libsql:// or https:// address. */
export function tursoStore(url: string, token: string, request: typeof fetch = fetch): Store {
  const endpoint = url.trim().replace(/^libsql:\/\//, 'https://').replace(/\/+$/, '') + '/v2/pipeline'
  if (!/^https:\/\/[^/]+\/v2\/pipeline$/.test(endpoint)) throw new Error('TURSO_URL must be a libsql:// or https:// database address')
  async function send(work: object) {
    const res = await request(endpoint, {
      method: 'POST', signal: AbortSignal.timeout(10_000),
      headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
      body: JSON.stringify({ requests: [work, { type: 'close' }] }),
    })
    if (!res.ok) throw new Error(`Turso answered ${res.status}`)
    const outcome = ((await res.json()) as { results: Outcome[] }).results[0]
    if (outcome.type === 'error') throw new Error('Turso: ' + outcome.error.message)
    return outcome.response.result
  }
  return {
    kind: 'turso',
    async query(sql, args = []) {
      const result = await send({ type: 'execute', stmt: stmt({ sql, args }) }) as Result
      return result.rows.map(row => Object.fromEntries(row.map((value, i) => [result.cols[i].name ?? String(i), decode(value)])))
    },
    async transaction(statements) {
      // BEGIN, each statement only if the one before it worked, COMMIT if all did, otherwise ROLLBACK.
      const commit = statements.length + 1
      const steps = [{ stmt: stmt({ sql: 'BEGIN' }) },
        ...statements.map((s, i) => ({ stmt: stmt(s), condition: { type: 'ok', step: i } })),
        { stmt: stmt({ sql: 'COMMIT' }), condition: { type: 'ok', step: statements.length } },
        { stmt: stmt({ sql: 'ROLLBACK' }), condition: { type: 'not', cond: { type: 'ok', step: commit } } }]
      const result = await send({ type: 'batch', batch: { steps } }) as { step_errors: ({ message: string } | null)[] }
      const failure = result.step_errors.find(Boolean)
      if (failure) throw new Error('Turso: ' + failure.message)
    },
  }
}
