import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { loadAchievements } from './achievements'
import { cosmetic, cosmetics, standing, type Cosmetic, type Standing } from './cosmetics'
import { translate, type Language } from './language'
import { bundles, dailyOffer, EARN, priceToday, type Bundle } from './shopItems'
import { Coin, ItemPreview, TableScene, type Equipped } from './Skins'
import { buy, refreshWallet, useWallet } from './wallet'

/** The store's categories: deals first, then one per kind of item. */
export type StoreTab = 'deals' | 'back' | 'face' | 'tables' | 'chips'
const TABS: readonly [StoreTab, string][] = [['deals', 'Deals'], ['back', 'Backs'], ['face', 'Faces'], ['tables', 'Tables'], ['chips', 'Chips']]
const tabOf = (c: Cosmetic): StoreTab => c.kind === 'table' ? 'tables' : c.kind === 'skin' ? 'chips' : c.kind
/** Thin gold stroke icons for the category tabs. */
const TAB_ICONS: Record<StoreTab, ReactNode> = {
  deals: <><path d="M3 10V4h6l8 8-6 6z" /><circle cx="6.5" cy="7.5" r="1.2" /></>,
  back: <><rect x="5" y="2.5" width="10" height="15" rx="1.5" /><rect x="7.5" y="5" width="5" height="10" rx="1" /></>,
  face: <><rect x="3" y="4" width="9" height="13" rx="1.5" transform="rotate(-10 7 10)" /><rect x="8" y="3" width="9" height="13" rx="1.5" /></>,
  tables: <><ellipse cx="10" cy="10" rx="8" ry="5.5" /><ellipse cx="10" cy="10" rx="5" ry="3" /></>,
  chips: <><circle cx="10" cy="10" r="7.5" /><circle cx="10" cy="10" r="4" /></>,
}
const KIND_LABEL: Record<Cosmetic['kind'], string> = { back: 'Card back', face: 'Card faces', table: 'Table', skin: 'Chip' }
/** Price bands for what the player cannot afford yet, cheapest first. */
const BANDS: readonly [number, number, string][] = [[0, 500, 'Under 500'], [500, 1000, '500 to 1,000'], [1000, Infinity, '1,000 and up']]

/** Hours and minutes until midnight in Israel, when the offer of the day changes. */
function untilMidnight(now = Date.now()) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Jerusalem', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
    .formatToParts(now).map(x => [x.type, x.value]))
  const left = 24 * 60 - (Number(p.hour) * 60 + Number(p.minute))
  return `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`
}

/** A price as the store shows it: the regular price struck through only when today's price is really lower. */
function Price({ price, regular }: { price: number; regular?: number }) {
  return <span className="store-price">
    <span><Coin /><b>{price}</b></span>
    {regular !== undefined && regular > price && <s className="store-was">{regular}</s>}
  </span>
}

/** The value of a set's item of one kind. */
const pieceOf = (set: Bundle, kind: Cosmetic['kind']) => set.items.map(cosmetic).find(c => c?.kind === kind)?.value

/** A set's picture: its table with the card back and the chip laid on it, together. */
function SetArt({ set }: { set: Bundle }) {
  return <TableScene table={pieceOf(set, 'table') ?? 'emerald'} back={pieceOf(set, 'back') ?? 'classic'} skin={pieceOf(set, 'skin') ?? 'ace'} />
}

/** What the store can open in its bottom sheet: one item, or a set. */
type Open = { item: Cosmetic } | { set: Bundle }

/**
 * The Store: everything that can be bought with coins, earned by play only (nothing here costs money).
 * Five fixed category tabs with a sliding gold underline. Deals holds the offer of the day (one item or set,
 * the same for everyone, 20% off until midnight Israel time) and the sets, sold for less than their items.
 * A category lists what the player can afford first, then the rest by price; owned items wait behind
 * "What I have". An item or a set opens in a dark sheet from the bottom, shown on the table.
 */
