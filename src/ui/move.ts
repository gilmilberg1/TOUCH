/**
 * Moving the site from GitHub Pages to Cloudflare. A player's progress, settings and online identity
 * live in the browser's storage for the old address, so the old site hands them over once: it opens
 * the new site with the TOUCH keys in the address fragment (never sent to a server), and the new site
 * stores them if it has none of its own yet.
 */
export const NEW_SITE = 'https://touch.gilmilberg1.workers.dev/TOUCH/'
const OLD_HOST = 'gilmilberg1.github.io'
const NEW_HOST = new URL(NEW_SITE).hostname
const PREFIX = 'touch-'

type Store = Pick<Storage, 'length' | 'key' | 'getItem' | 'setItem'>

/** The TOUCH entries of a store. */
export function touchEntries(store: Store): Record<string, string> {
  const entries: Record<string, string> = {}
  for (let i = 0; i < store.length; i++) {
    const key = store.key(i)
    if (key?.startsWith(PREFIX)) entries[key] = store.getItem(key) ?? ''
  }
  return entries
}

/** The new site's address carrying the entries and the page's own fragment (a room invitation, say). */
export function handoverUrl(entries: Record<string, string>, hash: string): string {
  const then = hash.replace(/^#/, '')
  return NEW_SITE + '#move=' + encodeURIComponent(JSON.stringify(entries)) + (then ? '&then=' + encodeURIComponent(then) : '')
}

/**
 * Read a handover fragment. Entries are kept only when the store has no TOUCH data yet and the page
 * came from the old site, so a crafted link cannot overwrite a player's own data.
 */
export function takeHandover(hash: string, store: Store, referrer: string): { then: string; stored: number } | null {
  const match = hash.match(/^#move=([^&]*)(?:&then=(.*))?$/)
  if (!match) return null
  const then = match[2] ? decodeURIComponent(match[2]) : ''
  let stored = 0
  if (referrer.startsWith('https://' + OLD_HOST + '/') && Object.keys(touchEntries(store)).length === 0) {
    try {
      const entries = JSON.parse(decodeURIComponent(match[1])) as Record<string, unknown>
      for (const [key, value] of Object.entries(entries)) {
        if (key.startsWith(PREFIX) && typeof value === 'string') { store.setItem(key, value); stored++ }
      }
    } catch { /* A broken handover only means starting fresh. */ }
  }
  return { then, stored }
}

/**
 * Run before the app starts. On the old site it moves the player to the new one (inside an older
 * Android app only when that app asks for it, since older apps open other sites in the browser).
 * On the new site it stores a handover and restores the original fragment.
 * Returns false when the page is leaving.
 */
export function moveSite(): boolean {
  try {
    if (location.hostname === OLD_HOST) {
      const inApp = 'TouchAndroid' in window
      if (inApp && new URLSearchParams(location.search).get('move') !== '1') return true
      location.replace(handoverUrl(touchEntries(localStorage), location.hash))
      return false
    }
    if (location.hostname === NEW_HOST) {
      const taken = takeHandover(location.hash, localStorage, document.referrer)
      if (taken) history.replaceState(null, '', location.pathname + location.search + (taken.then ? '#' + taken.then : ''))
    }
  } catch { /* Storage may be unavailable; the site still works. */ }
  return true
}
