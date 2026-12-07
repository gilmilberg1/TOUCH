import { useEffect, useRef, useState, type ReactNode } from 'react'
import type { AiDifficulty } from '../ai'
import { available, giveRewards, HIDDEN_BACKS, loadAchievements, loadGifts, unlockedBy } from './achievements'
import { Back } from './Card'
import { forSale } from './shopItems'
import { useWallet } from './wallet'
import type { Graphics } from './graphics'
import { translate, type Language } from './language'

export const tableColors = [
  ['emerald', 'Emerald'],
  ['navy', 'Navy blue'],
  ['burgundy', 'Burgundy red'],
  ['slate', 'Slate'],
  ['wood', 'Wood'],
  ['royal', 'Royal purple'],
  ['midnight', 'Midnight'],
  ['photo', 'Mahogany room'],
  ['club', 'Club room'],
  ['velvet', 'Black velvet'],
] as const
/** Tables drawn as a photograph in perspective; the rest are flat felt or wood. */
export const photoTables: readonly string[] = ['photo', 'club', 'velvet']
/** The room's class for a table: photo tables share the photo layout and differ only in their picture. */
export const tableClass = (color: string) => 'table-' + color + (color !== 'photo' && photoTables.includes(color) ? ' table-photo' : '')
export const cardBacks = [['classic', 'Classic blue'], ['jade', 'Jade'], ['onyx', 'Onyx'], ['guilloche', 'Guilloche'], ['crimson', 'Crimson Crown'],
  ['deco', 'Art Deco'], ['aurora', 'Aurora'], ['laurel', 'Midnight Laurel'], ['zellige', 'Zellige'], ['ivory', 'Ivory & Emerald'],
  ['silk', 'Blue silk'], ['obsidian', 'Molten gold'], ['heritage', 'Green leather'], ['hologram', 'Prismatic light'], ['pearl', 'Mother of pearl'],
  ['emeraldroyal', 'Royal emerald'], ['platinumdeco', 'Platinum deco'], ['tealstone', 'Teal stone'], ['amethystwave', 'Amethyst wave'], ['brassarcs', 'Brass arcs'],
  ['sunburst', 'Royal sunburst'], ['celestial', 'Celestial']] as const
/** TOUCH button skins: the classic one is free, the rest are earned (or, later, bought). */
export const touchSkins = [['ace', 'Golden ace'], ['coin', 'Gold coin'], ['crown', 'Champion crown'], ['crystal', 'Amethyst'], ['leather', 'Leather']] as const
export const paceOptions = [['slow', 1200], ['normal', 500], ['fast', 250]] as const
export type CardBack = (typeof cardBacks)[number][0]
export type TouchSkin = (typeof touchSkins)[number][0]
export type TableColor = (typeof tableColors)[number][0]
export type Orientation = 'auto' | 'portrait' | 'landscape'

type Page = 'main' | 'game' | 'look' | 'about'
const levels = ['easy', 'normal', 'hard', 'expert'] as const
const capital = (text: string) => text[0].toUpperCase() + text.slice(1)

const icons: Record<Exclude<Page, 'main'> | 'sound' | 'language', ReactNode> = {
  game: <><rect x="6" y="6" width="12" height="12" rx="2" /><path d="M9 2v4M15 2v4M9 18v4M15 18v4M2 9h4M2 15h4M18 9h4M18 15h4" /></>,
  look: <><rect x="3" y="5" width="11" height="15" rx="2" transform="rotate(-8 8.5 12.5)" /><rect x="10" y="4" width="11" height="15" rx="2" transform="rotate(8 15.5 11.5)" /></>,
  sound: <><path d="M4 9v6h4l5 4V5L8 9z" /><path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12" /></>,
  language: <><circle cx="12" cy="12" r="9" /><path d="M3 12h18M12 3c2.6 2.6 3.8 5.6 3.8 9s-1.2 6.4-3.8 9c-2.6-2.6-3.8-5.6-3.8-9S9.4 5.6 12 3z" /></>,
  about: <><circle cx="12" cy="12" r="9" /><path d="M12 11v6M12 7.5v.5" /></>,
}
const Icon = ({ name }: { name: keyof typeof icons }) =>
  <span className="settings-icon" aria-hidden="true"><svg viewBox="0 0 24 24">{icons[name]}</svg></span>

