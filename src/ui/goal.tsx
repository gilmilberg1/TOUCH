import { useSyncExternalStore } from 'react'
import { Coin } from './Skins'
import { cosmetic } from './cosmetics'
import { translate, type Language } from './language'
import { bundle, bundleOffer, currencyOf, shopItem, winsFor } from './shopItems'
import { useWallet } from './wallet'

/**
 * "My goal" (store review, 2.0.169): the player marks one item or set in the store as a goal. It shows on the Play
 * screen and at the end of every game, e.g. "+8 · 240 more coins for Vacation". It is kept on this device only and
 * is cleared once the item is owned.
 */
const KEY = 'touch-goal'
const listeners = new Set<() => void>()
let goal: string | null = (() => { try { return localStorage.getItem(KEY) } catch { return null } })()

export function setGoal(id: string | null) {
  goal = id
  try { if (id) localStorage.setItem(KEY, id); else localStorage.removeItem(KEY) } catch { /* Kept for this visit. */ }
  listeners.forEach(listener => listener())
}
export const useGoal = () => useSyncExternalStore(l => { listeners.add(l); return () => { listeners.delete(l) } }, () => goal, () => goal)
/** Whether an item can be a goal: sold for everyday coins. */
export const canBeGoal = (id: string) => !!bundle(id) || (!!shopItem(id) && currencyOf(shopItem(id)!) === 'coins')

/** How far the player is from the goal: its name, price, coins and wins still missing. Null when owned or unknown. */
export function goalProgress(id: string | null, coins: number | null, wins: number, owned: readonly string[]) {
  if (!id || coins === null) return null
  const set = bundle(id), item = shopItem(id)
  if (!set && !item) return null
  const price = set ? bundleOffer(set, owned).price : item!.price
  if (set ? bundleOffer(set, owned).missing.length === 0 : owned.includes(id)) return null
  return { id, label: set ? set.label : cosmetic(id)?.label ?? id, price, coinsLeft: Math.max(0, price - coins), winsLeft: Math.max(0, winsFor(id) - wins) }
}

/** The goal line: what this game added and what is still missing. Nothing when no goal is set. */
export function GoalLine({ language, gained = 0, open, className = '' }: { language: Language; gained?: number; open?: (id: string) => void; className?: string }) {
  const t = (text: string) => translate(language, text)
  const id = useGoal()
  const wallet = useWallet()
  const p = goalProgress(id, wallet.coins, wallet.wins, wallet.owned)
  if (!p) return null
  const name = t(p.label)
  const text = p.coinsLeft > 0 ? t('{n} more coins for {item}').replace('{n}', p.coinsLeft.toLocaleString(language === 'he' ? 'he-IL' : 'en-US')).replace('{item}', name)
    : p.winsLeft > 0 ? t('{n} more wins for {item}').replace('{n}', String(p.winsLeft)).replace('{item}', name)
    : t('You can buy {item} now').replace('{item}', name)
  const share = Math.min(100, Math.round(((p.price - p.coinsLeft) / Math.max(1, p.price)) * 100))
  const body = <>
    <small>{t('My goal')}</small>
    <span>{gained > 0 && <b className="goal-gained"><Coin />+{gained}</b>}{text}</span>
    <i className="goal-bar" aria-hidden="true"><i style={{ width: share + '%' }} /></i>
  </>
  return open ? <button type="button" className={'goal-line ' + className} onClick={() => open(p.id)}>{body}</button>
    : <p className={'goal-line ' + className} role="status">{body}</p>
}
