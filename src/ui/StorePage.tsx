import { TABLE_ORDER, TABLE_SHELVES, TablePicture, TableScene } from './TableGallery'
import { useEffect, useMemo, useState } from 'react'
import { loadAchievements } from './achievements'
import { cosmetic, cosmetics, standing, type Cosmetic, type Standing } from './cosmetics'
import { CARD_HINT, ItemModel, KIND_LABEL, SetModel } from './ItemModel'
import { ModelSheet, TryOn } from './ModelSheet'
import { translate, type Language } from './language'
import { bundles, dailyOffer, israelDay, EARN, priceToday, winsFor, type Bundle, type Currency } from './shopItems'
import { CategoryTabs, Coin, ItemPreview, type Equipped } from './Skins'
import { GoalLine, canBeGoal, setGoal, useGoal } from './goal'
import { SetCase } from './SetCase'
import { WinsNeed } from './WinsNeed'
import { TableCarousel } from './TableCarousel'
import { roundTable } from './three/shapes'
import { buy, refreshWallet, useWallet, type WalletState } from './wallet'
import { moneyDemo, moneyOnShow, moneyStoreShown, shekels, shownProducts, type MoneyProduct } from './money'

/** The store's categories: deals first, then one per kind of item. */
export type StoreTab = 'deals' | 'back' | 'face' | 'tables' | 'chips'
const TABS: readonly [StoreTab, string][] = [['deals', 'Deals'], ['back', 'Backs'], ['face', 'Faces'], ['tables', 'Tables'], ['chips', 'TOUCH buttons']]
const tabOf = (c: Cosmetic): StoreTab => c.kind === 'table' ? 'tables' : c.kind === 'skin' ? 'chips' : c.kind
/** Price bands for what the player cannot afford yet, cheapest first. */
const BANDS: readonly [number, number, string][] = [[0, 500, 'Under 500'], [500, 1000, '500 to 1,000'], [1000, Infinity, '1,000 and up']]

/** Hours and minutes until midnight in Israel, when the offer of the day changes. */
function untilMidnight(now = Date.now()) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Jerusalem', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
    .formatToParts(now).map(x => [x.type, x.value]))
  const left = 24 * 60 - (Number(p.hour) * 60 + Number(p.minute))
  return `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`
}

/** The balance of one coin; null until the server has answered. */
const balanceOf = (wallet: WalletState, currency: Currency) => wallet.coins === null ? null : currency === 'coins' ? wallet.coins : wallet[currency]
/** The store's lines for the two special coins, which are only won or given, never earned by everyday play. */
const SPECIAL: Record<Exclude<Currency, 'coins'>, { shelf: string; have: string; more: string; spend: string }> = {
  champion: { shelf: 'For Champion coins', have: 'You have {n} Champion coins', more: '{n} more Champion coins needed', spend: 'Spend {n} Champion coins on {item}?' },
  ace: { shelf: 'For Ace coins', have: 'You have {n} Ace coins', more: '{n} more Ace coins needed', spend: 'Spend {n} Ace coins on {item}?' },
}

/** A price as the store shows it: the regular price struck through only when today's price is really lower. */
function Price({ price, regular, currency = 'coins' }: { price: number; regular?: number; currency?: Currency }) {
  return <span className="store-price">
    <span><Coin kind={currency} /><b>{price}</b></span>
    {regular !== undefined && regular > price && <s className="store-was">{regular}</s>}
  </span>
}

/** The value of a set's item of one kind. */
const pieceOf = (set: Bundle, kind: Cosmetic['kind']) => set.items.map(cosmetic).find(c => c?.kind === kind)?.value

/** The same three pieces that appear on the confirmation sheet. */
function SetArt({ set }: { set: Bundle }) {
  return <span className="set-display" data-theme={set.id} aria-hidden="true">
    <SetCase theme={set.id} />
    <ItemPreview item={{ kind: 'back', value: pieceOf(set, 'back')! }} />
    <span className={'touch-swatch skin-' + pieceOf(set, 'skin')} />
  </span>
}

