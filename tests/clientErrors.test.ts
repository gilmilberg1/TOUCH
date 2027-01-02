import { describe, expect, it } from 'vitest'
import { ClientErrors } from '../server/clientErrors'

describe('client error reports', () => {
  it('logs a cleaned line once per window and strips room keys from addresses', () => {
    const lines: string[] = []
    let now = 0
    const errors = new ClientErrors(line => lines.push(line), () => now)
    const report = { message: 'TypeError: x is undefined\nnext line', at: 'https://touch.example/TOUCH/assets/index.js?v=1#room=abc:10:5', version: '2.0.63', platform: 'web' }
    errors.report(report)
    errors.report(report)
    expect(lines).toEqual(['Client error [web 2.0.63]: TypeError: x is undefined next line @ https://touch.example/TOUCH/assets/index.js'])
    now = 11 * 60_000
    errors.report(report)
    expect(lines).toHaveLength(2)
  })
  it('ignores empty reports and caps a flood', () => {
    const lines: string[] = []
    const errors = new ClientErrors(line => lines.push(line), () => 0)
    errors.report(null)
    errors.report({ message: '' })
    for (let i = 0; i < 50; i++) errors.report({ message: 'boom ' + i })
    expect(lines).toHaveLength(30)
  })
})

describe('stored error reports for the owner board', () => {
  it('counts devices per error and day, keeps no token, and handled comes back on a new occurrence', async () => {
    const { DatabaseSync } = await import('node:sqlite')
    const { localStore } = await import('../server/store')
    const { urgentErrors } = await import('../server/clientErrors')
    const db = new DatabaseSync(':memory:')
    let now = Date.parse('2027-01-05T10:00:00Z')
    const errors = new ClientErrors(() => undefined, () => now, 0, 100, localStore(db))
    const tokens = ['a', 'b', 'c'].map(c => c.repeat(64))
    const report = { message: 'TypeError: table is undefined', at: 'https://touch.example/TOUCH/assets/index.js?room=secret:1:2', version: '2.0.177', platform: 'android' }
    errors.report(report, tokens[0]); errors.report(report, tokens[0]); errors.report(report, tokens[1])
    await new Promise(r => setTimeout(r, 30))
    let [row] = await errors.list(1)
    expect(row).toMatchObject({ times: 3, devices: 2, at: 'https://touch.example/TOUCH/assets/index.js', platform: 'android' })
    expect(urgentErrors(await errors.list(1), row.day)).toHaveLength(0)
    errors.report(report, tokens[2])
    await new Promise(r => setTimeout(r, 30))
    ;[row] = await errors.list(1)
    expect(urgentErrors([row], row.day)).toHaveLength(1)
    const dump = JSON.stringify(db.prepare('SELECT * FROM client_errors').all()) + JSON.stringify(db.prepare('SELECT * FROM client_error_devices').all())
    for (const t of tokens) expect(dump).not.toContain(t)
    now += 60_000
    await errors.handle(row.key)
    expect(urgentErrors(await errors.list(1), row.day)).toHaveLength(0)
    now += 60_000
    errors.report(report, tokens[0])
    await new Promise(r => setTimeout(r, 30))
    expect(urgentErrors(await errors.list(1), row.day)).toHaveLength(1)
  })
})
