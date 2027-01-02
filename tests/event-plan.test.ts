import { expect, test } from 'vitest'
import { countdown, eventThemes, nextTheme, themeOf } from '../src/ui/eventPlan'

test('each event theme has its own prize deck, and an unknown theme falls back to the first', () => {
  expect(new Set(eventThemes.map(t => t.back)).size).toBe(eventThemes.length)
  expect(themeOf('sapphire').back).toBe('zellige')
  expect(themeOf('nope')).toBe(eventThemes[0])
})

test('with no event set the pictures go round the themes, starting over after the last', () => {
  expect(nextTheme().id).toBe('midnight')
  expect(nextTheme('nope').id).toBe('midnight')
  expect(['midnight', 'sapphire', 'ivory'].map(id => nextTheme(id).id)).toEqual(['sapphire', 'ivory', 'midnight'])
})

test('the countdown reads minutes, then hours, then days', () => {
  expect(countdown(61_000)).toBe('1:01')
  expect(countdown(-5)).toBe('0:00')
  expect(countdown(3_600_000 + 65_000)).toBe('1:01:05')
  expect(countdown(2 * 86_400_000 + 5 * 3_600_000)).toBe('2d 5h')
  expect(countdown(5 * 86_400_000 + 4 * 3_600_000, true)).toBe('\u20675 ימים\u2069')
  expect(countdown(86_400_000 + 4 * 3_600_000, true)).toBe('\u2067יום ו־4 שע׳\u2069')
  expect(countdown(3_600_000 + 65_000, true)).toBe('1:01:05')
})
