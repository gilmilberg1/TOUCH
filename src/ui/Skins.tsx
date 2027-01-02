import { TABLE_ORDER, TABLE_SHELVES, TableScene } from './TableGallery'
import { WinsNeed } from './WinsNeed'
import { CARD_HINT, ItemModel, KIND_LABEL } from './ItemModel'
import { ModelSheet, TryOn } from './ModelSheet'
import { useEffect, useMemo, useState } from 'react'
import tableIcon from './art/table-icon.webp'
import { loadAchievements } from './achievements'
import { Back, faceImage, faceSkinOf } from './Card'

/** The ace of spades shows a face skin in its previews. */
const ACE = 26
import { categories, cosmetic, cosmetics, photoTables, standing, type Category, type Cosmetic, type Standing } from './cosmetics'
import { RevealCard } from './DeckReveal'
import type { BackDesign } from './backs'
import { translate, type Language } from './language'
import { moneyOnShow } from './money'
import { priceToday, type Currency } from './shopItems'
import { buy, refreshWallet, useWallet, type WalletState } from './wallet'

/** One of the three coins (the everyday coin unless `kind` says otherwise), drawn from its picture in CSS. */
export const Coin = ({ kind = 'coins', big }: { kind?: Currency; big?: boolean }) =>
  <span className={'coin-mark' + (kind === 'coins' ? '' : ' ' + kind) + (big ? ' big' : '')} aria-hidden="true" />

/** The item as it will look: a card back, a TOUCH button or a table. */
export function ItemPreview({ item }: { item: Pick<Cosmetic, 'kind' | 'value'> }) {
  if (item.kind === 'back') return <span className="shop-preview back"><Back player={0} design={item.value as BackDesign} /></span>
  if (item.kind === 'face') return <span className="shop-preview face"><img src={faceImage(faceSkinOf(item.value), ACE)} alt="" draggable={false} /></span>
  if (item.kind === 'skin') return <span className="shop-preview skin"><span className={'touch-swatch skin-' + item.value} /></span>
  return <span className="shop-preview table" data-color={item.value}><span className="color-swatch" /></span>
}

/**
 * The item at the table: the chosen table under a card back and the TOUCH button, with the item in
 * question in place of what is equipped now.
 */
function Scene({ item, equipped }: { item: Cosmetic; equipped: Equipped }) {
  const table = item.kind === 'table' ? item.value : equipped.table
  const back = item.kind === 'back' ? item.value : equipped.back
  const skin = item.kind === 'skin' ? item.value : equipped.skin
  return <span className="skins-scene shop-preview" data-color={table} aria-hidden="true">
    <span className="color-swatch" />
    <span className="skins-scene-card">{item.kind === 'face' ? <img src={faceImage(faceSkinOf(item.value), ACE)} alt="" draggable={false} /> : <Back player={0} design={back as BackDesign} />}</span>
    <span className={'skins-scene-touch touch-swatch skin-' + skin} />
  </span>
}

export type Equipped = { skin: string; back: string; face: string; table: string }

