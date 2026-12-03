import { describe, expect, it } from 'vitest'
import { Stopwatch } from '../src/ui/stopwatch'

describe('stopwatch', () => {
  it('counts only while running and resumes from a saved total', () => {
    let now = 1000
    const clock = new Stopwatch(5000, () => now)
    expect(clock.elapsed).toBe(5000)
    expect(clock.running).toBe(false)
    now = 2000
    clock.run(true)
    now = 3500
    expect(clock.elapsed).toBe(6500)
    clock.run(true)
    now = 4000
    clock.run(false)
    expect(clock.elapsed).toBe(7000)
    now = 9000
    clock.run(false)
    expect(clock.elapsed).toBe(7000)
    clock.run(true)
    now = 9250
    expect(clock.running).toBe(true)
    expect(clock.elapsed).toBe(7250)
  })
})
