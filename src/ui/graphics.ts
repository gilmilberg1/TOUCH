/**
 * Graphics quality. "Light" keeps the game and its moves the same but draws less: simpler shadows,
 * no blur behind panels, no opening deal or win wave, and on photo tables piles laid with scale only
 * (no skew), which stays sharper on soft, low-resolution screens.
 */
export type Graphics = 'auto' | 'full' | 'light'

type Device = { memory?: number; screenWidth: number; pixelRatio: number }

/**
 * Whether "auto" should pick light graphics: a phone with a 720p-class screen (at most 720 physical
 * pixels across, at a phone's pixel ratio) or with 2 GB of memory or less. Desktop windows at ratio 1
 * never count as a small screen.
 */
export function weakDevice(d: Device): boolean {
  const physical = d.screenWidth * d.pixelRatio
  return (d.pixelRatio >= 1.5 && physical <= 720) || (d.memory !== undefined && d.memory <= 2)
}

function thisDevice(): Device {
  const nav = navigator as Navigator & { deviceMemory?: number }
  const w = Math.min(screen.width, screen.height)
  return { memory: nav.deviceMemory, screenWidth: w, pixelRatio: devicePixelRatio || 1 }
}

/** The effective choice. `?lite=1` or `?lite=0` in the address overrides it, for side-by-side checks. */
export function lightOn(choice: Graphics): boolean {
  const forced = new URLSearchParams(location.search).get('lite')
  if (forced === '1') return true
  if (forced === '0') return false
  return choice === 'light' || (choice === 'auto' && weakDevice(thisDevice()))
}

/** Whether light graphics are on right now (set as a class on the document root). */
export const isLight = () => document.documentElement.classList.contains('lite')