/** Both menus use the same art. The shop keeps its extra Deals tab and its deep-link IDs. */
export function CategoryTabs<T extends string>({ language, tabs, active, onSelect, shop }: {
  language: Language
  tabs: readonly [T, string, ...string[]][]
  active: T
  onSelect: (id: T) => void
  shop?: boolean
}) {
  const t = (key: string) => translate(language, key)
  // Share the actual track proportions with the moving marker, including the wider TOUCH label.
  const buttonWidth = language === 'he' ? 1.36 : 1.68
  const weights = tabs.map(([id]) => shop && id === 'chips' ? buttonWidth : 1)
  const total = weights.reduce((sum, weight) => sum + weight, 0)
  const index = tabs.findIndex(([id]) => id === active)
  const offset = weights.slice(0, index).reduce((sum, weight) => sum + weight, 0)
  return <div style={{ gridTemplateColumns: weights.map(w => `minmax(0, ${w}fr)`).join(' ') }}
    className={shop ? 'store-tabs' : 'store-tabs collection-tabs'} role="tablist" aria-label={t(shop ? 'Store' : 'Skins')}>
    {tabs.map(([id, label]) => <button key={id} role="tab" aria-selected={id === active}
      data-tab={shop ? id : undefined} data-category={shop ? undefined : id} onClick={e => {
        e.currentTarget.closest('.lobby-page')?.scrollTo(0, 0)
        onSelect(id)
      }}>
      <span className="category-picture" aria-hidden="true">
        {id === 'deals' ? <span className="offer-coin"><Coin big /></span>
          : id === 'table' || id === 'tables' ? <img src={tableIcon} alt="" />
          : id === 'back' ? <ItemPreview item={{ kind: 'back', value: 'sapphirecut' }} />
          : id === 'face' ? <ItemPreview item={{ kind: 'face', value: 'ivoryface' }} />
          : <span className="touch-swatch skin-sapphire" />}
      </span>
      <span>{t(label)}</span>
    </button>)}
    <span aria-hidden="true" className="store-tabs-line" style={{
      insetInlineStart: `${100 * offset / total}%`, width: `${100 * weights[index] / total}%`
    }} />
  </div>
}

const COLLECTION: readonly [Cosmetic['kind'], string, string][] = [['back', 'Backs', 'card backs'], ['face', 'Faces', 'card faces'], ['table', 'Tables', 'tables'], ['skin', 'TOUCH buttons', 'TOUCH buttons']]
const LOCK = <svg viewBox="0 0 22 22" aria-hidden="true"><rect x="4.5" y="10" width="13" height="9" rx="2" /><path d="M7.5 10V7a3.5 3.5 0 0 1 7 0v3" /></svg>