/** What the store can open in its bottom sheet: one item, or a set. */
type Open = { item: Cosmetic } | { set: Bundle } | { money: MoneyProduct }

/**
 * The Store: everything that can be bought with coins, earned by play only (nothing here costs money).
 * Five fixed category tabs with a thin gold underline. Deals holds the offer of the day (one item or set,
 * the same for everyone, 20% off until midnight Israel time) and the sets, sold for less than their items.
 * A category lists what the player can afford first, then the rest by price; owned items wait behind
 * "What I have". An item or a set opens in a sheet from the bottom, shown on the table.
 */
export function StorePage({ language, equipped, equip, online, focus, play, away }: {
  language: Language
  equipped: Equipped
  equip: (item: Cosmetic) => void
  online: boolean
  /** An item to open at once, for example from a locked item in Skins. */
  focus?: string
  /** Leaves the store for the Play screen, to earn coins. */
  play: () => void
  /** True while another lobby screen is showing (this one stays built): its sheets close. */
  away?: boolean
}) {
  const t = (text: string) => translate(language, text)
  const wallet = useWallet()
  const start = focus ? cosmetic(focus) : undefined
  const [tab, setTab] = useState<StoreTab>(start ? tabOf(start) : 'deals')
  const [open, setOpen] = useState<Open | undefined>(start ? { item: start } : undefined)
  /** Which way the last swipe went in the sheet, so the next item slides in from that side. */
  const [by, setBy] = useState(0)
  const show = (next: Open | undefined, step = 0) => { setBy(step); setOpen(next) }
  useEffect(() => { if (away) setOpen(undefined) }, [away])
  const [mineOpen, setMineOpen] = useState(false)
  useEffect(() => { if (online) void refreshWallet(Object.keys(loadAchievements())) }, [])
  const earned = loadAchievements()
  const using = [equipped.skin, equipped.back, equipped.face, equipped.table]
  const states = useMemo(() => new Map(cosmetics.map(c => [c.id, standing(c, using, earned)])), [using.join(), wallet.owned.join(), Object.keys(earned).join()])
  const coins = wallet.coins ?? 0
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 15000)
    return () => clearInterval(timer)
  }, [])
  const daily = dailyOffer(israelDay(now))
  const dailySet = bundles.find(b => b.id === daily)
  const dailyItem = dailySet ? undefined : cosmetic(daily)
  const mine = (c: Cosmetic) => states.get(c.id)!.state !== 'locked'
  const choose = (next: StoreTab) => { setTab(next); setMineOpen(false) }

  const tile = (c: Cosmetic) => {
    const owned = mine(c)
    const today = c.price === undefined ? undefined : priceToday(c.id, wallet.owned)
    const state = states.get(c.id)!.state
    return <li key={c.id} data-item={c.id} className={owned ? 'owned' : today && today.price <= (balanceOf(wallet, today.currency) ?? 0) ? 'affordable' : undefined}>
      <button onClick={() => show({ item: c })} aria-label={`${t(c.label)} · ${owned ? t(state === 'equipped' ? 'In use' : 'You own this') : today ? today.price : t(c.achievement?.detail ?? 'Locked')}`}>
        <span className={'store-art ' + c.kind}>{c.kind === 'table' ? <TableScene table={c.value} look={equipped} /> : <ItemPreview item={c} />}</span>
        <strong>{t(c.label)}</strong>
        {owned ? <span className="store-owned">{t(state === 'equipped' ? 'In use' : 'You own this')}</span>
          : today ? <Price price={today.price} regular={today.daily ? today.regular : undefined} currency={today.currency} />
          : c.achievement ? <span className="store-how">{t(c.achievement.detail)}</span> : null}
        {!owned && today && c.wins ? <WinsNeed need={c.wins} have={wallet.wins ?? 0} language={language} /> : null}
      </button>
    </li>
  }
  /** Under the 3D carousel: the table's name, its price or state, and its shape with any condition. */
  const tableInfo = (c: Cosmetic) => {
    const owned = mine(c), state = states.get(c.id)!.state
    const today = c.price === undefined ? undefined : priceToday(c.id, wallet.owned)
    const wins = !owned && c.wins ? t('{n} wins · you have {m}').replace('{n}', String(c.wins)).replace('{m}', String(wallet.wins ?? 0)) : ''
    const how = !owned && today?.currency === 'champion' ? t('Bought with Champion coins') : !owned && !today && c.achievement ? t(c.achievement.detail) : ''
    return <>
      <strong className="tables3d-name">{t(c.label)}</strong>
      {/* The price or state under the table opens the same sheet as a tap on the table, with its confirmation. */}
      {owned ? <button type="button" className="tables3d-pill owned" onClick={() => show({ item: c })}>{t(state === 'equipped' ? 'In use' : 'You own this')}</button>
        : today ? <button type="button" className="tables3d-pill" onClick={() => show({ item: c })} aria-label={`${t(c.label)} · ${today.price}`}>
          <b>{today.price}</b><Coin kind={today.currency} />{today.daily && today.regular > today.price && <s>{today.regular}</s>}</button>
        : <button type="button" className="tables3d-pill owned" onClick={() => show({ item: c })}>{t('Locked')}</button>}
      <span className="tables3d-cond">{[t(roundTable(c.value) ? 'Round table' : 'Long table'), wins, how].filter(Boolean).join(' · ')}</span>
    </>
  }
  /** A flat table in the small 2D row: its picture from above, its name, and its price or state. */
  const flatTile = (c: Cosmetic) => {
    const owned = mine(c), state = states.get(c.id)!.state
    const today = c.price === undefined ? undefined : priceToday(c.id, wallet.owned)
    const what = owned ? t(state === 'equipped' ? 'In use' : 'You own this') : today ? String(today.price) : t('Prize')
    return <li key={c.id} data-item={c.id} className={owned ? 'owned' : undefined}>
      <button onClick={() => show({ item: c })} aria-label={`${t(c.label)} · ${owned || today ? what : t(c.achievement?.detail ?? 'Prize')}`}>
        <span className="tables2d-art"><TablePicture table={c.value} /></span>
        <span className="tables2d-name">{t(c.label)}</span>
        <small>{what}{!owned && today && <Coin kind={today.currency} />}</small>
      </button>
    </li>
  }
  const setCard = (b: Bundle) => {
    const offer = priceToday(b.id, wallet.owned)
    const done = offer.missing.length === 0
    return <button key={b.id} className={'store-set' + (done ? ' owned' : '')} data-theme={b.id} data-item={b.id} onClick={() => show({ set: b })}>
      <span className="store-set-art"><SetArt set={b} /></span>
      <span className="store-set-text">
        <strong>{t(b.label)}</strong>
        {done ? <span className="store-owned">{t('You own this')}</span> : <Price price={offer.price} />}
      </span>
    </button>
  }

  /** Items sold for money wait behind one switch (MONEY_OPEN); their prices show only in the Android app. */
  const money = moneyOnShow(), priced = moneyStoreShown()
  /** A money item's price, or on the website the line that sends the player to the app. */
  const moneyPrice = (p: MoneyProduct) => priced
    ? <span className="store-price money"><b>{shekels(p.agorot, language)}</b>{p.regular && <s className="store-was">{shekels(p.regular, language)}</s>}</span>
    : <span className="store-price app-only">{t('Waiting for you in the app')}</span>
  const moneyLabel = (p: MoneyProduct, name: string) => `${name} · ${priced ? shekels(p.agorot, language) : t('Waiting for you in the app')}`
  const moneyProduct = (c: Cosmetic) => shownProducts('item').find(p => p.id === c.money)
  const moneyTile = (p: MoneyProduct) => {
    const c = p.items?.length === 1 ? cosmetic(p.items[0]) : undefined
    return <li key={p.id} data-money={p.id}>
      <button onClick={() => show({ money: p })} aria-label={moneyLabel(p, t(c?.label ?? p.label))}>
        <span className={'store-art ' + (c?.kind ?? 'back')}>{c && (c.kind === 'table' ? <TablePicture table={c.value} /> : <ItemPreview item={c} />)}</span>
        <strong>{t(c?.label ?? p.label)}</strong>
        {moneyPrice({ ...p, regular: undefined })}
      </button>
    </li>
  }
  const moneyOwned = (p: MoneyProduct) => !!p.items?.length && p.items.every(id => wallet.owned.includes(id) || mine(cosmetic(id)!))
  const moneySection = () => {
    const packs = shownProducts('coins'), items = shownProducts('item').filter(p => !moneyOwned(p)), sets = shownProducts('set').filter(p => !moneyOwned(p))
    return <section className="store-money" aria-label={t('Only in the app')}>
      {moneyDemo() && <p className="store-money-demo" role="note">{t('Review view: these items are sold only in the Android app. Buying opens soon.')}</p>}
      <h2 className="sets-heading">{t('Coins')}</h2>
      <div className="store-coinpacks">{packs.map(p => <button key={p.id} className="store-coinpack" data-money={p.id} onClick={() => show({ money: p })}>
        <span className="store-coinpack-art" data-size={packs.indexOf(p)}><Coin big /><Coin big /><Coin big /></span>
        <strong>{t('{n} coins').replace('{n}', (p.coins ?? 0).toLocaleString(language === 'he' ? 'he-IL' : 'en-US'))}</strong>
        {moneyPrice({ ...p, regular: undefined })}
      </button>)}</div>
      {(items.length > 0 || sets.length > 0) && <><h2 className="sets-heading">{t('Only in the app')}</h2>
        {sets.map(p => <button key={p.id} className="store-set money" data-money={p.id} onClick={() => show({ money: p })}>
          <span className="store-set-art"><span className="set-display suits" aria-hidden="true">{p.items!.map(id => <ItemPreview key={id} item={cosmetic(id)!} />)}</span></span>
          <span className="store-set-text"><strong>{t(p.label)}</strong>
            {moneyPrice(p)}</span>
        </button>)}
        <ul className="store-grid back">{items.map(moneyTile)}</ul></>}
    </section>
  }

  const all = cosmetics.filter(c => tabOf(c) === tab)
  const forSale = all.filter(c => !mine(c) && c.price !== undefined)
    .map(c => { const p = priceToday(c.id, wallet.owned); return { c, price: p.price, currency: p.currency } }).sort((a, b) => a.price - b.price)
  const owned = all.filter(mine)
  /** The items a sheet can swipe through: the item's own category (tables of its own kind, flat or room) in shelf order. */
  const lineOf = (c: Cosmetic) => {
    // Tables swipe in their shelf order, rooms then the flat tables, as the shelves show them.
    if (c.kind === 'table') return TABLE_ORDER.map(v => cosmetic('table:' + v)).filter((x): x is Cosmetic => !!x)
    const same = cosmetics.filter(x => x.kind === c.kind)
    const sale = same.filter(x => !mine(x) && x.price !== undefined)
      .sort((a, b) => priceToday(a.id, wallet.owned).price - priceToday(b.id, wallet.owned).price)
    return [...sale, ...same.filter(mine)]
  }
  const sets = [...(dailySet ? [dailySet] : []), ...bundles.filter(b => b.id !== daily)]
  const line: Open[] = !open || 'money' in open ? [] : 'set' in open ? sets.map(set => ({ set })) : lineOf(open.item).map(item => ({ item }))

  /** A category: affordable first, then the rest by price bands; owned items behind a button. */
  const shelf = (id: StoreTab) => {
    // Tables: the rooms' tables turning in a 3D carousel (the premium ones), then a small row of the flat tables.
    if (id === 'tables') {
      const [[premium, rooms], [classic, flats]] = TABLE_SHELVES
      const room = rooms.indexOf(equipped.table)
      return <section className="store-tables">
        <h2 className="tables3d-title">{t(premium)}</h2>
        {!away && <TableCarousel tables={rooms} start={room < 0 ? 0 : room} rtl={language === 'he'} label={t('3D tables, swipe sideways')}
          onOpen={v => show({ item: cosmetic('table:' + v)! })}>
          {v => tableInfo(cosmetic('table:' + v)!)}
        </TableCarousel>}
        <h2 className="tables2d-title">{t(classic)}</h2>
        <ul className="tables2d-row">{flats.map(v => cosmetic('table:' + v)).filter((c): c is Cosmetic => !!c).map(flatTile)}</ul>
      </section>
    }
    const now = forSale.filter(x => x.price <= (balanceOf(wallet, x.currency) ?? 0))
    const later = forSale.filter(x => x.currency === 'coins' && x.price > coins)
    // Items for Champion or Ace coins that are not affordable yet wait on a shelf of their own.
    const special = (['champion', 'ace'] as const).map(currency => [currency, forSale.filter(x => x.currency === currency && !now.includes(x))] as const)
    return <>
      {forSale.length === 0 && <p className="store-empty">{t(id === 'face' ? 'Every card face is already yours. Choose one in Skins.' : 'You have everything in this category.')}</p>}
      {now.length > 0 && <section className="store-shelf"><h2>{t('You can buy now')}</h2><ul className={'store-grid ' + id}>{now.map(x => tile(x.c))}</ul></section>}
      {BANDS.map(([lo, hi, label]) => {
        const band = later.filter(x => x.price >= lo && x.price < hi)
        return band.length > 0 && <section key={label} className="store-shelf"><h2>{t(label)}</h2><ul className={'store-grid ' + id}>{band.map(x => tile(x.c))}</ul></section>
      })}
      {money && (() => { const sold = all.filter(c => !mine(c) && moneyProduct(c)).map(c => moneyProduct(c)!)
        return sold.length > 0 && <section className="store-shelf special money"><h2>{t('Only in the app')}</h2><ul className={'store-grid ' + id}>{sold.map(moneyTile)}</ul></section> })()}
      {special.map(([currency, items]) => items.length > 0 && <section key={currency} className={'store-shelf special ' + currency}>
        <h2><Coin kind={currency} />{t(SPECIAL[currency].shelf)}</h2><ul className={'store-grid ' + id}>{items.map(x => tile(x.c))}</ul></section>)}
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
    return <button className="store-hero" data-theme={dailySet?.id} data-item={thing.id} onClick={() => show(dailySet ? { set: dailySet } : { item: dailyItem! })}>
      <span className="daily-title">{t('Offer of the day')}</span>
      <span className={'store-hero-art ' + (dailySet ? 'set' : dailyItem!.kind)}>
        {dailySet ? <SetArt set={dailySet} /> : dailyItem!.kind === 'table' ? <TableScene table={dailyItem!.value} look={equipped} /> : <ItemPreview item={dailyItem!} />}
      </span>
      <span className="store-hero-text">
        <strong>{t(thing.label)}</strong>
        <span className="daily-time">
          <svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="8" /><path d="M10 5v5l3 2" /></svg>
          <bdi dir="ltr" aria-label={t('changes in {t}').replace('{t}', untilMidnight(now))}>{untilMidnight(now)}</bdi>
        </span>
        {owned ? <span className="store-owned">{t('You own this')}</span> : <Price price={offer.price} regular={offer.regular} />}
      </span>
    </button>
  }

  return <div className="store" dir={language === 'he' ? 'rtl' : 'ltr'}>
    <CategoryTabs language={language} tabs={TABS} active={tab} onSelect={choose} shop />
    <div key={tab} className="store-panel" role="tabpanel">
      {tab === 'deals' ? <>
        {/* The player's goal and the offer of the day come first; in the app the money packs follow them. */}
        <GoalLine language={language} className="store-goal" open={goalId => {
          const b = bundles.find(x => x.id === goalId), c = cosmetic(goalId)
          if (b) show({ set: b }); else if (c) show({ item: c })
        }} />
        {hero()}
        {money && moneySection()}
        <section className="store-shelf">
          <h2 className="sets-heading">{t('Sets')}</h2>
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
    {open && 'money' in open && <MoneySheet product={open.money} equipped={equipped} language={language} close={() => show(undefined)} />}
    {open && !('money' in open) && <StoreSheet open={open} by={by} line={line} go={show} standing={'item' in open ? states.get(open.item.id)! : undefined}
      equipped={equipped} language={language} online={online} close={() => show(undefined)}
      equip={item => { equip(item); show(undefined) }} play={() => { show(undefined); play() }} />}
  </div>
}