export type SettingsProps = {
  language: Language
  setLanguage: (language: Language) => void
  /** The computer's difficulty and pace only matter in a game against it (or before one). */
  showComputer: boolean
  difficulty: AiDifficulty
  setDifficulty: (level: AiDifficulty) => void
  speed: number
  setSpeed: (speed: number) => void
  tableColor: TableColor
  setTableColor: (color: TableColor) => void
  cardBack: CardBack
  setCardBack: (back: CardBack) => void
  touchSkin: TouchSkin
  setTouchSkin: (skin: TouchSkin) => void
  graphics: Graphics
  setGraphics: (graphics: Graphics) => void
  /** Whether light graphics are in effect now (what "Auto" chose on this device). */
  lightNow: boolean
  highlightLastMove: boolean
  setHighlightLastMove: (enabled: boolean) => void
  largeIndices: boolean
  setLargeIndices: (large: boolean) => void
  orientation: Orientation
  setOrientation: (orientation: Orientation) => void
  sound: boolean
  setSound: (on: boolean) => void
  /** Links that only make sense in a browser (the APK download) are left out inside the Android app. */
  androidVersion?: string | null
  inApp: boolean
  privacyUrl: string
  downloadUrl: string
  version: string
  /** Opens the coin shop at an item (a locked swatch that is for sale). */
  openShop?: (item: string) => void
}

/**
 * Settings as a short list of categories that each open their own page, like a phone's settings app.
 * Sound and language are switched in place, since each is a single choice.
 */