/** Changes to the preview are local until the player explicitly chooses an owned item. */
export function Collection({ language, equipped, equip, focus, openStore, away }: {
  language: Language
  equipped: Equipped
  equip: (item: Cosmetic) => void
  /** An item to show at once, for example from an achievement's reward. */
  focus?: string
  /** Opens the store at an item (or at its front page). */
  openStore: (id?: string) => void
  /** True while another lobby screen is showing (this one stays built): its sheets close. */
  away?: boolean
}) {
  const t = (text: string) => translate(language, text)
  const wallet = useWallet()
  const start = focus ? cosmetic(focus) : undefined
  const [kind, setKind] = useState<Cosmetic['kind']>(start?.kind ?? 'back')
  const [filter, setFilter] = useState('All')
  const [trial, setTrial] = useState<Cosmetic>()
  const [by, setBy] = useState(0)
  const [trying, setTrying] = useState(false)
  const show = (c: Cosmetic | undefined, step = 0) => { setBy(step); setTrial(c) }
  useEffect(() => { if (away) { setTrial(undefined); setTrying(false) } }, [away])
  const earned = loadAchievements()
  const using = [equipped.skin, equipped.back, equipped.face, equipped.table]
  const states = useMemo(() => new Map(cosmetics.map(c => [c.id, standing(c, using, earned)])), [using.join(), wallet.owned.join(), Object.keys(earned).join()])
  /** Items sold for money stay out of the collection until buying is open, unless the player has them. */
  const onShow = (c: Cosmetic) => !c.money || moneyOnShow() || states.get(c.id)!.state !== 'locked'
  // Tables keep their shelf order (rooms, then from above); the other kinds show what is owned first.
  const items = kind === 'table' ? TABLE_ORDER.map(v => cosmetic('table:' + v)).filter((c): c is Cosmetic => !!c)
    : cosmetics.filter(c => c.kind === kind && onShow(c)).sort((a, b) => Number(states.get(a.id)!.state === 'locked') - Number(states.get(b.id)!.state === 'locked'))
  const have = items.filter(c => states.get(c.id)!.state !== 'locked').length
  const visible = items.filter(c => filter === 'All' || (filter === 'Locked') === (states.get(c.id)!.state === 'locked'))
  const index = COLLECTION.findIndex(([id]) => id === kind)
  const [, , plural] = COLLECTION[index]
  useEffect(() => { if (start) document.querySelector(`.collection [data-item="${start.id}"]`)?.scrollIntoView({ block: 'center' }) }, [])
  const grid = (list: readonly Cosmetic[], key: string) => <ul key={key} className={'collection-grid store-panel ' + kind} role="tabpanel">
      {list.map(c => {
        const st = states.get(c.id)!
        const locked = st.state === 'locked'
        return <li key={c.id} data-item={c.id} className={'collection-item ' + st.state + (c.id === start?.id ? ' focus' : '')}>
          <button className="collection-open" onClick={() => show(c)}
            aria-label={[t('Try on'), t(c.label), t(locked ? 'Locked' : st.state === 'equipped' ? 'In use' : 'Owned')].join(' · ')}>
            <span className="collection-art">
              {c.kind === 'table' ? <TableScene table={c.value} look={equipped} /> : <ItemPreview item={c} />}
              {locked && <span className="collection-lock">{LOCK}</span>}
              {st.state === 'equipped' && <span className="collection-check">✓</span>}
            </span>
            <strong>{t(c.label)}</strong>
          </button>
        </li>
      })}
  </ul>
  return <div className="collection" dir={language === 'he' ? 'rtl' : 'ltr'}>
    <CategoryTabs language={language} tabs={COLLECTION} active={kind} onSelect={id => { setKind(id); setFilter('All') }} />
    <div className="collection-tools">
      <div className="collection-filter" role="group" aria-label={t('Show')}>
        {['All', 'Owned', 'Locked'].map(f => <button key={f} aria-pressed={filter === f} onClick={() => setFilter(f)}>{t(f)}</button>)}
      </div>
      <span className="collection-count" dir="ltr" aria-label={t('{n} of {m} ' + plural).replace('{n}', String(have)).replace('{m}', String(items.length))}>{have} / {items.length}</span>
    </div>
    {!visible.length && <p className="collection-foot">{t('Nothing here yet.')}</p>}
    {kind === 'table'
      ? TABLE_SHELVES.map(([title, values]) => { const list = visible.filter(c => values.includes(c.value))
        return list.length > 0 && <section key={title} className="collection-shelf"><h2 className="sets-heading">{t(title)}</h2>{grid(list, title)}</section> })
      : grid(visible, kind)}
    {trial && (() => {
      const at = Math.max(0, visible.findIndex(c => c.id === trial.id))
      const state = states.get(trial.id)?.state
      return <ModelSheet language={language} labelledBy="collection-sheet-title" close={() => show(undefined)} at={at} count={visible.length}
        step={visible.length > 1 ? n => show(visible[(at + n + visible.length) % visible.length], n) : undefined} slide={{ id: trial.id, by }}
        stage={<ItemModel item={trial} equipped={equipped} label={t(trial.label)} />}>
        {shut => <div className="collection-sheet">
          {CARD_HINT[trial.kind] && <p className="model-hint">{t(CARD_HINT[trial.kind]!)}</p>}
          <div className="store-sheet-head"><div><h3 id="collection-sheet-title">{t(trial.label)}</h3><span>{t(KIND_LABEL[trial.kind])}</span></div></div>
          {state === 'locked' ? <p className="store-sheet-note">{trial.achievement ? `${t(trial.achievement.title)} · ${t(trial.achievement.detail)}`
            : trial.price === undefined ? t('Coming soon') : t('Locked')}
            {trial.wins ? <> · <WinsNeed need={trial.wins} have={wallet.wins ?? 0} language={language} /></> : null}</p>
            : <p className="store-sheet-note">{t(state === 'equipped' ? 'In use' : 'You own this.')}</p>}
          <div className="store-sheet-actions model-actions">
            {state === 'locked' ? trial.price !== undefined && <button className="store-cta" onClick={() => openStore(trial.id)}>{t('In the store')}</button>
              : state === 'owned' && <button className="store-cta" onClick={() => { equip(trial); show(undefined) }}>{t('Choose')}</button>}
            <button className="store-secondary try" onClick={() => setTrying(true)}>{t('Try it on')}</button>
            <button className="store-secondary" onClick={shut}>{t('Close')}</button>
          </div>
        </div>}
      </ModelSheet>
    })()}
    {trial && trying && <TryOn language={language} look={{ ...equipped, [trial.kind]: trial.value }} close={() => setTrying(false)} />}
    <p className="collection-foot">{t('Item locked?')} <button onClick={() => openStore()}>{t('Everything in the store')}</button></p>
  </div>
}