/**
 * The item's sheet: a half-height sheet over the dimmed store with the item in motion (a card dealt and
 * turned over, a TOUCH button spun onto the felt, a table turning in place), its price and what the player
 * can do. A swipe moves through the category; "Try it on" shows the player's game with it for a moment.
 * Not enough coins shows how far along they are and a way to go and earn more; a purchase asks once more.
 */
function StoreSheet({ open, by, line, go, standing: s, equipped, language, online, close, equip, play }: {
  open: Exclude<Open, { money: MoneyProduct }>; by: number; line: Open[]; go: (next: Open, by: number) => void
  standing?: Standing; equipped: Equipped; language: Language; online: boolean
  close: () => void; equip: (item: Cosmetic) => void; play: () => void
}) {
  const t = (text: string) => translate(language, text)
  const wallet = useWallet()
  const [confirming, setConfirming] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string>()
  const [trying, setTrying] = useState(false)
  const goal = useGoal()
  const item = 'item' in open ? open.item : undefined
  const set = 'set' in open ? open.set : undefined
  const id = item?.id ?? set!.id
  useEffect(() => { setConfirming(false); setError(undefined) }, [id])
  const offer = set || item?.price !== undefined ? priceToday(id, wallet.owned) : undefined
  const owned = set ? offer!.missing.length === 0 : s!.state !== 'locked'
  const currency = offer?.currency ?? 'coins'
  const special = currency === 'coins' ? undefined : SPECIAL[currency]
  const coins = balanceOf(wallet, currency)
  const short = coins === null || !offer ? 0 : Math.max(0, offer.price - coins)
  /** Wins this item (or set) needs, and whether the player still lacks them: they come before the coins. */
  const need = winsFor(id), wins = wallet.wins ?? 0, winsShort = owned || !offer ? 0 : Math.max(0, need - wins)
  async function purchase() {
    if (!offer) return
    setBusy(true); setError(undefined)
    const refused = await buy(id, offer.price, offer.daily ? 'daily' : 'gold')
    setBusy(false); setConfirming(false)
    if (refused) setError(t(refused)); else close()
  }
  const pick = (kind: Cosmetic['kind']) => set ? pieceOf(set, kind) : item?.kind === kind ? item.value : undefined
  const look: Equipped = { table: pick('table') ?? equipped.table, back: pick('back') ?? equipped.back, skin: pick('skin') ?? equipped.skin, face: pick('face') ?? equipped.face }
  const label = t(item?.label ?? set!.label)
  const a = item?.achievement
  const at = Math.max(0, line.findIndex(o => ('item' in o ? o.item.id : 'set' in o ? o.set.id : o.money.id) === id))
  const step = confirming || busy || line.length < 2 ? undefined : (n: 1 | -1) => go(line[(at + n + line.length) % line.length], n)
  return <>
    <ModelSheet language={language} labelledBy="store-sheet-title" close={close} at={at} count={line.length} step={step} slide={{ id, by }}
      stage={item ? <ItemModel item={item} equipped={equipped} label={label} /> : <SetModel set={set!} equipped={equipped} />}>
      {shut => <>
        {item && CARD_HINT[item.kind] && <p className="model-hint">{t(CARD_HINT[item.kind]!)}</p>}
        <div className="store-sheet-head">
          <div><h3 id="store-sheet-title">{label}</h3><span>{set ? t('Set') : t(KIND_LABEL[item!.kind])}{offer?.daily ? ' · ' + t('Offer of the day') : ''}</span></div>
          {offer && !owned && <div className="store-sheet-price"><span><Coin kind={currency} /><b>{offer.price}</b></span>{offer.regular > offer.price && <s>{offer.regular}</s>}</div>}
        </div>
        {offer && offer.regular > offer.price && <p className="store-saves">{t('Saves {n}').replace('{n}', String(offer.regular - offer.price))}</p>}
        {set && <ul className="store-sheet-items">{set.items.map(x => { const c = cosmetic(x); return c && <li key={x} className={offer!.missing.includes(x) ? undefined : 'owned'}>
          <span>{t(c.label)}</span><small>{offer!.missing.includes(x) ? t(KIND_LABEL[c.kind]) : t('You own this')}</small></li> })}</ul>}
        {owned ? <p className="store-sheet-note">{t(s?.state === 'equipped' ? 'In use' : 'You own this.')}</p>
          : !offer ? a && <p className="store-sheet-note">{t(a.detail)}</p>
          : winsShort > 0 ? <div className="store-progress wins">
            <div><span>{t('{n} wins · you have {m}').replace('{n}', String(need)).replace('{m}', String(wins))}</span><b>{t('{n} more wins').replace('{n}', String(winsShort))}</b></div>
            <span className="store-progress-bar" role="progressbar" aria-valuemin={0} aria-valuemax={need} aria-valuenow={wins} aria-label={t('Wins toward this item')}>
              <i style={{ width: `${Math.min(100, Math.round(wins / need * 100))}%` }} /></span>
            <small>{t('Wins against a person, or the computer at Normal or above')}</small>
          </div>
          : coins !== null && short > 0 && <div className="store-progress">
            <div><span>{t(special?.have ?? 'You have {n} coins').replace('{n}', String(coins))}</span><b>{t('{n} more to buy').replace('{n}', String(short))}</b></div>
            <span className="store-progress-bar" role="progressbar" aria-valuemin={0} aria-valuemax={offer.price} aria-valuenow={coins} aria-label={t('Coins toward this item')}>
              <i style={{ width: `${Math.min(100, Math.round(coins / offer.price * 100))}%` }} /></span>
          </div>}
        {error && <p className="shop-error" role="alert">{error}</p>}
        <div className="store-sheet-actions model-actions">
          {owned ? item && <button className="store-cta" disabled={s?.state === 'equipped'} onClick={() => equip(item)}>{t(s?.state === 'equipped' ? 'In use' : 'Use it')}</button>
            : !offer ? null
            : !online || coins === null ? <button className="store-cta" disabled>{t('Connect to the internet to buy')}</button>
            : winsShort > 0 ? <button className="store-cta" onClick={play}>{t('Play and win')}</button>
            : short > 0 ? special ? <button className="store-cta" disabled>{t(special.more).replace('{n}', String(short))}</button>
              : <button className="store-cta" onClick={play}>{t('Play and earn coins')}</button>
            : confirming ? <button className="store-cta" disabled={busy} onClick={() => void purchase()}>{busy ? t('Buying…') : t('Confirm purchase')}</button>
            : <button className="store-cta" onClick={() => setConfirming(true)}>{t('Buy for')} <Coin kind={currency} />{offer.price}</button>}
          {confirming && <p className="store-sheet-confirm">{t(special?.spend ?? 'Spend {n} coins on {item}?').replace('{n}', String(offer!.price)).replace('{item}', label)}</p>}
          {!confirming && <button className="store-secondary try" onClick={() => setTrying(true)}>{t('Try it on')}</button>}
          {!confirming && !owned && offer && currency === 'coins' && canBeGoal(id) && (short > 0 || winsShort > 0) &&
            <button className={'store-secondary goal' + (goal === id ? ' set' : '')} aria-pressed={goal === id} onClick={() => setGoal(goal === id ? null : id)}>
              {goal === id ? '★ ' + t('My goal') : '☆ ' + t('Set as my goal')}</button>}
          <button className="store-secondary" onClick={() => confirming ? setConfirming(false) : shut()}>{t(confirming ? 'Cancel' : 'Back to the store')}</button>
        </div>
      </>}
    </ModelSheet>
    {trying && <TryOn language={language} look={look} close={() => setTrying(false)} />}
  </>
}

