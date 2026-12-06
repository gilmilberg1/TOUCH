import { expect, test } from 'vitest'
import { HEAT_MS, REVEAL, countdown, drawFor, nextHeat, themeFor } from '../src/ui/eventPlan'

test('events take turns heat by heat, each with its own prize deck', () => {
  const themes = [0, 1, 2, 3].map(i => themeFor((1000 + i) * HEAT_MS))
  expect(new Set(themes.slice(0, 3).map(t => t.back)).size).toBe(3)
  expect(themes[3]).toBe(themes[0])
  expect(nextHeat(5 * HEAT_MS)).toBe(6 * HEAT_MS)
  expect(nextHeat(5 * HEAT_MS + 1)).toBe(6 * HEAT_MS)
  expect(countdown(61_000)).toBe('1:01')
  expect(countdown(-5)).toBe('0:00')
})

test('the draw is deterministic, keeps the player and the final opponent on top of their groups and fills in over time', () => {
  for (let heat = 0; heat < 40; heat++) {
    const starts = (29_000_000 + heat) * HEAT_MS, opponent = heat % 2 ? 'Onyx' : 'Jade'
    const before = drawFor(starts, opponent, 'Me', -1)
    expect(drawFor(starts, opponent, 'Me', -1)).toEqual(before)
    const names = before.groups.flatMap(g => g.rows.map(r => r.name))
    expect(new Set(names).size).toBe(8)
    expect(before.groups.every(g => g.rows.every(r => r.played === 0))).toBe(true)
    expect(before.semis.every(m => !m.winner)).toBe(true)
    const played = drawFor(starts, opponent, 'Me', REVEAL.semis)
    for (const group of played.groups) {
      const points = group.rows.map(r => r.points)
      expect(points).toEqual([...points].sort((a, b) => b - a))
      expect(new Set(points).size).toBe(4)
      expect(group.rows.every(r => r.played === 3 && r.won + r.drawn + r.lost === 3)).toBe(true)
      expect(group.results).toHaveLength(6)
    }
    expect(played.groups[0].rows[0]).toMatchObject({ name: 'Me', me: true, seed: 'A1' })
    expect(played.groups[1].rows[0]).toMatchObject({ name: opponent, seed: 'B1' })
    expect(played.semis.map(m => [m.home.seed, m.away.seed, m.winner])).toEqual([['A1', 'B2', 'home'], ['B1', 'A2', 'home']])
    expect(played.final.home.name).toBe('Me')
    expect(played.final.away.name).toBe(opponent)
    expect(drawFor(starts, opponent, 'Me', REVEAL.board, 'player').champion?.name).toBe('Me')
    expect(drawFor(starts, opponent, 'Me', REVEAL.board, 'bot').champion?.name).toBe(opponent)
  }
})