export function StorePage({ language, equipped, equip, online, focus, play }: {
  language: Language
  equipped: Equipped
  equip: (item: Cosmetic) => void
  online: boolean
  /** An item to open at once, for example from a locked item in Skins. */
  focus?: string
  /** Leaves the store for the Play screen, to earn coins. */
  play: () => void
}) {
  const t = (text: string) => translate(language, text)
  const wallet = useWallet()
  const start = focus ? cosmetic(focus) : undefined
  const [tab, setTab] = useState<StoreTab>(start ? tabOf(start) : 'deals')
  const [open, setOpen] = useState<Open | undefined>(start ? { item: start } : undefined)
  const [mineOpen, setMineOpen] = useState(false)
  useEffect(() => { if (online) void refreshWallet(Object.keys(loadAchievements())) }, [])
  const earned = loadAchievements()
  const using = [equipped.skin, equipped.back, equipped.face, equipped.table]
  const states = useMemo(() => new Map(cosmetics.map(c => [c.id, standing(c, using, earned)])), [using.join(), wallet.owned.join(), Object.keys(earned).join()])
  const coins = wallet.coins ?? 0
  const daily = dailyOffer()
  const dailySet = bundles.find(b => b.id === daily)
  const dailyItem = dailySet ? undefined : cosmetic(daily)
  const mine = (c: Cosmetic) => states.get(c.id)!.state !== 'locked'
  const choose = (next: StoreTab) => { setTab(next); setMineOpen(false) }

  const tile = (c: Cosmetic) => {
    const owned = mine(c)
    const today = c.price === undefined ? undefined : priceToday(c.id, wallet.owned)
    const state = states.get(c.id)!.state
    return <li key={c.id} data-item={c.id} className={owned ? 'owned' : today && today.price <= coins ? 'affordable' : undefined}>
      <button onClick={() => setOpen({ item: c })} aria-label={`${t(c.label)} · ${owned ? t(state === 'equipped' ? 'In use' : 'You own this') : today?.price}`}>
        <span className={'store-art ' + c.kind}>{c.kind === 'table' ? <TableScene table={c.value} bare /> : <ItemPreview item={c} />}</span>
        <strong>{t(c.label)}</strong>
        {owned ? <span className="store-owned">{t(state === 'equipped' ? 'In use' : 'You own this')}</span>
          : today && <Price price={today.price} regular={today.daily ? today.regular : undefined} />}
      </button>
    </li>
  }
  const setCard = (b: Bundle) => {
    const offer = priceToday(b.id, wallet.owned)
    const done = offer.missing.length === 0
    return <button key={b.id} className={'store-set' + (done ? ' owned' : '')} data-item={b.id} onClick={() => setOpen({ set: b })}>
      <span className="store-set-art"><SetArt set={b} /></span>
      <span className="store-set-text">
        <strong>{t(b.label)}</strong>
        <span className="store-set-list">{t('Card back, table and chip')}</span>
        {done ? <span className="store-owned">{t('You own this')}</span> : <span className="store-set-price">
          <Price price={offer.price} regular={offer.regular} />
          {offer.regular > offer.price && <span className="store-saves">{t('Saves {n}').replace('{n}', String(offer.regular - offer.price))}</span>}
        </span>}
      </span>
    </button>
  }

  /** A category: affordable first, then the rest by price bands; owned items behind a button. */
  const shelf = (id: StoreTab) => {
    const all = cosmetics.filter(c => tabOf(c) === id)
    const forSale = all.filter(c => !mine(c) && c.price !== undefined)
      .map(c => ({ c, price: priceToday(c.id, wallet.owned).price })).sort((a, b) => a.price - b.price)
    const now = forSale.filter(x => x.price <= coins)
    const later = forSale.filter(x => x.price > coins)
    const owned = all.filter(mine)
    return <>
      {forSale.length === 0 && <p className="store-empty">{t(id === 'face' ? 'Every card face is already yours. Choose one in Skins.' : 'You have everything in this category.')}</p>}
      {now.length > 0 && <section className="store-shelf"><h2>{t('You can buy now')}</h2><ul className={'store-grid ' + id}>{now.map(x => tile(x.c))}</ul></section>}
      {BANDS.map(([lo, hi, label]) => {
        const band = later.filter(x => x.price >= lo && x.price < hi)
        return band.length > 0 && <section key={label} className="store-shelf"><h2>{t(label)}</h2><ul className={'store-grid ' + id}>{band.map(x => tile(x.c))}</ul></section>
      })}
      {owned.length > 0 && <section className="store-mine">
        <button className="store-mine-toggle" aria-expanded={mineOpen} onClick={() => setMineOpen(!mineOpen)}>
          {t('What I have')} <span>({owned.length})</span><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M5 8l5 5 5-5" /></svg>
        </button>
        {mineOpen && <ul className={'store-grid ' + id}>{owned.map(tile)}</ul>}
      </section>}
    </>
  }

  const hero = () => {
    const thing = dailySet ?? dailyItem
    if (!thing) return null
    const offer = priceToday(thing.id, wallet.owned)
    const owned = dailySet ? offer.missing.length === 0 : mine(dailyItem!)
    return <button className="store-hero" data-item={thing.id} onClick={() => setOpen(dailySet ? { set: dailySet } : { item: dailyItem! })}>
      {!owned && <span className="store-hero-badge">{t('20% off')}</span>}
      <span className={'store-hero-art' + (dailySet ? ' set' : ' ' + dailyItem!.kind)}>{dailySet ? <SetArt set={dailySet} /> : dailyItem!.kind === 'table' ? <TableScene table={dailyItem!.value} bare /> : <ItemPreview item={dailyItem!} />}</span>
      <span className="store-hero-text">
        <small>{t('Offer of the day')} · {t('changes in {t}').replace('{t}', untilMidnight())}</small>
        <strong>{t(thing.label)}</strong>
        <span className="store-hero-kind">{dailySet ? t('Card back, table and chip') : t(KIND_LABEL[dailyItem!.kind])}</span>
        {owned ? <span className="store-owned">{t('You own this')}</span> : <Price price={offer.price} regular={offer.regular} />}
        <span className="store-hero-go">{t('See it on the table')}</span>
      </span>
    </button>
  }

  const index = TABS.findIndex(([id]) => id === tab)
  return <div className="store" dir={language === 'he' ? 'rtl' : 'ltr'}>
    <div className="store-tabs" role="tablist" aria-label={t('Store')} style={{ '--tab-i': index } as CSSProperties}>
      {TABS.map(([id, label]) => <button key={id} role="tab" aria-selected={tab === id} data-tab={id} onClick={() => choose(id)}>
        <svg viewBox="0 0 20 20" aria-hidden="true">{TAB_ICONS[id]}</svg><span>{t(label)}</span></button>)}
      <span className="store-tabs-line" aria-hidden="true" />
    </div>
    <div key={tab} className="store-panel" role="tabpanel">
      {tab === 'deals' ? <>
        {hero()}
        <section className="store-shelf">
          <div className="store-shelf-head"><h2>{t('Sets')}</h2><span>{t('Each set costs less than its items')}</span></div>
          <div className="store-sets">{bundles.filter(b => b.id !== daily).map(setCard)}</div>
        </section>
        <details className="store-earn">
          <summary>{wallet.coins !== null && <>{t('You have {n} coins').replace('{n}', String(coins))} · </>}<span>{t('How to earn more')}</span></summary>
          <ul>
            <li>{t('A win against the computer: {a} to {b} coins').replace('{a}', String(EARN.computer.easy)).replace('{b}', String(EARN.computer.expert))}</li>
            <li>{t('A win against a player: {n} coins').replace('{n}', String(EARN.ratedWin))}</li>
            <li>{t('Winning the daily deal: {n} coins').replace('{n}', String(EARN.dailyWin))}</li>
            <li>{t('Achievements and events pay more')}</li>
          </ul>
        </details>
      </> : shelf(tab)}
    </div>
    {open && <StoreSheet key={'item' in open ? open.item.id : open.set.id} open={open} standing={'item' in open ? states.get(open.item.id)! : undefined}
      equipped={equipped} language={language} online={online} close={() => setOpen(undefined)}
      equip={item => { equip(item); setOpen(undefined) }} play={() => { setOpen(undefined); play() }} />}
  </div>
}

