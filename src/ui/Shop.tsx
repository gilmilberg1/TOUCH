import { useEffect, useState } from 'react'
import { Back } from './Card'
import { RevealCard } from './DeckReveal'
import type { BackDesign } from './backs'
import { translate, type Language } from './language'
import { cardBacks, tableColors, touchSkins } from './Settings'
import { ACHIEVEMENT_COINS, EARN, shopItem, type ShopItem, type ShopKind } from './shopItems'
import { buy, catalogue, refreshWallet, useWallet } from './wallet'
import { loadAchievements } from './achievements'

const labels: Record<ShopKind, readonly (readonly [string, string])[]> = { back: cardBacks, table: tableColors, skin: touchSkins }
export const itemLabel = (item: ShopItem) => labels[item.kind].find(([value]) => value === item.value)?.[1] ?? item.value
const SECTIONS: [ShopKind, string][] = [['back', 'Card backs'], ['skin', 'TOUCH buttons'], ['table', 'Tables']]
const REASONS: Record<string, string> = {
  welcome: 'Welcome gift', computer: 'Game vs computer', achievement: 'Achievement', daily: 'Daily deal', rated: 'Rated game',
  friend: 'Win with a friend', event: 'Event', 'event-champion': 'Event champion', cup: 'Tournament champion', buy: 'Bought', grant: 'From TOUCH',
}

/** A coin, drawn in CSS. */
export const Coin = () => <span className="coin-mark" aria-hidden="true" />

/** The item as it will look: a card back, a TOUCH button or a table. */
export function ItemPreview({ item }: { item: ShopItem }) {
  if (item.kind === 'back') return <span className="shop-preview back"><Back player={0} design={item.value as BackDesign} /></span>
  if (item.kind === 'skin') return <span className="shop-preview skin"><span className={'touch-swatch skin-' + item.value} /></span>
  return <span className="shop-preview table" data-color={item.value}><span className="color-swatch" /></span>
}

/**
 * The coin shop: the balance, how coins are earned, and what they buy. Every purchase goes through the
 * server; a bought item can be put to use at once.
 */
