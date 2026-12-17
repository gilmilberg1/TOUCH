import { useEffect, useRef } from 'react'

/**
 * Keeps an installed copy (a home-screen shortcut, a tab left open for days) on the newest version.
 * When the game opens or comes back to the screen, it asks for the page again, past every cache, and
 * compares the main script it names with the one running now. A newer build reloads the page, but
 * only while no game is being played; during a game it waits until the player is back in the lobby.
 */
const TRIED = 'touch-fresh-tried'
const SCRIPT = /assets\/index-[\w-]+\.js/

/** The main script this page runs, or null in development, where there is no built script. */
function runningScript() {
  const script = document.querySelector<HTMLScriptElement>('script[type="module"][src*="/assets/index-"]')
  return script?.src.match(SCRIPT)?.[0] ?? null
}

/** The main script the newest page names, or null when it cannot be read (offline, for example). */
async function newestScript() {
  try {
    const reply = await fetch(location.pathname, { cache: 'no-store', headers: { accept: 'text/html' } })
    if (!reply.ok) return null
    return (await reply.text()).match(SCRIPT)?.[0] ?? null
  } catch { return null }
}

/** Loads a newer version when one is out and `canReload` is true (no game in progress). */
export function useFreshVersion(canReload: boolean) {
  const pending = useRef<string | null>(null)
  const allowed = useRef(canReload)
  allowed.current = canReload

  useEffect(() => {
    const running = runningScript()
    if (!running || !/^https?:$/.test(location.protocol)) return
    const reload = (newest: string) => {
      // One reload per newer build: if a cache still serves the old page afterwards, do not loop.
      try { if (sessionStorage.getItem(TRIED) === newest) return; sessionStorage.setItem(TRIED, newest) } catch { return }
      location.reload()
    }
    const check = async () => {
      const newest = await newestScript()
      if (!newest || newest === running) return
      if (allowed.current) reload(newest); else pending.current = newest
    }
    const visible = () => { if (document.visibilityState === 'visible') void check() }
    void check()
    document.addEventListener('visibilitychange', visible)
    window.addEventListener('pageshow', visible)
    return () => { document.removeEventListener('visibilitychange', visible); window.removeEventListener('pageshow', visible) }
  }, [])

  // A newer build found during a game loads once the game is over.
  useEffect(() => {
    if (!canReload || !pending.current) return
    const newest = pending.current
    pending.current = null
    try { if (sessionStorage.getItem(TRIED) === newest) return; sessionStorage.setItem(TRIED, newest) } catch { return }
    location.reload()
  }, [canReload])
}