/**
 * The dark sheet from the bottom: the item (or set) large on the table, its price, and what the player can do.
 * Not enough coins shows how far along they are and a way to go and earn more; a purchase asks once more.
 */
function StoreSheet({ open, standing: s, equipped, language, online, close, equip, play }: {
  open: Open; standing?: Standing; equipped: Equipped; language: Language; online: boolean
  close: () => void; equip: (item: Cosmetic) => void; play: () => void
}) {
  const t = (text: string) => translate(language, text)
  const wallet = useWallet()
  const [confirming, setConfirming] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string>()
  const [leaving, setLeaving] = useState(false)
  const sheet = useRef<HTMLElement>(null)
  const item = 'item' in open ? open.item : undefined
  const set = 'set' in open ? open.set : undefined
  const id = item?.id ?? set!.id
  const offer = set || item?.price !== undefined ? priceToday(id, wallet.owned) : undefined
  const owned = set ? offer!.missing.length === 0 : s!.state !== 'locked'
  const coins = wallet.coins
  const short = coins === null || !offer ? 0 : Math.max(0, offer.price - coins)
  const shut = () => { setLeaving(true); window.setTimeout(close, 200) }
  useEffect(() => {
    sheet.current?.focus()
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') shut() }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [])
  async function purchase() {
    if (!offer) return
    setBusy(true); setError(undefined)
    const refused = await buy(id, offer.price, offer.daily ? 'daily' : 'gold')
    setBusy(false); setConfirming(false)
    if (refused) setError(t(refused)); else close()
  }
  const pick = (kind: Cosmetic['kind']) => set ? pieceOf(set, kind) : item?.kind === kind ? item.value : undefined
  const label = t(item?.label ?? set!.label)
  const a = item?.achievement
  return <div className={'store-sheet-backdrop' + (leaving ? ' leaving' : '')} onClick={shut}>
    <section ref={sheet} tabIndex={-1} className="store-sheet" role="dialog" aria-modal="true" aria-labelledby="store-sheet-title" dir={language === 'he' ? 'rtl' : 'ltr'} onClick={e => e.stopPropagation()}>
      <span className="store-sheet-grip" aria-hidden="true" />
      <div className="store-sheet-stage">
        <TableScene table={pick('table') ?? equipped.table} back={pick('back') ?? equipped.back} skin={pick('skin') ?? equipped.skin} face={pick('face')} large />
      </div>
      <p className="store-sheet-caption">{t('This is how it will look on your table')}</p>
      <div className="store-sheet-head">
        <div><h3 id="store-sheet-title">{label}</h3><span>{set ? t('Set') : t(KIND_LABEL[item!.kind])}{offer?.daily ? ' · ' + t('Offer of the day') : ''}</span></div>
        {offer && !owned && <div className="store-sheet-price"><span><Coin /><b>{offer.price}</b></span>{offer.regular > offer.price && <s>{offer.regular}</s>}</div>}
      </div>
      {set && <ul className="store-sheet-items">{set.items.map(x => { const c = cosmetic(x); return c && <li key={x} className={offer!.missing.includes(x) ? undefined : 'owned'}>
        <span>{t(c.label)}</span><small>{offer!.missing.includes(x) ? t(KIND_LABEL[c.kind]) : t('You own this')}</small></li> })}</ul>}
      {owned ? <p className="store-sheet-note">{t(s?.state === 'equipped' ? 'In use' : 'You own this.')}</p>
        : !offer ? a && <p className="store-sheet-note">{t(a.detail)}</p>
        : coins !== null && short > 0 && <div className="store-progress">
          <div><span>{t('You have {n} coins').replace('{n}', String(coins))}</span><b>{t('{n} more to buy').replace('{n}', String(short))}</b></div>
          <span className="store-progress-bar" role="progressbar" aria-valuemin={0} aria-valuemax={offer.price} aria-valuenow={coins} aria-label={t('Coins toward this item')}>
            <i style={{ width: `${Math.min(100, Math.round(coins / offer.price * 100))}%` }} /></span>
        </div>}
      {error && <p className="shop-error" role="alert">{error}</p>}
      <div className="store-sheet-actions">
        {owned ? item && <button className="store-cta" disabled={s?.state === 'equipped'} onClick={() => equip(item)}>{t(s?.state === 'equipped' ? 'In use' : 'Use it')}</button>
          : !offer ? null
          : !online || coins === null ? <button className="store-cta" disabled>{t('Connect to the internet to buy')}</button>
          : short > 0 ? <button className="store-cta" onClick={play}>{t('Play and earn coins')}</button>
          : confirming ? <button className="store-cta" disabled={busy} onClick={() => void purchase()}>{busy ? t('Buying…') : t('Confirm purchase')}</button>
          : <button className="store-cta" onClick={() => setConfirming(true)}>{t('Buy for')} <Coin />{offer.price}</button>}
        {confirming && <p className="store-sheet-confirm">{t('Spend {n} coins on {item}?').replace('{n}', String(offer!.price)).replace('{item}', label)}</p>}
        <button className="store-secondary" onClick={() => confirming ? setConfirming(false) : shut()}>{t(confirming ? 'Cancel' : 'Back to the store')}</button>
      </div>
    </section>
  </div>
}
