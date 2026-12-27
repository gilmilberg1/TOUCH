import type { Profile } from './OnlineRoom'

/** The longest player name, in characters (as the name fields everywhere). */
export const NAME_MAX = 20
const PROFILE = 'touch-profile'
const SUGGESTION = 'touch-name-suggestion'
/** Placeholder names that never count as a chosen name. */
const DEFAULTS = ['player', 'שחקן']

/** A typed name as it is saved: NFKC, no control characters, single spaces, at most 20 characters. */
export function cleanName(raw: string) {
  return Array.from(raw.normalize('NFKC').replace(/[\u0000-\u001f\u007f]/g, '').replace(/\s+/g, ' ').trim()).slice(0, NAME_MAX).join('').trim()
}

/** Why a typed name can't be used, or null when it can. */
export function nameProblem(raw: string): 'empty' | 'default' | null {
  const name = cleanName(raw)
  if (!name) return 'empty'
  return DEFAULTS.includes(name.toLocaleLowerCase()) ? 'default' : null
}

/** Whether this player already chose a real name (not empty and not a placeholder). */
export function hasChosenName(profile: Profile | null) {
  return !!profile && typeof profile.name === 'string' && nameProblem(profile.name) === null
}

/** The name a Google account suggests (its first name and fixed tag), kept until the player confirms a name. */
export function nameSuggestion(): Profile | null {
  try { return JSON.parse(localStorage.getItem(SUGGESTION) || 'null') } catch { return null }
}
export function suggestName(profile: Profile) {
  try { localStorage.setItem(SUGGESTION, JSON.stringify(profile)) } catch { /* storage is optional */ }
}

/** The tag a name is saved with: the player's own, the one their Google account suggests, or a new one. */
export function tagFor(current: Profile | null) {
  return current?.tag || nameSuggestion()?.tag || String(Math.floor(1000 + Math.random() * 9000))
}

/** Saves the chosen name with its tag and drops the Google suggestion. */
export function chooseName(raw: string, tag: string): Profile {
  const profile = { name: cleanName(raw), tag }
  try {
    localStorage.setItem(PROFILE, JSON.stringify(profile))
    localStorage.removeItem(SUGGESTION)
  } catch { /* storage is optional */ }
  window.dispatchEvent(new Event('touch-profile'))
  return profile
}
