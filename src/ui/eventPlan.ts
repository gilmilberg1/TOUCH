import type { AchievementId } from './achievements'
import type { BackDesign } from './backs'

/** The look and prize of a scheduled event. The owner picks the event when scheduling it. */
export type EventTheme = {
  id: 'midnight' | 'sapphire' | 'ivory'
  name: string
  short: string
  achievement: AchievementId
  back: BackDesign
  deck: string
  tagline: string
}
export const eventThemes: readonly EventTheme[] = [
  { id: 'midnight', name: 'Midnight Cup', short: 'Midnight', achievement: 'midnight-cup', back: 'laurel', deck: 'Midnight Laurel',
    tagline: 'A night table, gold laurels and one champion.' },
  { id: 'sapphire', name: 'Sapphire Cup', short: 'Sapphire', achievement: 'sapphire-cup', back: 'zellige', deck: 'Zellige',
    tagline: 'Cut tiles, deep blue and a game of patterns.' },
  { id: 'ivory', name: 'Ivory Classic', short: 'Ivory', achievement: 'ivory-classic', back: 'ivory', deck: 'Ivory & Emerald',
    tagline: 'Marble, emeralds and the oldest table manners.' },
]
export const themeOf = (id: string) => eventThemes.find(t => t.id === id) ?? eventThemes[0]
/** The theme whose picture stands for the next event while none is scheduled: the one after the last event's, in a circle. */
export const nextTheme = (after?: string) => eventThemes[(eventThemes.findIndex(t => t.id === after) + 1) % eventThemes.length]

/** "m:ss" under an hour, "h:mm:ss" under a day, else whole days and hours ("3 ימים" in Hebrew, where "5d 4h" says nothing). */
export const countdown = (ms: number, he = false) => {
  const total = Math.max(0, Math.ceil(ms / 1000))
  const days = Math.floor(total / 86400), hours = Math.floor(total / 3600) % 24, minutes = Math.floor(total / 60) % 60, seconds = total % 60
  const two = (n: number) => String(n).padStart(2, '0')
  // The isolate keeps the Hebrew words in order inside the clocks, which are laid out left to right.
  if (days && he) return `\u2067${days === 1 ? 'יום' : days === 2 ? 'יומיים' : days + ' ימים'}${days < 3 && hours > 1 ? ` ו־${hours} שע׳` : ''}\u2069`
  if (days) return `${days}d ${hours}h`
  if (hours) return `${hours}:${two(minutes)}:${two(seconds)}`
  return `${minutes}:${two(seconds)}`
}
