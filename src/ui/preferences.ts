import type { AiDifficulty } from '../ai'
import type { CardBack, TableColor, TouchSkin } from './cosmetics'
import type { Graphics } from './graphics'
import type { Language } from './language'

export type Orientation = 'auto' | 'portrait' | 'landscape'
export type Preferences = {
  language: Language; difficulty: AiDifficulty; speed: number; orientation: Orientation; tableColor: TableColor
  sound: boolean; vibration: boolean; highlightLastMove: boolean; largeIndices: boolean; beginnerHelp: boolean
  reduceMotion: boolean; highContrast: boolean; cardBack: CardBack; touchSkin: TouchSkin; graphics: Graphics
}
export const defaultPreferences: Preferences = {
  language: 'en', difficulty: 'normal', speed: 500, orientation: 'auto', tableColor: 'emerald', sound: true, vibration: true,
  highlightLastMove: true, largeIndices: false, beginnerHelp: false, reduceMotion: false, highContrast: false,
  cardBack: 'classic', touchSkin: 'clubgreen', graphics: 'auto',
}
const switches = ['sound', 'vibration', 'highlightLastMove', 'largeIndices', 'beginnerHelp', 'reduceMotion', 'highContrast'] as const

/**
 * Saved preferences with defaults for anything missing or malformed. Before 2.0.83 one switch covered sound
 * and vibration, so a player who had turned it off keeps vibration off too.
 */
export function readPreferences(raw: string | null, languageFlag: string | null): Preferences {
  let saved: Record<string, unknown> = {}
  try { const parsed = JSON.parse(raw || '{}'); if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) saved = parsed } catch { /* defaults */ }
  const prefs = { ...defaultPreferences, ...saved } as Preferences
  if (typeof saved.vibration !== 'boolean') prefs.vibration = saved.sound !== false
  for (const key of switches) if (typeof prefs[key] !== 'boolean') prefs[key] = defaultPreferences[key]
  prefs.language = languageFlag === 'he' || saved.language === 'he' ? 'he' : 'en'
  return prefs
}

/**
 * What "Reset preferences" restores. Never cosmetics (they may be purchases), language, the computer's
 * difficulty, the account, coins or progress: those live elsewhere or stay as they are.
 */
export const resettable = ['sound', 'vibration', 'largeIndices', 'graphics', 'orientation', 'highlightLastMove', 'beginnerHelp',
  'reduceMotion', 'highContrast', 'speed'] as const