/** A category's tile picture: what the player uses now in that category (or a sample of it). */
function CategoryIcon({ category, equipped }: { category: Category; equipped: Equipped }) {
  const photo = photoTables.includes(equipped.table)
  if (category === 'skin') return <span className="skins-tile-art skin" aria-hidden="true"><span className={'touch-swatch skin-' + equipped.skin} /></span>
  if (category === 'face') return <span className="skins-tile-art back face" aria-hidden="true"><img src={faceImage(faceSkinOf(equipped.face), ACE)} alt="" draggable={false} /></span>
  if (category === 'back') return <span className="skins-tile-art back" aria-hidden="true"><Back player={0} design={equipped.back as BackDesign} /></span>
  const table = category === 'table3d' ? (photo ? equipped.table : 'photo') : (photo ? 'emerald' : equipped.table)
  return <span className={'shop-preview skins-tile-art table ' + category} data-color={table} aria-hidden="true"><span className="color-swatch" /></span>
}
type Filter = 'all' | 'owned' | 'locked'

/** The short line under an item: what it is to this player now. */
function statusLine(c: Cosmetic, s: Standing, t: (text: string) => string) {
  if (s.state === 'equipped') return t('Equipped')
  if (s.state === 'owned') return t('Owned')
  if (s.ways.includes('buy')) return <><Coin kind={c.currency} />{c.price}</>
  if (s.ways.includes('event')) return t('Event reward')
  if (s.ways.includes('achievement')) return t(c.achievement!.title)
  return t('Coming soon')
}

/**
 * Skins: the one place for TOUCH buttons, card backs and tables. Each category has its own grid, with
 * All / Owned / Locked filters; an item opens its details: a preview at the table, how it opens (price,
 * achievement or event) and the action that fits (Equip, Buy, or nothing yet). With `ownedOnly` (the table
 * menu during a game) only owned items show and a tap equips at once, with no shop.
 */
