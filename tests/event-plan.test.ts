import { expect, test } from 'vitest'
import { countdown, eventThemes, themeOf } from '../src/ui/eventPlan'

test('each event theme has its own prize deck, and an unknown theme falls back to the first', () => {
  expect(new Set(eventThemes.map(t => t.back)).size).toBe(eventThemes.length)
  expect(themeOf('sapphire').back).toBe('zellige')
  expect(themeOf('nope')).toBe(eventThemes[0])
})

test('the countdown reads minutes, then hours, then days', () => {
  expect(countdown(61_000)).toBe('1:01')
  expect(countdown(-5)).toBe('0:00')
  expect(countdown(3_600_000 + 65_000)).toBe('1:01:05')
  expect(countdown(2 * 86_400_000 + 5 * 3_600_000)).toBe('2d 5h')
})
