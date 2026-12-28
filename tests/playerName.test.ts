import { describe, expect, it } from 'vitest'
import { cleanName, hasChosenName, nameProblem } from '../src/ui/playerName'

describe('player names', () => {
  it('trims, folds spaces and keeps at most 20 characters', () => {
    expect(cleanName('  Ada   Lovelace  ')).toBe('Ada Lovelace')
    expect(cleanName('א'.repeat(25))).toBe('א'.repeat(20))
    expect(cleanName('Ｇｉｌ\u0007')).toBe('Gil')
  })
  it('refuses an empty name and the placeholder names', () => {
    expect(nameProblem('   ')).toBe('empty')
    expect(nameProblem('Player')).toBe('default')
    expect(nameProblem(' player ')).toBe('default')
    expect(nameProblem('שחקן')).toBe('default')
    expect(nameProblem('Players')).toBeNull()
    expect(nameProblem('גיל')).toBeNull()
    expect(nameProblem('בן זונה')).toBe('blocked')
    expect(nameProblem('Big Whore')).toBe('blocked')
    expect(nameProblem('Dani Gal')).toBeNull()
  })
  it('counts only a real name as chosen', () => {
    expect(hasChosenName(null)).toBe(false)
    expect(hasChosenName({ name: 'Player', tag: '1234' })).toBe(false)
    expect(hasChosenName({ name: 'Noa', tag: '1234' })).toBe(true)
  })
})
