import { describe, expect, it } from 'vitest'
import { defaultPreferences, readPreferences, resettable } from '../src/ui/preferences'

describe('preferences', () => {
  it('fills defaults for a first visit and for damaged storage', () => {
    expect(readPreferences(null, null)).toEqual(defaultPreferences)
    expect(readPreferences('not json', null)).toEqual(defaultPreferences)
    expect(readPreferences('[1,2]', null)).toEqual(defaultPreferences)
  })
  it('migrates the old shared sound switch to vibration and keeps every saved choice', () => {
    const old = JSON.stringify({ sound: false, difficulty: 'hard', cardBack: 'onyx', tableColor: 'photo', highlightLastMove: false, largeIndices: true })
    const prefs = readPreferences(old, null)
    expect(prefs).toMatchObject({ sound: false, vibration: false, difficulty: 'hard', cardBack: 'onyx', tableColor: 'photo', highlightLastMove: false, largeIndices: true, reduceMotion: false, highContrast: false, beginnerHelp: false })
    expect(readPreferences(JSON.stringify({ sound: true }), null).vibration).toBe(true)
    expect(readPreferences(JSON.stringify({ sound: false, vibration: true }), null).vibration).toBe(true)
  })
  it('replaces malformed switches and reads the language flag first', () => {
    expect(readPreferences(JSON.stringify({ sound: 'yes', reduceMotion: 1 }), null)).toMatchObject({ sound: true, reduceMotion: false })
    expect(readPreferences(JSON.stringify({ language: 'en' }), 'he').language).toBe('he')
    expect(readPreferences(JSON.stringify({ language: 'fr' }), null).language).toBe('en')
  })
  it('never resets purchases, language or difficulty', () => {
    for (const key of ['cardBack', 'tableColor', 'touchSkin', 'language', 'difficulty']) expect(resettable).not.toContain(key)
  })
})
