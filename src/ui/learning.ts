/** Only the lesson number survives a reload. Never persist tutorial cards as a real save. */
const key = 'touch-lessons-v1'

export function checkpoint(total: number): number | undefined {
  try {
    const value = localStorage.getItem(key)
    const step = Number(value)
    if (value !== null && Number.isInteger(step) && step >= 0 && step < total) return step
  } catch { /* Local storage is optional. */ }
}

export function rememberLesson(step?: number) {
  try {
    if (step === undefined) localStorage.removeItem(key)
    else localStorage.setItem(key, String(step))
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
