import { useEffect, useMemo, useState } from 'react'
import { loadAchievements } from './achievements'
import { cosmetic, cosmetics, standing, type Category, type Cosmetic } from './cosmetics'
import { translate, type Language } from './language'
import { bundles, dailyOffer, priceToday, type Bundle } from './shopItems'
import { Coin, ItemDetail, ItemPreview, type Equipped } from './Skins'
import { buy, refreshWallet, useWallet } from './wallet'

/** The store's categories, chosen with buttons: deals first, then one per kind of item. */
type Tab = 'deals' | 'back' | 'face' | 'tables' | 'chips'
const TABS: readonly [Tab, string][] = [['deals', 'Deals'], ['back', 'Card backs'], ['face', 'Card faces'], ['tables', 'Tables'], ['chips', 'Chips']]
const inTab = (tab: Tab, c: Cosmetic) => tab === 'tables' ? c.category === 'table2d' || c.category === 'table3d'
  : tab === 'chips' ? c.category === 'skin' : c.category === (tab as Category)

/** A price as the store shows it: the regular price struck through only when today's price is really lower. */
function Price({ price, regular }: { price: number; regular?: number }) {
  return <span className="store-price">
    {regular !== undefined && regular > price && <s className="store-was"><Coin />{regular}</s>}
    <span><Coin /><b>{price}</b></span>
  </span>
}

/**
 * The Store: everything that can be bought with coins, earned by play only (nothing here costs money).
 * Category buttons on top; Deals holds the offer of the day (one item or set, the same for everyone, 20% off until
 * midnight Israel time) and the themed sets, sold for less than their items. Owned items say so and cannot be
 * bought twice; a set drops what the player already owns from its price. A confirmed purchase opens a TOUCH pack.
 */
export function StorePage({ language, equipped, equip, online }: {
  language: Language
  equipped: Equipped
  equip: (item: Cosmetic) => void
  online: boolean
}) {
  const t = (text: string) => translate(language, text)
  const wallet = useWallet()
  const [tab, setTab] = useState<Tab>('deals')
  const [picked, setPicked] = useState<Cosmetic>()
  const [set, setSet] = useState<Bundle>()
  useEffect(() => { if (online) void refreshWallet(Object.keys(loadAchievements())) }, [])
  const earned = loadAchievements()
  const using = [equipped.skin, equipped.back, equipped.face, equipped.table]
  const states = useMemo(() => new Map(cosmetics.map(c => [c.id, standing(c, using, earned)])), [using.join(), wallet.owned.join(), Object.keys(earned).join()])
  const daily = dailyOffer()
  const dailySet = bundles.find(b => b.id === daily)
  const dailyItem = dailySet ? undefined : cosmetic(daily)
  const mine = (c: Cosmetic) => states.get(c.id)!.state !== 'locked'
  // What a category shows: what can be bought, then what the player already owns. Items earned only through an
  // achievement are left to the Skins screen.
  const shelf = (id: Tab) => cosmetics.filter(c => inTab(id, c) && (mine(c) || c.price !== undefined))
    .sort((a, b) => Number(mine(a)) - Number(mine(b)) || (a.price ?? 0) - (b.price ?? 0))

  const tile = (c: Cosmetic) => {
    const owned = mine(c)
    const today = c.price === undefined ? undefined : priceToday(c.id, wallet.owned)
    return <li key={c.id} data-item={c.id} className={owned ? 'owned' : undefined}>
      <button onClick={() => setPicked(c)} aria-label={`${t(c.label)} · ${owned ? t('You own this') : today?.price}`}>
        <span className="store-art"><ItemPreview item={c} /></span>
        <strong>{t(c.label)}</strong>
        {owned ? <span className="store-owned">{t('You own this')}</span> : today && <Price price={today.price} regular={today.daily ? today.regular : undefined} />}
      </button>
    </li>
  }
  const setCard = (b: Bundle, hero = false) => {
    const offer = priceToday(b.id, wallet.owned)
    const done = offer.missing.length === 0
    return <button key={b.id} className={'store-set' + (hero ? ' hero' : '') + (done ? ' owned' : '')} data-item={b.id} onClick={() => setSet(b)}>
      <span className="store-set-art">{b.items.map(id => { const c = cosmetic(id); return c && <span key={id} className={'store-set-piece ' + c.kind}><ItemPreview item={c} /></span> })}</span>
      <span className="store-set-text">
        {hero && <small>{t('OFFER OF THE DAY')}</small>}
        <strong>{t(b.label)}</strong>
        <span className="store-set-list">{b.items.map(id => t(cosmetic(id)?.label ?? id)).join(' · ')}</span>
        {done ? <span className="store-owned">{t('You own this')}</span> : <Price price={offer.price} regular={offer.regular} />}
      </span>
    </button>
  }

  return <div className="store" dir={language === 'he' ? 'rtl' : 'ltr'}>
    {wallet.coins !== null && <div className="store-balance" aria-label={t('Your coins')}><span><Coin /><b>{wallet.coins}</b></span></div>}
    <div className="store-tabs" role="tablist" aria-label={t('Store')}>
      {TABS.map(([id, label]) => <button key={id} role="tab" aria-selected={tab === id} data-tab={id} onClick={() => setTab(id)}>{t(label)}</button>)}
    </div>
    {tab === 'deals' ? <>
      {dailySet ? setCard(dailySet, true) : dailyItem && (() => {
        const owned = mine(dailyItem)
        const today = priceToday(dailyItem.id, wallet.owned)
        return <button className="store-hero" data-item={dailyItem.id} onClick={() => setPicked(dailyItem)}>
          <span className="store-hero-art"><ItemPreview item={dailyItem} /></span>
          <span className="store-hero-text">
            <small>{t('OFFER OF THE DAY')}</small>
            <strong>{t(dailyItem.label)}</strong>
            {owned ? <span className="store-owned">{t('You own this')}</span> : <Price price={today.price} regular={today.regular} />}
            <span className="store-hero-go">{t('View')}</span>
          </span>
        </button>
      })()}
      <p className="store-note">{t('The offer of the day changes at midnight.')}</p>
      <section className="store-shelf" aria-labelledby="store-sets">
        <h2 id="store-sets">{t('Sets')}</h2>
        <div className="store-sets">{bundles.filter(b => b.id !== daily).map(b => setCard(b))}</div>
      </section>
    </> : <ul className={'store-grid ' + tab}>{shelf(tab).map(tile)}</ul>}
    {picked && <ItemDetail key={picked.id} item={picked} standing={states.get(picked.id)!} equipped={equipped} language={language} online={online}
      wallet={wallet} equip={() => { equip(picked); setPicked(undefined) }} close={() => setPicked(undefined)} />}
    {set && <SetDetail key={set.id} set={set} language={language} online={online} close={() => setSet(undefined)} />}
  </div>
}