export function Skins({ language, equipped, equip, ownedOnly, focus, online }: {
  language: Language
  equipped: Equipped
  equip: (item: Cosmetic) => void
  ownedOnly?: boolean
  /** An item id to open at, for example from an achievement's reward. */
  focus?: string
  /** Whether the shop's server is there: without it, items can be earned and used but not bought. */
  online: boolean
}) {
  const t = (text: string) => translate(language, text)
  const wallet = useWallet()
  const start = focus ? cosmetic(focus) : undefined
  const [category, setCategory] = useState<Category>(start?.category ?? 'skin')
  const [filter, setFilter] = useState<Filter>('all')
  const [picked, setPicked] = useState<Cosmetic | undefined>(start)
  useEffect(() => { if (!ownedOnly && online) void refreshWallet(Object.keys(loadAchievements())) }, [])
  const earned = loadAchievements()
  const using = [equipped.skin, equipped.back, equipped.face, equipped.table]
  // The wallet's state is read so that a purchase re-renders the grid.
  const states = useMemo(() => new Map(cosmetics.map(c => [c.id, standing(c, using, earned)])), [using.join(), wallet.owned.join(), Object.keys(earned).join()])
  const shown = cosmetics.filter(c => c.category === category).filter(c => {
    const state = states.get(c.id)!.state
    if (ownedOnly) return state !== 'locked'
    return filter === 'all' || (filter === 'owned' ? state !== 'locked' : state === 'locked')
  })
  const counts = (cat: Category) => {
    const all = cosmetics.filter(c => c.category === cat)
    return `${all.filter(c => states.get(c.id)!.state !== 'locked').length}/${all.length}`
  }

  return <div className={'skins' + (ownedOnly ? ' owned-only' : '')} dir={language === 'he' ? 'rtl' : 'ltr'}>
    <div className="skins-bar">
      <div className="skins-categories" role="tablist" aria-label={t('Skins')}>
        {categories.map(([id, label]) => <button key={id} role="tab" aria-selected={category === id} data-category={id} onClick={() => setCategory(id)}>
          <CategoryIcon category={id} equipped={equipped} />
          <span>{t(label)}</span>{!ownedOnly && <small dir="ltr">{counts(id)}</small>}</button>)}
      </div>
      {!ownedOnly && <div className="preference-segments skins-filter" role="group" aria-label={t('Show')}>
        {([['all', 'All'], ['owned', 'Owned'], ['locked', 'Locked']] as const).map(([value, label]) =>
          <button key={value} aria-pressed={filter === value} onClick={() => setFilter(value)}>{t(label)}</button>)}
      </div>}
    </div>
    {shown.length === 0 ? <p className="skins-empty">{t(filter === 'locked' ? 'You have everything in this category.' : 'Nothing here yet.')}</p>
      : <ul className={'skins-grid ' + category} role="tabpanel">
        {shown.map(c => {
          const s = states.get(c.id)!
          // TOUCH buttons are rows (the button itself, its name beside it); backs and tables are a grid.
          const row = category === 'skin'
          const lock = s.state === 'locked' && <span className="skins-lock" aria-hidden="true">🔒</span>
          return <li key={c.id} className={'skins-item ' + s.state} data-item={c.id}>
            <button aria-label={`${t(c.label)} · ${s.state === 'locked' ? t('Locked') : t(s.state === 'equipped' ? 'Equipped' : 'Owned')}`}
              aria-pressed={ownedOnly ? s.state === 'equipped' : undefined}
              onClick={() => ownedOnly ? equip(c) : setPicked(c)}>
              <span className="skins-art">
                <ItemPreview item={c} />
                {!row && lock}
                {!row && s.state === 'equipped' && <span className="shop-owned" aria-hidden="true">✓</span>}
                {c.exclusive && <span className="skins-exclusive" aria-hidden="true">{t('Exclusive')}</span>}
              </span>
              <span className="skins-text">
                <strong>{t(c.label)}{row && lock}</strong>
                {(!ownedOnly || row) && <small>{row && s.state === 'equipped' && <span aria-hidden="true">✓ </span>}{ownedOnly ? t(s.state === 'equipped' ? 'Equipped' : 'Owned') : statusLine(c, s, t)}</small>}
              </span>
              {row && !ownedOnly && <span className="skins-chevron" aria-hidden="true">›</span>}
            </button>
          </li>
        })}
      </ul>}
    {picked && <ItemDetail key={picked.id} item={picked} standing={states.get(picked.id)!} equipped={equipped} language={language} online={online}
      wallet={wallet} equip={() => { equip(picked); setPicked(undefined) }} close={() => setPicked(undefined)} />}
  </div>
}