export function SettingsPanel(props: SettingsProps) {
  const { language } = props
  const t = (text: string) => translate(language, text)
  const [page, setPage] = useState<Page>('main')
  const [came, setCame] = useState<Page>('main')
  // A locked swatch explains how it is earned instead of silently refusing the tap.
  const [locked, setLocked] = useState<{ label: string; detail: string; item?: string; price?: number }>()
  // Re-render when a purchase lands, so a bought swatch opens at once.
  useWallet()
  const panel = useRef<HTMLDivElement>(null)
  // Seven taps on the game version open the hidden card backs on this device.
  const taps = useRef(0)
  const [gifted, setGifted] = useState(() => HIDDEN_BACKS.every(value => loadGifts().includes(value)))
  const tapVersion = () => {
    if (gifted || ++taps.current < 7) return
    giveRewards(HIDDEN_BACKS)
    setGifted(true)
  }
  const open = (next: Page) => { setCame(page); setPage(next) }
  // Keep keyboard focus with the navigation: on the back button inside a page, on the row it came from outside.
  useEffect(() => {
    const target = page === 'main'
      ? panel.current?.querySelector<HTMLElement>(`[data-page="${came}"]`)
      : panel.current?.querySelector<HTMLElement>('.settings-back')
    if (came !== 'main' || page !== 'main') target?.focus({ preventScroll: true })
  }, [page, came])

  const earned = loadAchievements()
  const pace = paceOptions.find(([, value]) => value === props.speed)?.[0] ?? 'normal'
  const color = tableColors.find(([value]) => value === props.tableColor)?.[1] ?? 'Emerald'
  const back = cardBacks.find(([value]) => value === props.cardBack)?.[1] ?? 'Classic blue'

  const row = (to: Exclude<Page, 'main'>, title: string, value: string) =>
    <button className="settings-row" data-page={to} onClick={() => open(to)}>
      <Icon name={to} />
      <span className="settings-row-text"><b>{title}</b><small>{value}</small></span>
      <span className="settings-chevron" aria-hidden="true" />
    </button>

  const choice = (kind: 'color' | 'back' | 'skin', value: string, label: string, pressed: boolean, pick: () => void, swatch: ReactNode) => {
    const free = available(value, earned), by = unlockedBy(value), sale = forSale(value)
    // A locked item says how to earn it, how to buy it, or both.
    const detail = [by && !by.soon ? t(by.detail) : '', sale ? t(by && !by.soon ? 'Or buy it with coins in the shop.' : 'Buy it with coins in the shop.') : ''].filter(Boolean).join(' ')
    return <button key={value} className={`color-choice${kind === 'color' ? '' : ' ' + kind + '-choice'}${free ? '' : ' locked'}`}
      data-color={kind === 'color' ? value : undefined} data-back={kind === 'back' ? value : undefined} data-skin={kind === 'skin' ? value : undefined}
      aria-label={t(label) + (free ? '' : ` · ${t('Locked')}: ${detail}`)} aria-pressed={pressed}
      onClick={() => free ? pick() : setLocked({ label: t(label), detail, item: sale?.id, price: sale?.price })}>
      {swatch}<span>{t(label)}</span></button>
  }

  const title = page === 'game' ? t('Game vs computer') : page === 'look' ? t('Table & cards') : t('About & privacy')
  return <div className="settings-panel" ref={panel} data-page={page}>
    {page === 'main' ? <div className={'settings-page' + (came !== 'main' ? ' from-page' : '')} key="main">
      <div className="settings-list">
        {props.showComputer && row('game', t('Game vs computer'), `${t(capital(props.difficulty))} · ${t(capital(pace) + ' pace')}`)}
        {row('look', t('Table & cards'), `${t(color)} · ${t(back)}`)}
        <div className="settings-row inline">
          <Icon name="sound" />
          <span className="settings-row-text"><b>{t('Sound & vibration')}</b></span>
          <button className="settings-switch" role="switch" aria-checked={props.sound} aria-label={t('Sound & vibration')}
            onClick={() => props.setSound(!props.sound)}><i aria-hidden="true" /></button>
        </div>
        <div className="settings-row inline">
          <Icon name="language" />
          <span className="settings-row-text"><b>{t('Language')}</b></span>
          <div className="preference-segments" role="group" aria-label={t('Language')}>
            {([['en', 'English'], ['he', 'עברית']] as const).map(([value, label]) =>
              <button key={value} lang={value} aria-pressed={language === value} onClick={() => props.setLanguage(value)}>{label}</button>)}
          </div>
        </div>
        {row('about', t('About & privacy'), props.androidVersion ? `${t('App version')} ${props.androidVersion}` : `${t('Game version')} ${props.version}`)}
      </div>
    </div> : <div className="settings-page to-page" key={page}>
      <div className="settings-page-head">
        <button className="settings-back" onClick={() => { setCame(page); setPage('main') }} >
          <span className="settings-chevron" aria-hidden="true" /><span>{t('Back')}</span></button>
        <h3>{title}</h3>
      </div>
      {page === 'game' && <div className="preference-group settings-page-body">
        <div className="preference-field"><span>{t('Computer difficulty')}</span>
          <div className="preference-segments" role="group" aria-label={t('Computer difficulty')}>
            {levels.map(level => <button key={level} aria-pressed={props.difficulty === level} onClick={() => props.setDifficulty(level)}>{t(capital(level))}</button>)}
          </div>
        </div>
        <div className="preference-field"><span>{t('Pace')}</span>
          <div className="preference-segments" role="group" aria-label={t('Pace')}>
            {paceOptions.map(([label, value]) => <button key={label} aria-pressed={props.speed === value} onClick={() => props.setSpeed(value)}>{t(capital(label))}</button>)}
          </div>
        </div>
        <div className="preference-field"><span>{t("Highlight opponent's last move")}</span>
          <button className="settings-switch" role="switch" aria-label={t("Highlight opponent's last move")}
            aria-checked={props.highlightLastMove} onClick={() => props.setHighlightLastMove(!props.highlightLastMove)}><i aria-hidden="true" /></button>
        </div>
      </div>}
      {page === 'look' && <div className="preference-group settings-page-body">
        {([['2D', false], ['3D', true]] as const).map(([title, photo]) =>
          <div className="settings-color-field" key={title}><span>{t('Table') + ' ' + title}</span>
            <div className="color-options" role="group" aria-label={t('Table') + ' ' + title}>
              {tableColors.filter(([value]) => photoTables.includes(value) === photo).map(([value, label]) => choice('color', value, label, props.tableColor === value, () => props.setTableColor(value),
                <span className="color-swatch">{!available(value, earned) && <i aria-hidden="true">🔒</i>}</span>))}
            </div>
          </div>)}
        <div className="settings-color-field"><span>{t('Card back')}</span>
          <div className="color-options back-options" role="group" aria-label={t('Card back')}>
            {cardBacks.map(([value, label]) => choice('back', value, label, props.cardBack === value, () => props.setCardBack(value),
              <span className="back-swatch"><Back player={0} design={value} />{!available(value, earned) && <i aria-hidden="true">🔒</i>}</span>))}
          </div>
        </div>
        <div className="settings-color-field"><span>{t('TOUCH button')}</span>
          <div className="color-options skin-options" role="group" aria-label={t('TOUCH button')}>
            {touchSkins.map(([value, label]) => choice('skin', value, label, props.touchSkin === value, () => props.setTouchSkin(value),
              <span className={'touch-swatch skin-' + value} aria-hidden="true">{!available(value, earned) && <i>🔒</i>}</span>))}
          </div>
        </div>
        <div className="preference-field"><span>{t('Graphics')}</span>
          <div className="preference-segments" role="group" aria-label={t('Graphics')}>
            {([['auto', 'Auto'], ['full', 'Full'], ['light', 'Light']] as const).map(([value, label]) =>
              <button key={value} aria-pressed={props.graphics === value} onClick={() => props.setGraphics(value)}>{t(label)}</button>)}
          </div>
          <small className="preference-note">{t(props.lightNow ? 'Light graphics are on: simpler shadows and sharper cards for slower phones.' : 'Full graphics are on.')}</small>
        </div>
        <div className="preference-field"><span>{t('Card marks')}</span>
          <div className="preference-segments" role="group" aria-label={t('Card marks')}>
            {([[false, 'Normal'], [true, 'Large']] as const).map(([value, label]) =>
              <button key={label} aria-pressed={props.largeIndices === value} onClick={() => props.setLargeIndices(value)}>{t(label)}</button>)}
          </div>
        </div>
        <label>{t('Layout')}<select value={props.orientation} onChange={e => props.setOrientation(e.target.value as Orientation)}>
          <option value="auto">{t('Auto')}</option><option value="portrait">{t('Portrait')}</option><option value="landscape">{t('Landscape (compact)')}</option>
        </select></label>
      </div>}
      {page === 'about' && <div className="preference-group settings-page-body settings-about">
        <p className="settings-about-brand"><span aria-hidden="true">♠</span> TOUCH</p>
        <p>{t('Private rooms · No account needed')}</p>
        <a className="settings-link entry-privacy" href={props.privacyUrl}>{t('Privacy')}<span className="settings-chevron" aria-hidden="true" /></a>
        {!props.inApp && <a className="settings-link entry-download" href={props.downloadUrl} download>{t('Download for Android')}<span className="settings-chevron" aria-hidden="true" /></a>}
        {props.inApp && <p className="settings-version"><span>{t('App version')}</span><small>{props.androidVersion || t('See Android app info')}</small></p>}
        <p className="settings-version" onClick={tapVersion}><span>{t('Game version')}</span><small className="build-version" dir="ltr">{props.version}</small></p>
        {gifted && taps.current >= 7 && <p className="settings-gift" role="status">{t('Hidden card backs unlocked')}</p>}
      </div>}
    </div>}
    {locked && <LockNote label={locked.label} detail={locked.detail} price={props.openShop ? locked.price : undefined} t={t} close={() => setLocked(undefined)}
      buy={() => { const item = locked.item; setLocked(undefined); if (item) props.openShop?.(item) }} />}
  </div>
}

/** A small modal card over the settings: what a locked swatch is, how to earn it, and its price in the shop. */
function LockNote({ label, detail, price, buy, t, close }: { label: string; detail: string; price?: number; buy: () => void; t: (text: string) => string; close: () => void }) {
  const note = useRef<HTMLDialogElement>(null)
  useEffect(() => { const dialog = note.current; if (dialog && !dialog.open) dialog.showModal() }, [])
  // Escape (cancel) and the button close only this card; a tap outside it closes it too.
  return <dialog className="lock-note" ref={note} aria-labelledby="lock-note-title" onClose={close}
    onCancel={e => e.stopPropagation()} onClick={e => { if (e.target === note.current) note.current.close() }}>
    <span className="lock-note-badge" aria-hidden="true">🔒</span>
    <small>{t('Locked')}</small>
    <h4 id="lock-note-title">{label}</h4>
    <p>{detail}</p>
    {price !== undefined && <button className="lock-note-buy" onClick={buy}>{t('Buy')} · <span className="coin-mark" aria-hidden="true" />{price}</button>}
    <button autoFocus onClick={() => note.current?.close()}>{t('Got it')}</button>
  </dialog>
}