export function Shop({ language, close, focus, using, equip }: {
  language: Language; close: () => void; focus?: string
  /** The card back, table color and TOUCH skin in use. */
  using: string[]
  equip: (item: ShopItem) => void
}) {
  const t = (text: string) => translate(language, text)
  const wallet = useWallet()
  const [picked, setPicked] = useState<ShopItem | undefined>(() => focus ? shopItem(focus) : undefined)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string>()
  const [bought, setBought] = useState<string>()
  useEffect(() => { void refreshWallet(Object.keys(loadAchievements())) }, [])
  const owned = (item: ShopItem) => wallet.owned.includes(item.id)
  const coins = wallet.coins

  async function purchase(item: ShopItem) {
    setBusy(true); setError(undefined)
    const refused = await buy(item.id)
    setBusy(false)
    if (refused) setError(t(refused)); else setBought(item.id)
  }
  const tile = (item: ShopItem) => {
    const mine = owned(item), inUse = using.includes(item.value)
    return <li key={item.id} className={'shop-item' + (mine ? ' owned' : '') + (inUse ? ' current' : '')} data-item={item.id}>
      <button onClick={() => { setPicked(item); setError(undefined); setBought(undefined) }}
        aria-label={`${t(itemLabel(item))} · ${mine ? t(inUse ? 'In use' : 'Owned') : `${item.price} ${t('coins')}`}`}>
        <ItemPreview item={item} />
        {mine && <span className="shop-owned" aria-hidden="true">✓</span>}
      </button>
      <strong>{t(itemLabel(item))}</strong>
      <small>{mine ? t(inUse ? 'In use' : 'Owned') : <><Coin />{item.price}</>}</small>
    </li>
  }

  const detail = picked && (() => {
    const mine = owned(picked), short = coins === null ? 0 : picked.price - coins
    return <div className="shop-detail-backdrop" onClick={() => setPicked(undefined)}>
      <section className="shop-detail" role="dialog" aria-modal="true" aria-labelledby="shop-detail-title" onClick={e => e.stopPropagation()}>
        {bought === picked.id && picked.kind === 'back' ? <RevealCard design={picked.value as BackDesign} /> : <div className="shop-detail-preview"><ItemPreview item={picked} /></div>}
        <h3 id="shop-detail-title">{t(itemLabel(picked))}</h3>
        {bought === picked.id ? <p className="shop-status" role="status">{t('It is yours!')}</p>
          : mine ? <p className="shop-status">{t('You own this.')}</p>
          : <p className="shop-price"><Coin /><b>{picked.price}</b>{coins !== null && <small>{t('You have')} {coins}</small>}</p>}
        {error && <p className="shop-error" role="alert">{error}</p>}
        <div className="shop-detail-actions">
          {mine ? <button className="settings-done" disabled={using.includes(picked.value)} onClick={() => { equip(picked); setPicked(undefined) }}>
            {t(using.includes(picked.value) ? 'In use' : 'Use now')}</button>
            : coins === null ? <button className="settings-done" disabled>{t('Connect to the internet to buy')}</button>
            : short > 0 ? <button className="settings-done" disabled>{t('{n} more coins needed').replace('{n}', String(short))}</button>
            : <button className="settings-done" disabled={busy} onClick={() => void purchase(picked)}>{busy ? t('Buying…') : <>{t('Buy for')} <Coin />{picked.price}</>}</button>}
          <button className="shop-back" onClick={() => setPicked(undefined)}>{t('Back')}</button>
        </div>
      </section>
    </div>
  })()

  return <div className="settings-backdrop" onClick={close}>
    <section className="settings-sheet shop-sheet" role="dialog" aria-modal="true" aria-labelledby="shop-title" dir={language === 'he' ? 'rtl' : 'ltr'} onClick={e => e.stopPropagation()}>
      <div className="settings-sheet-heading">
        <div><small>{t('COIN WALLET')}</small><h2 id="shop-title">{t('Shop')}</h2></div>
        <button aria-label={t('Close dialog')} onClick={close}>×</button>
      </div>
      <div className="shop-balance">
        <span className="shop-balance-coin" aria-hidden="true" />
        <div><small>{t('Your coins')}</small><b data-testid="wallet-coins">{coins ?? '–'}</b></div>
        {coins === null && <p>{t('Connect to the internet to see your coins.')}</p>}
      </div>
      <details className="shop-earn">
        <summary>{t('How to earn coins')}</summary>
        <ul>
          <li><span>{t('Win a rated game')}</span><b>{EARN.ratedWin}</b></li>
          <li><span>{t('Play a rated game')}</span><b>{EARN.ratedOther}</b></li>
          <li><span>{t('Win the daily deal')}</span><b>{EARN.dailyWin}</b></li>
          <li><span>{t('Play in an event')}</span><b>{EARN.eventSeat}</b></li>
          <li><span>{t('Win an event')}</span><b>{EARN.eventChampion}</b></li>
          <li><span>{t('Beat the Expert computer')}</span><b>{EARN.computer.expert}</b></li>
          <li><span>{t('Earn an achievement')}</span><b dir="ltr">{Math.min(...Object.values(ACHIEVEMENT_COINS))}–{Math.max(...Object.values(ACHIEVEMENT_COINS))}</b></li>
        </ul>
        <small>{t('Rated games pay up to {n} a day. Games with a friend and private tournaments pay nothing.').replace('{n}', String(EARN.ratedCap))}</small>
      </details>
      {SECTIONS.map(([kind, title]) => <div key={kind}>
        <h3 className="progress-title">{t(title)}</h3>
        <ul className={'shop-grid ' + kind}>{catalogue(false).filter(i => i.kind === kind).map(tile)}</ul>
      </div>)}
      {catalogue(true).length > 0 && <><h3 className="progress-title">{t('Exclusive')}</h3><ul className="shop-grid exclusive">{catalogue(true).map(tile)}</ul></>}
      {wallet.recent.length > 0 && <>
        <h3 className="progress-title">{t('Recent')}</h3>
        <ul className="shop-recent">{wallet.recent.map(e => <li key={e.reason + e.ref}><span>{t(REASONS[e.reason] ?? e.reason)}</span>
          <b dir="ltr" className={e.delta < 0 ? 'spent' : ''}>{e.delta > 0 ? '+' : ''}{e.delta}</b></li>)}</ul>
      </>}
      <button className="settings-done" onClick={close}>{t('Done')}</button>
      {detail}
    </section>
  </div>
}
