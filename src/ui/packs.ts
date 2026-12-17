import { useSyncExternalStore } from 'react'

/**
 * TOUCH packs: what a confirmed purchase or a claimed reward added, wrapped to be opened. The items are already the
 * player's when a pack is made (the server confirmed them); the pack only presents them. Unopened packs wait on this
 * device, under the rewards coin, until they are opened.
 * Seals: gold for a purchase, gold with a date ribbon for the offer of the day, ivory for a reward, and champion for
 * an official event won, which opens the championship box with the coins and the Champion coin it paid.
 */
export type Seal = 'envelope' | 'gold' | 'daily' | 'ivory' | 'champion'
export type Pack = { id: string; seal: Seal; items: string[]; theme?: string; coins?: number; champion?: number; at: number
  /** A look-only box on the preview site: it grants nothing, so it offers no "Use". */
  demo?: boolean }

const KEY = 'touch-packs-v1'
const read = (): Pack[] => { try { const v = JSON.parse(localStorage.getItem(KEY) ?? '[]'); return Array.isArray(v) ? v : [] } catch { return [] } }
let packs: Pack[] = read()
/** The pack being opened now, if any. */
let opening: Pack | null = null
const listeners = new Set<() => void>()
const emit = () => {
  try { localStorage.setItem(KEY, JSON.stringify(packs)) } catch { /* A pack still opens in this visit. */ }
  snapshot = { packs, opening }
  listeners.forEach(listener => listener())
}
let snapshot: { packs: Pack[]; opening: Pack | null } = { packs, opening }

/** Queues a pack and opens it at once. */
export function addPack(pack: Omit<Pack, 'id' | 'at'>) {
  const made: Pack = { ...pack, id: Math.random().toString(36).slice(2, 10), at: Date.now() }
  packs = [...packs, made]
  if (!opening) opening = made
  emit()
}
/** Opens the next waiting pack (from the rewards page). */
export function openNextPack() {
  if (opening || !packs.length) return
  opening = packs[0]
  emit()
}
/** The pack on screen has been opened (or skipped to its end and closed): it leaves the queue. */
export function finishPack(id: string) {
  packs = packs.filter(p => p.id !== id)
  if (opening?.id === id) opening = null
  emit()
}
/** The pack on screen is put away unopened: it stays in the queue. */
export function keepPack() {
  opening = null
  emit()
}
export const usePacks = () => useSyncExternalStore(listener => { listeners.add(listener); return () => { listeners.delete(listener) } }, () => snapshot)
