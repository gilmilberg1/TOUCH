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