/** A set's contents and price before buying; the set's price counts only the items the player does not own yet. */
function SetDetail({ set, language, online, close }: { set: Bundle; language: Language; online: boolean; close: () => void }) {
  const t = (text: string) => translate(language, text)
  const wallet = useWallet()
  const [confirming, setConfirming] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string>()
  const offer = priceToday(set.id, wallet.owned)
  useEffect(() => {
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') close() }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [close])
  async function purchase() {
    setBusy(true); setError(undefined)
    const refused = await buy(set.id, offer.price, offer.daily ? 'daily' : 'gold')
    setBusy(false); setConfirming(false)
    if (refused) setError(t(refused)); else close()
  }
  const coins = wallet.coins
  const short = coins === null ? 0 : offer.price - coins
  return <div className="shop-detail-backdrop" onClick={close}>
    <section className="shop-detail store-set-detail" role="dialog" aria-modal="true" aria-labelledby="store-set-title" dir={language === 'he' ? 'rtl' : 'ltr'} onClick={e => e.stopPropagation()}>
      <h3 id="store-set-title">{t(set.label)}</h3>
      <ul className="store-set-contents">{set.items.map(id => {
        const c = cosmetic(id)
        if (!c) return null
        const owned = !offer.missing.includes(id)
        return <li key={id} className={owned ? 'owned' : undefined}>
          <span className="store-art"><ItemPreview item={c} /></span>
          <strong>{t(c.label)}</strong>
          <small>{owned ? t('You own this') : t(c.category === 'skin' ? 'Chip' : c.category === 'back' ? 'Card back' : 'Table')}</small>
        </li>
      })}</ul>
      {offer.missing.length === 0 ? <p className="shop-status">{t('You own this.')}</p>
        : <p className="shop-price store-set-price"><Price price={offer.price} regular={offer.regular} />{coins !== null && <small>{t('You have')} {coins}</small>}</p>}
      {error && <p className="shop-error" role="alert">{error}</p>}
      <div className="shop-detail-actions">
        {offer.missing.length === 0 ? null
          : !online || coins === null ? <button className="settings-done" disabled>{t('Connect to the internet to buy')}</button>
          : short > 0 ? <button className="settings-done" disabled>{t('{n} more coins needed').replace('{n}', String(short))}</button>
          : confirming ? <div className="skins-confirm" role="group" aria-label={t('Confirm purchase')}>
            <p>{t('Spend {n} coins on {item}?').replace('{n}', String(offer.price)).replace('{item}', t(set.label))}</p>
            <button className="settings-done" disabled={busy} onClick={() => void purchase()}>{busy ? t('Buying…') : t('Confirm purchase')}</button>
          </div>
          : <button className="settings-done" onClick={() => setConfirming(true)}>{t('Buy for')} <Coin />{offer.price}</button>}
        <button className="shop-back" onClick={() => confirming ? setConfirming(false) : close()}>{t(confirming ? 'Cancel' : 'Close')}</button>
      </div>
    </section>
  </div>
}