/** One item: a preview at the table, how it opens, and its action; a purchase asks once more before spending. */
export function ItemDetail({ item, standing: s, equipped, language, online, wallet, equip, close }: {
  item: Cosmetic; standing: Standing; equipped: Equipped; language: Language; online: boolean; wallet: WalletState
  equip: () => void; close: () => void }) {
  // Today's price counts the offer of the day; items marked with the Champion or Ace coin take only that coin.
  const today = item.price === undefined ? undefined : priceToday(item.id, wallet.owned)
  const price = today?.price
  const currency = today?.currency ?? 'coins'
  const coins = wallet.coins === null ? null : currency === 'coins' ? wallet.coins : wallet[currency]
  const t = (text: string) => translate(language, text)
  const [confirming, setConfirming] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string>()
  const [bought, setBought] = useState(false)
  useEffect(() => {
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') close() }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [close])
  async function purchase() {
    setBusy(true); setError(undefined)
    const refused = await buy(item.id, price, today?.daily ? 'daily' : 'gold')
    setBusy(false); setConfirming(false)
    if (refused) setError(t(refused)); else setBought(true)
  }
  const mine = s.state !== 'locked' || bought
  const short = coins === null || price === undefined ? 0 : price - coins
  const a = item.achievement
  return <div className="shop-detail-backdrop" onClick={close}>
    <section className="shop-detail skins-detail" role="dialog" aria-modal="true" aria-labelledby="skins-detail-title" dir={language === 'he' ? 'rtl' : 'ltr'} onClick={e => e.stopPropagation()}>
      {bought && item.kind === 'back' ? <RevealCard design={item.value as BackDesign} /> : <div className="shop-detail-preview"><Scene item={item} equipped={equipped} /></div>}
      <h3 id="skins-detail-title">{t(item.label)}</h3>
      {item.exclusive && <small className="skins-exclusive-line">{t(item.money ? 'Waiting for you in the app' : 'Shop exclusive')}</small>}
      {bought ? <p className="shop-status" role="status">{t('It is yours!')}</p>
        : s.state === 'equipped' ? <p className="shop-status">{t('Equipped')}</p>
        : s.state === 'owned' ? <p className="shop-status">{t('You own this.')}</p>
        : <dl className="skins-ways">
          {a && !a.soon && <><dt>{t(s.ways.includes('event') ? 'Event requirement' : 'Unlock requirement')}</dt><dd>{t(a.detail)}</dd>
            <dt>{t('Achievement')}</dt><dd>{t(a.title)}</dd></>}
          {a?.soon && <><dt>{t('Unlock requirement')}</dt><dd>{t(a.detail)}</dd></>}
          {price !== undefined && <><dt>{t(a && !a.soon ? 'Or buy it' : 'Price')}</dt>
            <dd className="shop-price">{today!.daily && today!.regular > price && <s className="store-was"><Coin />{today!.regular}</s>}<Coin kind={currency} /><b>{price}</b>{coins !== null && <small>{t('You have')} {coins}</small>}</dd></>}
        </dl>}
      {error && <p className="shop-error" role="alert">{error}</p>}
      <div className="shop-detail-actions">
        {mine ? <button className="settings-done" disabled={s.state === 'equipped'} onClick={equip}>{t(s.state === 'equipped' ? 'Equipped' : 'Equip')}</button>
          : item.price === undefined ? null
          : !online || coins === null ? <button className="settings-done" disabled>{t('Connect to the internet to buy')}</button>
          : short > 0 ? <button className="settings-done" disabled>{t(currency === 'coins' ? '{n} more coins needed' : currency === 'ace' ? '{n} more Ace coins needed' : '{n} more Champion coins needed').replace('{n}', String(short))}</button>
          : confirming ? <div className="skins-confirm" role="group" aria-label={t('Confirm purchase')}>
            <p>{t(currency === 'coins' ? 'Spend {n} coins on {item}?' : currency === 'ace' ? 'Spend {n} Ace coins on {item}?' : 'Spend {n} Champion coins on {item}?').replace('{n}', String(price)).replace('{item}', t(item.label))}</p>
            <button className="settings-done" disabled={busy} onClick={() => void purchase()}>{busy ? t('Buying…') : <>{t('Confirm purchase')}</>}</button>
          </div>
          : <button className="settings-done" onClick={() => setConfirming(true)}>{t('Buy for')} <Coin kind={currency} />{price}</button>}
        <button className="shop-back" onClick={() => confirming ? setConfirming(false) : close()}>{t(confirming ? 'Cancel' : 'Close')}</button>
      </div>
    </section>
  </div>
}
