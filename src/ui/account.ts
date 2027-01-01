import { hasChosenName, suggestName } from './playerName'
import { totals } from './progress'
/** Whether this device's player saved their progress with an account (from the server). */
export type AccountStatus = { linked: boolean; provider: string | null }
/** A player name and tag; after a Google sign-in, the account's first name for a player who has none yet. */
export type NamedProfile = { name: string; tag: string }
export type SignInResult = { status: 'saved'; profile?: NamedProfile } | { status: 'exists'; progress?: boolean } | { status: 'switched'; token: string; profile: { name: string; tag: string } | null }

type GoogleId = {
  initialize(options: { client_id: string; callback: (answer: { credential: string }) => void; ux_mode?: 'popup'; use_fedcm_for_prompt?: boolean }): void
  renderButton(element: HTMLElement, options: Record<string, string | number>): void
}
declare global { interface Window { google?: { accounts: { id: GoogleId } }; touchGoogleCredential?: (credential: string) => void; touchPendingCredential?: string; touchCredentialArrived?: () => void; touchGoogleFailed?: (why: string) => void } }

async function call<T>(path: string, body?: object, wait = 20_000): Promise<T> {
  // Loaded on use: the online module reads the page when it loads.
  const { matchToken, roomsApi, roomsEnabled } = await import('./OnlineRoom')
  if (!roomsEnabled) throw new Error('offline')
  const res = await fetch(roomsApi + path, {
    method: body ? 'POST' : 'GET', signal: AbortSignal.timeout(wait),
    headers: { Authorization: 'Bearer ' + matchToken(), ...(body ? { 'Content-Type': 'application/json' } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  })
  const data = await res.json().catch(() => ({})) as T & { error?: string }
  if (!res.ok) throw new Error(data.error || 'Request failed')
  return data
}

export const accountStatus = () => call<AccountStatus>('/api/account')
/** Sends Google's signed answer; with `adopt` the device takes over a player already saved with that account. */
/** The browser page that signs in with Google and hands the answer back to the Android app (older app versions). */
export const LINK_PAGE = 'https://touch.gilmilberg1.workers.dev/TOUCH/link-google.html'

type AndroidBridge = { googleSignIn?: (clientId: string) => void }
/**
 * Starts Google sign-in from the Android app. An app that has Android's own account sheet (Credential Manager, Android
 * 14 and later) shows it over the game; its answer arrives through window.touchGoogleCredential. Older apps and phones,
 * or a sheet that cannot be shown, use the browser page. `cancelled` runs when the player closes the sheet.
 */
export function startAppGoogle(clientId: string | undefined, cancelled: () => void = () => {}) {
  const bridge = (window as unknown as { TouchAndroid?: AndroidBridge }).TouchAndroid
  if (!bridge?.googleSignIn || !clientId) { location.href = LINK_PAGE; return }
  window.touchGoogleFailed = why => { if (why === 'cancelled') cancelled(); else location.href = LINK_PAGE }
  bridge.googleSignIn(clientId)
}

/** Whether a switch to a saved player would leave something behind on this device (server progress or local games). */
export const guestHasProgress = (result: { progress?: boolean }) => result.progress !== false || totals().played > 0

export const signInWithGoogle = (credential: string, adopt = false) => call<SignInResult>('/api/account/google', { credential, adopt }, 60_000)
export const deleteAccount = () => call<{ deleted: boolean }>('/api/account/delete', {})
/** Tells the server the player's chosen name (the leaderboard, the owner's list, a sign-in on another device). */
export const saveName = (profile: NamedProfile) => call<{ profile: NamedProfile }>('/api/profile', { profile })

/**
 * Offers the Google account's first name (and its fixed tag) as this device's player name, unless the player already
 * chose one. The name step (NameGate) fills it in; the player still confirms or changes it.
 */
export function nameFromAccount(profile: NamedProfile | undefined) {
  if (!profile || hasChosenName(storedProfileOf())) return
  suggestName(profile)
  window.dispatchEvent(new Event('touch-profile'))
}
function storedProfileOf(): NamedProfile | null {
  try { return JSON.parse(localStorage.getItem('touch-profile') || 'null') } catch { return null }
}

/** Makes this device the given saved player (their token and name), then reloads so every screen reads it. */
export function becomePlayer(token: string, profile: { name: string; tag: string } | null) {
  try {
    localStorage.setItem('touch-match-token', token)
    if (profile) localStorage.setItem('touch-profile', JSON.stringify(profile))
    else localStorage.removeItem('touch-profile')
  } catch { /* storage is required to switch */ }
  location.reload()
}

/** Leaves the saved player on this device: a fresh guest player, keeping only the preferences. */
export function forgetPlayer() {
  try {
    const keep = localStorage.getItem('touch-preferences-v1')
    localStorage.clear()
    if (keep) localStorage.setItem('touch-preferences-v1', keep)
  } catch { /* nothing to forget */ }
  location.reload()
}

let loading: Promise<GoogleId> | null = null
/** Google's sign-in library, loaded only when the account page opens. */
export function googleId(): Promise<GoogleId> {
  return loading ??= new Promise<GoogleId>((resolve, reject) => {
    if (window.google?.accounts?.id) { resolve(window.google.accounts.id); return }
    const script = document.createElement('script')
    script.src = 'https://accounts.google.com/gsi/client'
    script.async = true
    script.onload = () => window.google?.accounts?.id ? resolve(window.google.accounts.id) : reject(new Error('Google sign-in is not available'))
    script.onerror = () => reject(new Error('Google sign-in is not available'))
    document.head.appendChild(script)
  }).catch(error => { loading = null; throw error })
}
