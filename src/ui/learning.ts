/** Only a lesson identifier survives a reload. Never persist tutorial cards as a real save. */
const key = 'touch-lessons-v1'

export function checkpoint(total: number, titles?: readonly string[]): number | undefined {
  try {
    const value = localStorage.getItem(key)
    if (value === null) return
    if (titles && value.startsWith('lesson:')) {
      const index = titles.indexOf(value.slice(7))
      return index < 0 ? undefined : index
    }
    // The first release stored the index before the four table stops were added.
    const step = Number(value) + (titles && Number(value) >= 2 ? 4 : 0)
    if (Number.isInteger(step) && step >= 0 && step < total) return step
  } catch { /* Local storage is optional. */ }
}

export function rememberLesson(step?: number | string) {
  try {
    if (step === undefined) localStorage.removeItem(key)
    else localStorage.setItem(key, typeof step === 'string' ? 'lesson:' + step : String(step))
  } catch { /* The session still works without persistence. */ }
}

/** Call before the lobby writes defaults or consumes an invitation. */
export function firstVisit() {
  try {
    return !location.hash && !new URLSearchParams(location.search).has('invite') &&
      !['preferences-v1', 'intro-seen', 'intro-complete', 'tutorial-complete', 'last-room',
        'saved-game-v1', 'lessons-v1'].some(name => localStorage.getItem('touch-' + name) !== null)
  } catch { return false }
}

/** The tutorial was played or put away: nothing to resume, and the lobby stops pointing to it. */
export function finishLessons() {
  rememberLesson()
  try { localStorage.setItem('touch-tutorial-complete', '1') } catch { /* optional */ }
}

/** The lobby's first offer was seen, so it is not made again. */
export function introSeen() {
  try { localStorage.setItem('touch-intro-seen', '1') } catch { /* optional */ }
}