/**
 * A money item's sheet. Buying is not connected yet (no Google Play account): the button says that buying opens
 * soon and nothing is ever credited from here. Later the server credits a purchase only after Google confirms it.
 */
function MoneySheet({ product: p, equipped, language, close }: { product: MoneyProduct; equipped: Equipped; language: Language; close: () => void }) {
  const t = (text: string) => translate(language, text)
  const [trying, setTrying] = useState(false)
  const pieces = (p.items ?? []).map(cosmetic).filter((c): c is Cosmetic => !!c)
  const priced = moneyStoreShown()
  const item = pieces.length === 1 ? pieces[0] : undefined
  const label = p.kind === 'coins' ? t('{n} coins').replace('{n}', (p.coins ?? 0).toLocaleString(language === 'he' ? 'he-IL' : 'en-US')) : t(item?.label ?? p.label)
  const look: Equipped = item ? { ...equipped, [item.kind]: item.value } : equipped
  const stage = item ? <ItemModel item={item} equipped={equipped} label={label} />
    : p.kind === 'coins' ? <span className="model-coins" aria-hidden="true"><Coin big /><Coin big /><Coin big /></span>
    : <span className="set-display suits big" aria-hidden="true">{pieces.map(c => <ItemPreview key={c.id} item={c} />)}</span>
  return <>
    <ModelSheet language={language} labelledBy="money-sheet-title" close={close} at={0} count={1} slide={{ id: p.id, by: 0 }} stage={stage}>
      {shut => <>
        <div className="store-sheet-head">
          <div><h3 id="money-sheet-title">{label}</h3><span>{t(p.kind === 'coins' ? 'Coins' : p.kind === 'set' ? 'Set' : KIND_LABEL[item!.kind])} · {t('Only in the app')}</span></div>
          {priced && <div className="store-sheet-price money"><b>{shekels(p.agorot, language)}</b>{p.regular && <s>{shekels(p.regular, language)}</s>}</div>}
        </div>
        {priced && p.regular && <p className="store-saves">{t('Saves {n}').replace('{n}', shekels(p.regular - p.agorot, language))}</p>}
        {!priced && <p className="store-sheet-note app-only">{t('Waiting for you in the app')}</p>}
        {p.kind === 'set' && <ul className="store-sheet-items">{pieces.map(c => <li key={c.id}><span>{t(c.label)}</span><small>{t(KIND_LABEL[c.kind])}</small></li>)}</ul>}
        <div className="store-sheet-actions model-actions">
          {priced && <button className="store-cta" disabled>{t('Buying opens soon')}</button>}
          {item && <button className="store-secondary try" onClick={() => setTrying(true)}>{t('Try it on')}</button>}
          <button className="store-secondary" onClick={shut}>{t('Back to the store')}</button>
        </div>
      </>}
    </ModelSheet>
    {trying && <TryOn language={language} look={look} close={() => setTrying(false)} />}
  </>
}
