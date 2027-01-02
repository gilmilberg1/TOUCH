import { useEffect, useState } from 'react'
import { matchToken, roomsApi, roomsEnabled } from './OnlineRoom'
import { onLive } from './live'

export type Feature = 'matchmaking' | 'tournaments' | 'daily' | 'events' | 'watch' | 'medallion'
export type LobbyBanner = { id: string; he: string; en: string; style: 'info' | 'event' | 'important'; event?: string; expires?: number }
export type ServerConfig = { features: Record<Feature, boolean>; banner: LobbyBanner | null; maintenance: { he: string; en: string } | null
  /** Saving progress with an account: Google's client id when the server offers it. */
  account?: { google: string } | null }

const OPEN: ServerConfig = { features: { matchmaking: true, tournaments: true, daily: true, events: true, watch: true, medallion: true }, banner: null, maintenance: null }
const KEY = 'touch-config'
const cached = (): ServerConfig => { try { const saved = JSON.parse(localStorage.getItem(KEY) ?? 'null'); return saved?.features ? { ...OPEN, ...saved, features: { ...OPEN.features, ...saved.features } } : OPEN } catch { return OPEN } }

/**
 * What the owner set in the admin: the lobby announcement, maintenance and which online features are open.
 * Read when the lobby opens and every three minutes while visible; until the server answers, the last answer
 * (or everything open) applies, so a sleeping server never hides the lobby.
 */
export function useServerConfig() {
  const [config, setConfig] = useState<ServerConfig>(cached)
  // Whether the server answered since the page opened (the cached copy may be stale or missing).
  const [loaded, setLoaded] = useState(false)
  useEffect(() => {
    if (!roomsEnabled) return
    let live = true
    const load = () => fetch(roomsApi + '/api/config', { cache: 'no-store', signal: AbortSignal.timeout(15_000) })
      .then(r => r.ok ? r.json() as Promise<ServerConfig> : Promise.reject(new Error('config')))
      .then(next => { if (!live || !next?.features) return; setConfig(next); setLoaded(true); try { localStorage.setItem(KEY, JSON.stringify(next)) } catch { /* optional */ } }, () => { /* keep the last answer */ })
    void load()
    const timer = setInterval(() => { if (document.visibilityState === 'visible') void load() }, 180_000)
    const visible = () => { if (document.visibilityState === 'visible') void load() }
    document.addEventListener('visibilitychange', visible)
    // An owner's change (switches, banner, maintenance) arrives at once on the live channel.
    const off = onLive(kind => { if (kind === 'config') void load() })
    return () => { live = false; clearInterval(timer); document.removeEventListener('visibilitychange', visible); off() }
  }, [])
  const open = (feature: Feature) => !config.maintenance && config.features[feature]
  return { config, open, loaded }
}

function post(path: string, body: object) {
  if (!roomsEnabled) return
  let token = ''
  try { token = matchToken() } catch { return }
  void fetch(roomsApi + path, { method: 'POST', keepalive: true, headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
    body: JSON.stringify(body) }).catch(() => { /* statistics are best effort */ })
}

/**
 * The anonymous presence beacon (the server keeps only a digest of this device's random token): on open and every
 * four minutes while the app is visible, so the admin sees who is online now, new and returning players. Off while the
 * owner is in the admin, so their own visits are not counted as play.
 */
export function useHello(language: string, platform: 'web' | 'android', version: string, enabled = true) {
  useEffect(() => {
    if (!enabled) return
    const send = () => { if (document.visibilityState === 'visible') post('/api/hello', { lang: language, platform, version }) }
    send()
    const timer = setInterval(send, 240_000)
    document.addEventListener('visibilitychange', send)
    return () => { clearInterval(timer); document.removeEventListener('visibilitychange', send) }
  }, [language, enabled])
}

/** One finished game against the computer, for the admin's statistics (difficulty, result, length, correct TOUCH calls). */
export const reportComputerGame = (level: string, result: 'win' | 'loss' | 'draw', ms: number, calls: number) => post('/api/stat', { level, result, ms: Math.round(ms), calls })

/**
 * Sends uncaught errors to the server (message and where, no player data), at most five per visit, so problems on
 * players' devices are seen. The server strips addresses of their query and fragment and counts devices by a one-way code.
 */
export function useErrorReports(platform: 'web' | 'android', version: string, enabled = true) {
  useEffect(() => {
    if (!enabled || !roomsEnabled) return
    let sent = 0
    const send = (message: string, at: string) => {
      if (!message || sent >= 5) return
      sent++
      // The device key lets the server count devices per error; it keeps only a one-way code of it.
      let token = ''
      try { token = matchToken() } catch { /* counted without it */ }
      void fetch(roomsApi + '/api/error', { method: 'POST', keepalive: true, headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}) },
        body: JSON.stringify({ message, at, version, platform }) }).catch(() => { /* reports are best effort */ })
    }
    const onError = (e: ErrorEvent) => send(String(e.message || e.error?.message || ''), e.filename ? `${e.filename}:${e.lineno}:${e.colno}` : '')
    const onRejection = (e: PromiseRejectionEvent) => {
      const reason = e.reason as { message?: unknown; stack?: unknown } | undefined
      send('Unhandled: ' + String(reason?.message ?? reason ?? ''), typeof reason?.stack === 'string' ? reason.stack.split('\n')[1]?.trim() ?? '' : '')
    }
    addEventListener('error', onError)
    addEventListener('unhandledrejection', onRejection)
    return () => { removeEventListener('error', onError); removeEventListener('unhandledrejection', onRejection) }
  }, [enabled])
}
